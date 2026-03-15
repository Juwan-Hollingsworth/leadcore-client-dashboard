import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import type { WebhookPayload, ApiResponse, OpenAIMessage } from "./types.ts";
import {
  callOpenAI,
  buildSystemPrompt,
  detectEscalation,
  truncateResponse,
} from "./openai-service.ts";
import { getCalendarAvailability } from "./calendar-service.ts";
import { validateApiKey } from "./auth.ts";
import {
  upsertLead,
  appendTranscript,
  updateLeadStatus,
  getConversationHistory,
  mapTranscriptsToMessages,
} from "./lead-service.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, X-Client-Info, Apikey, X-API-Key",
};

function createErrorResponse(message: string, status: number): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function createSuccessResponse(data: ApiResponse): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function validatePayload(payload: unknown): payload is WebhookPayload {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as Record<string, unknown>;
  return (
    typeof p.lead_phone === "string" &&
    typeof p.lead_name === "string" &&
    typeof p.last_message === "string" &&
    typeof p.service_type === "string"
  );
}

async function processLead(
  payload: WebhookPayload,
  clientId: string
): Promise<ApiResponse> {
  // ── 1. Upsert Lead ──────────────────────────────────────────────
  const lead = await upsertLead({
    clientId,
    phone: payload.lead_phone,
    name: payload.lead_name,
    serviceType: payload.service_type,
  });

  // ── 2. Log the inbound message ──────────────────────────────────
  await appendTranscript({
    leadId: lead.lead_id,
    clientId,
    sender: "lead",
    message: payload.last_message,
  });

  // ── 3. Escalation check ─────────────────────────────────────────
  if (detectEscalation(payload.last_message)) {
    const escalationMsg = `Hi ${payload.lead_name}, I'm connecting you with a team member who can better assist you. They'll reach out shortly.`;

    await appendTranscript({
      leadId: lead.lead_id,
      clientId,
      sender: "ai",
      message: escalationMsg,
      metadata: { intentDetected: "escalation" },
    });
    await appendTranscript({
      leadId: lead.lead_id,
      clientId,
      sender: "system",
      message: "ESCALATED: Message flagged for human follow-up",
      metadata: { escalationReason: "hostile_or_offtopic" },
    });

    await updateLeadStatus({ leadId: lead.lead_id, status: "Escalated" });

    return {
      lead_id: lead.lead_id,
      is_new_lead: lead.is_new,
      message_to_send: escalationMsg,
      status: "Escalated",
      appointment_data: null,
    };
  }

  // ── 4. Calendar availability ─────────────────────────────────────
  const openaiKey = Deno.env.get("OPENAI_API_KEY");
  const calendarType = (Deno.env.get("CALENDAR_TYPE") || "google") as
    | "google"
    | "ghl";
  const calendarId = Deno.env.get("CALENDAR_ID") || "";
  const calendarApiKey = Deno.env.get("CALENDAR_API_KEY") || "";
  const companyName =
    payload.company_name || Deno.env.get("COMPANY_NAME") || "Our Company";

  if (!openaiKey) {
    throw new Error("OPENAI_API_KEY not configured");
  }

  let availableSlots: string[] = [];
  if (calendarId && calendarApiKey) {
    const availability = await getCalendarAvailability(
      calendarType,
      calendarId,
      calendarApiKey
    );
    availableSlots = availability.available_slots;
  }

  // ── 5. Build messages with conversation memory ──────────────────
  const systemPrompt = buildSystemPrompt(companyName, availableSlots);

  // Fetch last 10 messages for this lead (oldest-first, excludes system notes)
  const history = await getConversationHistory(lead.lead_id, 10);
  const historyMessages = mapTranscriptsToMessages(history);

  const messages: OpenAIMessage[] = [
    { role: "system", content: systemPrompt },
    // ↓ Conversation memory: prior lead/ai exchanges
    ...historyMessages,
    // ↓ Current turn (the message we just saved includes context clues)
    {
      role: "user",
      content: `Lead: ${payload.lead_name}\nService needed: ${payload.service_type}\nMessage: ${payload.last_message}`,
    },
  ];

  const aiResponse = await callOpenAI(messages, openaiKey);
  const truncatedResponse = truncateResponse(aiResponse);

  // ── 6. Determine status ─────────────────────────────────────────
  const isBookingIntent =
    /book|schedule|appointment|available|slot|time/i.test(payload.last_message);
  const hasBookingInResponse =
    /book|schedule|appointment/i.test(truncatedResponse);

  let status: ApiResponse["status"] = "Qualifying";
  let appointmentData: ApiResponse["appointment_data"] = null;

  if (isBookingIntent || hasBookingInResponse) {
    if (availableSlots.length > 0) {
      status = "Booked";
      appointmentData = {
        service_type: payload.service_type,
        booking_link: `https://book.${companyName
          .toLowerCase()
          .replace(/\s+/g, "")}.com`,
        date: availableSlots[0],
      };
    }
  }

  // ── 7. Log AI response transcript ───────────────────────────────
  await appendTranscript({
    leadId: lead.lead_id,
    clientId,
    sender: "ai",
    message: truncatedResponse,
    metadata: {
      intentDetected: isBookingIntent ? "booking_intent" : "general_inquiry",
      confidenceScore: lead.status === "Qualifying" ? 0.85 : 0.95,
    },
  });

  // ── 8. Update lead status in DB ─────────────────────────────────
  await updateLeadStatus({
    leadId: lead.lead_id,
    status,
    bookingLink: appointmentData?.booking_link ?? null,
    appointmentDate: appointmentData?.date ?? null,
  });

  return {
    lead_id: lead.lead_id,
    is_new_lead: lead.is_new,
    message_to_send: truncatedResponse,
    status,
    appointment_data: appointmentData,
  };
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const apiKey =
      req.headers.get("X-API-Key") ||
      req.headers.get("Authorization")?.replace("Bearer ", "");

    if (!apiKey) {
      return createErrorResponse("API key required", 401);
    }

    const auth = await validateApiKey(apiKey);
    if (!auth.isValid || !auth.clientId) {
      return createErrorResponse(auth.error || "Invalid API key", 401);
    }

    const payload = await req.json();

    if (!validatePayload(payload)) {
      return createErrorResponse(
        "Invalid payload: missing required fields",
        400
      );
    }

    const result = await processLead(payload, auth.clientId);
    return createSuccessResponse(result);
  } catch (error) {
    console.error("Error processing request:", error);
    return createErrorResponse(
      error instanceof Error ? error.message : "Internal server error",
      500
    );
  }
});
