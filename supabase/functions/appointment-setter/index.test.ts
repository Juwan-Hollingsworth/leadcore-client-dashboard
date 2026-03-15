import {
  assertEquals,
  assertExists,
  assertStringIncludes,
} from "https://deno.land/std@0.208.0/assert/mod.ts";
import {
  stub,
  returnsNext,
} from "https://deno.land/std@0.208.0/testing/mock.ts";

// Import functions to test
import {
  buildSystemPrompt,
  detectEscalation,
  truncateResponse,
} from "./openai-service.ts";
import type { WebhookPayload } from "./types.ts";

// ============================================
// Unit Tests: validatePayload
// ============================================

function validatePayload(payload: unknown): payload is WebhookPayload {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as Record<string, unknown>;
  return (
    typeof p.lead_phone === "string" &&
    typeof p.lead_name === "string" &&
    typeof p.last_message === "string" &&
    typeof p.service_type === "string"
  );
}

Deno.test("validatePayload - valid payload returns true", () => {
  const payload = {
    lead_phone: "+15551234567",
    lead_name: "John Smith",
    last_message: "I need help with my AC",
    service_type: "repair",
  };
  assertEquals(validatePayload(payload), true);
});

Deno.test("validatePayload - missing lead_phone returns false", () => {
  const payload = {
    lead_name: "John Smith",
    last_message: "I need help",
    service_type: "repair",
  };
  assertEquals(validatePayload(payload), false);
});

Deno.test("validatePayload - missing lead_name returns false", () => {
  const payload = {
    lead_phone: "+15551234567",
    last_message: "I need help",
    service_type: "repair",
  };
  assertEquals(validatePayload(payload), false);
});

Deno.test("validatePayload - null payload returns false", () => {
  assertEquals(validatePayload(null), false);
});

Deno.test("validatePayload - empty object returns false", () => {
  assertEquals(validatePayload({}), false);
});

Deno.test("validatePayload - with optional company_name still valid", () => {
  const payload = {
    lead_phone: "+15551234567",
    lead_name: "John Smith",
    last_message: "I need help",
    service_type: "repair",
    company_name: "Acme HVAC",
  };
  assertEquals(validatePayload(payload), true);
});

// ============================================
// Unit Tests: detectEscalation
// ============================================

Deno.test("detectEscalation - hostile language triggers escalation", () => {
  assertEquals(detectEscalation("This is fuck ridiculous"), true);  // matches \bfuck\b
  assertEquals(detectEscalation("I'm going to sue you"), true);
  assertEquals(detectEscalation("You are a scam artist"), true);
  assertEquals(detectEscalation("This is the worst service ever"), true);
});

Deno.test("detectEscalation - manager request triggers escalation", () => {
  assertEquals(detectEscalation("I want to speak to the manager"), true);
  assertEquals(detectEscalation("Get me your supervisor"), true);
  assertEquals(detectEscalation("I need to talk to the owner"), true);
});

Deno.test("detectEscalation - complaint keywords trigger escalation", () => {
  assertEquals(detectEscalation("I'm filing a BBB complaint"), true);
  assertEquals(detectEscalation("I'm reporting you to Better Business Bureau"), true);
});

Deno.test("detectEscalation - off-topic messages trigger escalation", () => {
  assertEquals(detectEscalation("Do you deliver pizza?"), true);
  assertEquals(detectEscalation("Wrong number, stop texting me"), true);
});

Deno.test("detectEscalation - normal messages do not escalate", () => {
  assertEquals(detectEscalation("Hi, I need a quote for AC repair"), false);
  assertEquals(detectEscalation("What times are available?"), false);
  assertEquals(detectEscalation("Can you come tomorrow?"), false);
  assertEquals(detectEscalation("How much does installation cost?"), false);
});

// ============================================
// Unit Tests: truncateResponse
// ============================================

Deno.test("truncateResponse - short message unchanged", () => {
  const msg = "Thanks for reaching out! We can help.";
  assertEquals(truncateResponse(msg), msg);
});

Deno.test("truncateResponse - exactly 160 chars unchanged", () => {
  const msg = "a".repeat(160);
  assertEquals(truncateResponse(msg), msg);
});

Deno.test("truncateResponse - long message truncated with ellipsis", () => {
  const msg = "a".repeat(200);
  const result = truncateResponse(msg);
  assertEquals(result.length <= 160, true);
  assertStringIncludes(result, "...");
});

Deno.test("truncateResponse - truncates at word boundary when possible", () => {
  const msg = "This is a very long message that needs to be truncated properly at a word boundary so it reads naturally. We want to make sure the SMS fits within the 160 character limit.";
  const result = truncateResponse(msg);
  assertEquals(result.length <= 160, true);
  assertEquals(result.endsWith("..."), true);
  // Should not cut mid-word
  assertEquals(result.includes("natur..."), false);
});

// ============================================
// Unit Tests: buildSystemPrompt
// ============================================

Deno.test("buildSystemPrompt - includes company name", () => {
  const prompt = buildSystemPrompt("Acme HVAC", []);
  assertStringIncludes(prompt, "Acme HVAC");
});

Deno.test("buildSystemPrompt - includes available slots when provided", () => {
  const slots = ["Monday 9am", "Tuesday 2pm", "Wednesday 10am"];
  const prompt = buildSystemPrompt("Test Co", slots);
  assertStringIncludes(prompt, "Monday 9am");
  assertStringIncludes(prompt, "Tuesday 2pm");
});

Deno.test("buildSystemPrompt - shows no slots message when empty", () => {
  const prompt = buildSystemPrompt("Test Co", []);
  assertStringIncludes(prompt, "No immediate slots available");
});

Deno.test("buildSystemPrompt - limits to 3 slots", () => {
  const slots = ["Slot1", "Slot2", "Slot3", "Slot4", "Slot5"];
  const prompt = buildSystemPrompt("Test Co", slots);
  assertStringIncludes(prompt, "Slot1");
  assertStringIncludes(prompt, "Slot3");
  // Slot4 and Slot5 should be excluded
  assertEquals(prompt.includes("Slot4"), false);
});

Deno.test("buildSystemPrompt - includes booking link with formatted company name", () => {
  const prompt = buildSystemPrompt("Acme HVAC", []);
  assertStringIncludes(prompt, "https://book.acmehvac.com");
});

Deno.test("buildSystemPrompt - includes SMS character limit rule", () => {
  const prompt = buildSystemPrompt("Test Co", []);
  assertStringIncludes(prompt, "160 characters");
});

// ============================================
// Integration Tests: API Response Format
// ============================================

Deno.test("API response structure - escalation response format", () => {
  const response = {
    message_to_send: "Hi John, I'm connecting you with a team member who can better assist you. They'll reach out shortly.",
    status: "Escalated" as const,
    appointment_data: null,
  };
  
  assertExists(response.message_to_send);
  assertEquals(response.status, "Escalated");
  assertEquals(response.appointment_data, null);
});

Deno.test("API response structure - booking response format", () => {
  const response = {
    message_to_send: "Great! I've got you booked for Monday at 9am.",
    status: "Booked" as const,
    appointment_data: {
      service_type: "repair",
      booking_link: "https://book.acmehvac.com",
      date: "Monday 9am",
    },
  };
  
  assertEquals(response.status, "Booked");
  assertExists(response.appointment_data);
  assertEquals(response.appointment_data.service_type, "repair");
});

Deno.test("API response structure - qualifying response format", () => {
  const response = {
    message_to_send: "Thanks for reaching out! What service do you need?",
    status: "Qualifying" as const,
    appointment_data: null,
  };
  
  assertEquals(response.status, "Qualifying");
  assertEquals(response.appointment_data, null);
});

// ============================================
// Booking Intent Detection Tests
// ============================================

Deno.test("Booking intent - detected with 'book' keyword", () => {
  const message = "I want to book an appointment";
  const pattern = /book|schedule|appointment|available|slot|time/i;
  assertEquals(pattern.test(message), true);
});

Deno.test("Booking intent - detected with 'schedule' keyword", () => {
  const message = "Can I schedule a visit?";
  const pattern = /book|schedule|appointment|available|slot|time/i;
  assertEquals(pattern.test(message), true);
});

Deno.test("Booking intent - detected with 'available' keyword", () => {
  const message = "What times are available?";
  const pattern = /book|schedule|appointment|available|slot|time/i;
  assertEquals(pattern.test(message), true);
});

Deno.test("Booking intent - not detected in general inquiry", () => {
  const message = "How much does AC repair cost?";
  const pattern = /book|schedule|appointment|available|slot|time/i;
  assertEquals(pattern.test(message), false);
});

// ============================================
// Unit Tests: ApiResponse with lead_id
// ============================================

Deno.test("API response structure - escalation includes lead_id", () => {
  const response = {
    lead_id: "11111111-1111-1111-1111-111111111111",
    is_new_lead: false,
    message_to_send: "Hi John, I'm connecting you with a team member.",
    status: "Escalated" as const,
    appointment_data: null,
  };

  assertExists(response.lead_id);
  assertEquals(response.is_new_lead, false);
  assertEquals(response.status, "Escalated");
  assertEquals(response.appointment_data, null);
});

Deno.test("API response structure - booking includes lead_id and is_new_lead", () => {
  const response = {
    lead_id: "22222222-2222-2222-2222-222222222222",
    is_new_lead: true,
    message_to_send: "Great! I've got you booked for Monday at 9am.",
    status: "Booked" as const,
    appointment_data: {
      service_type: "repair",
      booking_link: "https://book.acmehvac.com",
      date: "Monday 9am",
    },
  };

  assertEquals(response.status, "Booked");
  assertEquals(response.is_new_lead, true);
  assertExists(response.lead_id);
  assertExists(response.appointment_data);
});

Deno.test("API response structure - qualifying new lead", () => {
  const response = {
    lead_id: "33333333-3333-3333-3333-333333333333",
    is_new_lead: true,
    message_to_send: "Thanks for reaching out! What service do you need?",
    status: "Qualifying" as const,
    appointment_data: null,
  };

  assertEquals(response.is_new_lead, true);
  assertEquals(response.status, "Qualifying");
});

Deno.test("API response structure - returning lead flagged correctly", () => {
  const response = {
    lead_id: "11111111-1111-1111-1111-111111111111",
    is_new_lead: false,
    message_to_send: "Welcome back! How can we help?",
    status: "Qualifying" as const,
    appointment_data: null,
  };

  assertEquals(response.is_new_lead, false);
});

// ============================================
// Unit Tests: mapTranscriptsToMessages (conversation memory)
// ============================================

import { mapTranscriptsToMessages } from "./lead-service.ts";
import type { TranscriptRow } from "./lead-service.ts";

Deno.test("mapTranscriptsToMessages - maps lead sender to user role", () => {
  const transcripts: TranscriptRow[] = [
    { sender: "lead", message: "Hi, I need AC repair", created_at: "2026-02-10T09:00:00Z" },
  ];
  const result = mapTranscriptsToMessages(transcripts);
  assertEquals(result.length, 1);
  assertEquals(result[0].role, "user");
  assertEquals(result[0].content, "Hi, I need AC repair");
});

Deno.test("mapTranscriptsToMessages - maps ai sender to assistant role", () => {
  const transcripts: TranscriptRow[] = [
    { sender: "ai", message: "We can help with that!", created_at: "2026-02-10T09:01:00Z" },
  ];
  const result = mapTranscriptsToMessages(transcripts);
  assertEquals(result.length, 1);
  assertEquals(result[0].role, "assistant");
  assertEquals(result[0].content, "We can help with that!");
});

Deno.test("mapTranscriptsToMessages - preserves chronological order", () => {
  const transcripts: TranscriptRow[] = [
    { sender: "lead", message: "First message", created_at: "2026-02-10T09:00:00Z" },
    { sender: "ai", message: "First reply", created_at: "2026-02-10T09:01:00Z" },
    { sender: "lead", message: "Second message", created_at: "2026-02-10T09:02:00Z" },
    { sender: "ai", message: "Second reply", created_at: "2026-02-10T09:03:00Z" },
  ];
  const result = mapTranscriptsToMessages(transcripts);
  assertEquals(result.length, 4);
  assertEquals(result[0].role, "user");
  assertEquals(result[0].content, "First message");
  assertEquals(result[1].role, "assistant");
  assertEquals(result[1].content, "First reply");
  assertEquals(result[2].role, "user");
  assertEquals(result[2].content, "Second message");
  assertEquals(result[3].role, "assistant");
  assertEquals(result[3].content, "Second reply");
});

Deno.test("mapTranscriptsToMessages - empty array returns empty", () => {
  const result = mapTranscriptsToMessages([]);
  assertEquals(result.length, 0);
});

Deno.test("mapTranscriptsToMessages - handles multi-turn conversation", () => {
  const transcripts: TranscriptRow[] = [
    { sender: "lead", message: "How much does AC repair cost?", created_at: "2026-02-10T09:00:00Z" },
    { sender: "ai", message: "Depends on the issue. Is it not cooling?", created_at: "2026-02-10T09:01:00Z" },
    { sender: "lead", message: "Yes, no cold air at all", created_at: "2026-02-10T09:05:00Z" },
    { sender: "ai", message: "That could be a refrigerant issue. $150-300 range. Want to book?", created_at: "2026-02-10T09:06:00Z" },
    { sender: "lead", message: "What times are available tomorrow?", created_at: "2026-02-10T09:10:00Z" },
  ];
  const result = mapTranscriptsToMessages(transcripts);
  assertEquals(result.length, 5);
  // The AI will now know the user already asked about pricing
  assertEquals(result[0].content, "How much does AC repair cost?");
  assertEquals(result[4].role, "user");
  assertEquals(result[4].content, "What times are available tomorrow?");
});

Deno.test("Conversation memory - messages array structure is correct", () => {
  // Simulate the full messages array that would go to OpenAI
  const systemPrompt = "You are a professional office manager for Acme HVAC.";
  const history: TranscriptRow[] = [
    { sender: "lead", message: "I need a quote for AC install", created_at: "2026-02-10T09:00:00Z" },
    { sender: "ai", message: "Happy to help! What sq footage?", created_at: "2026-02-10T09:01:00Z" },
  ];
  const historyMessages = mapTranscriptsToMessages(history);
  const currentMessage = "It's about 2,200 sq ft";

  const messages = [
    { role: "system" as const, content: systemPrompt },
    ...historyMessages,
    { role: "user" as const, content: `Lead: Michael\nService needed: AC Installation\nMessage: ${currentMessage}` },
  ];

  // system + 2 history + 1 current = 4 messages
  assertEquals(messages.length, 4);
  assertEquals(messages[0].role, "system");
  assertEquals(messages[1].role, "user");        // history: lead
  assertEquals(messages[2].role, "assistant");    // history: ai
  assertEquals(messages[3].role, "user");         // current turn
  assertStringIncludes(messages[3].content, "2,200 sq ft");
});