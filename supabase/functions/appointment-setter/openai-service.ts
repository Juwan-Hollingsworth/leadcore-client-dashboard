import type { OpenAIMessage, OpenAIResponse } from "./types.ts";

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function callOpenAI(
  messages: OpenAIMessage[],
  apiKey: string,
  retryCount = 0
): Promise<string> {
  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages,
        max_tokens: 150,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`OpenAI API error: ${response.status} - ${errorText}`);
    }

    const data = (await response.json()) as OpenAIResponse;
    const content = data.choices[0]?.message?.content;

    if (!content) {
      throw new Error("No content in OpenAI response");
    }

    return content.trim();
  } catch (error) {
    if (retryCount < MAX_RETRIES) {
      await sleep(RETRY_DELAY_MS * (retryCount + 1));
      return callOpenAI(messages, apiKey, retryCount + 1);
    }
    throw error;
  }
}

export function buildSystemPrompt(
  companyName: string,
  availableSlots: string[]
): string {
  const slotsText =
    availableSlots.length > 0
      ? `Available slots: ${availableSlots.slice(0, 3).join(", ")}`
      : "No immediate slots available, offer callback.";

  return `You are a professional office manager for ${companyName}. Your goal is to qualify if the lead needs urgent repair or a quote, then offer a booking link. ${slotsText}

RULES:
- Keep responses under 160 characters (SMS limit)
- Be friendly but professional
- If urgent repair needed, prioritize booking
- If just quote request, offer consultation
- Reference prior conversation context when relevant — don't repeat questions already answered
- Booking link: https://book.${companyName.toLowerCase().replace(/\s+/g, "")}.com`;
}

export function detectEscalation(message: string): boolean {
  const hostilePatterns = [
    /\b(fuck|shit|damn|ass|hell)\b/i,
    /\b(sue|lawyer|attorney|court)\b/i,
    /\b(scam|fraud|rip.?off|cheat)\b/i,
    /\b(hate|worst|terrible|awful)\b/i,
    /\b(manager|supervisor|owner|boss)\b/i,
    /\b(bbb|better business|complaint|report)\b/i,
  ];

  const offTopicPatterns = [
    /\b(pizza|restaurant|food|movie|weather)\b/i,
    /\b(wrong number|who is this|stop texting)\b/i,
  ];

  const allPatterns = [...hostilePatterns, ...offTopicPatterns];
  return allPatterns.some((pattern) => pattern.test(message));
}

export function truncateResponse(response: string): string {
  if (response.length <= 160) {
    return response;
  }

  const truncated = response.substring(0, 157);
  const lastSpace = truncated.lastIndexOf(" ");

  if (lastSpace > 100) {
    return truncated.substring(0, lastSpace) + "...";
  }

  return truncated + "...";
}
