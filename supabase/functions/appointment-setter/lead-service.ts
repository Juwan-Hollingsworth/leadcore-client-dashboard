// supabase/functions/appointment-setter/lead-service.ts
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import type { OpenAIMessage } from "./types.ts";

export interface UpsertedLead {
  lead_id: string;
  timezone: string;
  is_new: boolean;
  status: string;
}

export interface TranscriptRow {
  sender: "lead" | "ai" | "system";
  message: string;
  created_at: string;
}

/**
 * Look up a lead by phone + client_id.
 * If found → return existing lead_id and timezone.
 * If not found → insert a new lead and return the new id.
 */
export async function upsertLead(opts: {
  clientId: string;
  phone: string;
  name: string;
  serviceType: string;
}): Promise<UpsertedLead> {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  // 1. Try to find existing lead by phone within this client
  const { data: existing, error: selectError } = await supabase
    .from("leads")
    .select("id, timezone, status")
    .eq("client_id", opts.clientId)
    .eq("phone", opts.phone)
    .maybeSingle();

  if (selectError) {
    throw new Error(`Lead lookup failed: ${selectError.message}`);
  }

  // 2a. Returning lead — update last_interaction and return
  if (existing) {
    const { error: updateError } = await supabase
      .from("leads")
      .update({
        last_interaction: new Date().toISOString(),
        name: opts.name,
        service_type: opts.serviceType,
      })
      .eq("id", existing.id);

    if (updateError) {
      console.error("Failed to update last_interaction:", updateError.message);
    }

    return {
      lead_id: existing.id,
      timezone: existing.timezone ?? "America/New_York",
      is_new: false,
      status: existing.status ?? "Qualifying",
    };
  }

  // 2b. New lead — insert and return
  const { data: newLead, error: insertError } = await supabase
    .from("leads")
    .insert({
      client_id: opts.clientId,
      phone: opts.phone,
      name: opts.name,
      service_type: opts.serviceType,
      status: "Qualifying",
    })
    .select("id, timezone, status")
    .single();

  if (insertError || !newLead) {
    throw new Error(
      `Lead creation failed: ${insertError?.message ?? "unknown"}`
    );
  }

  return {
    lead_id: newLead.id,
    timezone: newLead.timezone ?? "America/New_York",
    is_new: true,
    status: newLead.status,
  };
}

/**
 * Fetch the last N transcript messages for a lead (excluding system notes).
 * Returns them in chronological order (oldest first) so they slot
 * naturally into the OpenAI messages array.
 */
export async function getConversationHistory(
  leadId: string,
  limit = 10
): Promise<TranscriptRow[]> {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  const { data, error } = await supabase
    .from("transcripts")
    .select("sender, message, created_at")
    .eq("lead_id", leadId)
    .in("sender", ["lead", "ai"])       // skip system notes — not useful for AI context
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Failed to fetch conversation history:", error.message);
    return [];
  }

  // Reverse so oldest message is first (chronological order)
  return (data ?? []).reverse();
}

/**
 * Pure function: map transcript rows → OpenAI messages.
 *   lead  → { role: "user",      content: "..." }
 *   ai    → { role: "assistant", content: "..." }
 */
export function mapTranscriptsToMessages(
  transcripts: TranscriptRow[]
): OpenAIMessage[] {
  return transcripts.map((t) => ({
    role: t.sender === "lead" ? "user" : "assistant",
    content: t.message,
  }));
}

/**
 * Append a transcript row for a given lead.
 */
export async function appendTranscript(opts: {
  leadId: string;
  clientId: string;
  sender: "lead" | "ai" | "system";
  message: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  const { error } = await supabase.from("transcripts").insert({
    lead_id: opts.leadId,
    client_id: opts.clientId,
    sender: opts.sender,
    message: opts.message,
    metadata: opts.metadata ?? {},
  });

  if (error) {
    console.error("Failed to save transcript:", error.message);
  }
}

/**
 * Update a lead's status, booking_link, and appointment_date after processing.
 */
export async function updateLeadStatus(opts: {
  leadId: string;
  status: string;
  bookingLink?: string | null;
  appointmentDate?: string | null;
  aiConfidence?: number | null;
}): Promise<void> {
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  const updates: Record<string, unknown> = {
    status: opts.status,
    last_interaction: new Date().toISOString(),
  };
  if (opts.bookingLink !== undefined) updates.booking_link = opts.bookingLink;
  if (opts.appointmentDate !== undefined)
    updates.appointment_date = opts.appointmentDate;
  if (opts.aiConfidence !== undefined)
    updates.ai_confidence = opts.aiConfidence;

  const { error } = await supabase
    .from("leads")
    .update(updates)
    .eq("id", opts.leadId);

  if (error) {
    console.error("Failed to update lead status:", error.message);
  }
}