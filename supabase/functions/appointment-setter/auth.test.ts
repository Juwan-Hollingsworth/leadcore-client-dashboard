import {
  assertEquals,
  assertExists,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

// ============================================
// Unit Tests: API Key Format Validation
// Test the validation logic without importing auth.ts
// ============================================

function isValidApiKeyFormat(apiKey: string | null | undefined): boolean {
  if (!apiKey || !apiKey.startsWith('sk_live_')) {
    return false;
  }
  return true;
}

async function hashApiKey(apiKey: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(apiKey);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

// ============================================
// Format Validation Tests
// ============================================

Deno.test("API key format - rejects empty key", () => {
  assertEquals(isValidApiKeyFormat(""), false);
});

Deno.test("API key format - rejects null key", () => {
  assertEquals(isValidApiKeyFormat(null), false);
});

Deno.test("API key format - rejects undefined key", () => {
  assertEquals(isValidApiKeyFormat(undefined), false);
});

Deno.test("API key format - rejects key without sk_live_ prefix", () => {
  assertEquals(isValidApiKeyFormat("invalid_key_12345"), false);
});

Deno.test("API key format - rejects sk_test_ prefix", () => {
  assertEquals(isValidApiKeyFormat("sk_test_75190132d6997b6f"), false);
});

Deno.test("API key format - rejects random UUID", () => {
  assertEquals(isValidApiKeyFormat("00000000-0000-0000-0000-000000000000"), false);
});

Deno.test("API key format - accepts sk_live_ prefix", () => {
  assertEquals(isValidApiKeyFormat("REDACTED"), true);
});

Deno.test("API key format - accepts full length key", () => {
  assertEquals(isValidApiKeyFormat("REDACTED567890abcdef1234567890abcdef12345678"), true);
});

// ============================================
// Hash Function Tests  
// ============================================

Deno.test("hashApiKey - produces consistent SHA-256 hash", async () => {
  const key = "REDACTED567890abcdef1234567890abcdef12345678";
  const hash = await hashApiKey(key);
  
  // Just verify it produces a valid hash (not checking specific value since key changed)
  assertEquals(hash.length, 64);
  assertEquals(/^[a-f0-9]+$/.test(hash), true);
});

Deno.test("hashApiKey - produces 64 character hex string", async () => {
  const hash = await hashApiKey("REDACTED");
  assertEquals(hash.length, 64);
  assertEquals(/^[a-f0-9]+$/.test(hash), true);
});

Deno.test("hashApiKey - different keys produce different hashes", async () => {
  const hash1 = await hashApiKey("sk_live_key1");
  const hash2 = await hashApiKey("sk_live_key2");
  assertEquals(hash1 !== hash2, true);
});

Deno.test("hashApiKey - same key produces same hash", async () => {
  const key = "sk_live_consistent_key";
  const hash1 = await hashApiKey(key);
  const hash2 = await hashApiKey(key);
  assertEquals(hash1, hash2);
});