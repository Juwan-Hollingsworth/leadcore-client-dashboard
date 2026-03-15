import {
  assertEquals,
  assertExists,
  assertStringIncludes,
} from "https://deno.land/std@0.208.0/assert/mod.ts";

// Import actual functions from utils - changes will break tests
import {
  corsHeaders,
  hashApiKey,
  generateApiKey,
  validateCreateClientPayload,
  validateRotateKeyPayload,
  validateDeactivatePayload,
  isValidAction,
  validActions,
} from "./utils.ts";

// ============================================
// Unit Tests: generateApiKey
// ============================================

Deno.test("generateApiKey - starts with sk_live_ prefix", () => {
  const key = generateApiKey();
  assertEquals(key.startsWith("sk_live_"), true);
});

Deno.test("generateApiKey - has correct length (sk_live_ + 64 hex chars)", () => {
  const key = generateApiKey();
  assertEquals(key.length, 8 + 64);
});

Deno.test("generateApiKey - contains only valid hex characters after prefix", () => {
  const key = generateApiKey();
  const hexPart = key.replace("sk_live_", "");
  assertEquals(/^[a-f0-9]+$/.test(hexPart), true);
});

Deno.test("generateApiKey - produces unique keys", () => {
  const keys = new Set<string>();
  for (let i = 0; i < 100; i++) {
    keys.add(generateApiKey());
  }
  assertEquals(keys.size, 100);
});

// ============================================
// Unit Tests: hashApiKey
// ============================================

Deno.test("hashApiKey - produces 64 character SHA-256 hash", async () => {
  const hash = await hashApiKey("REDACTED");
  assertEquals(hash.length, 64);
});

Deno.test("hashApiKey - produces valid hex string", async () => {
  const hash = await hashApiKey("REDACTED");
  assertEquals(/^[a-f0-9]+$/.test(hash), true);
});

Deno.test("hashApiKey - same input produces same hash", async () => {
  const key = "sk_live_consistent_key_12345";
  const hash1 = await hashApiKey(key);
  const hash2 = await hashApiKey(key);
  assertEquals(hash1, hash2);
});

Deno.test("hashApiKey - different inputs produce different hashes", async () => {
  const hash1 = await hashApiKey("sk_live_key_one");
  const hash2 = await hashApiKey("sk_live_key_two");
  assertEquals(hash1 !== hash2, true);
});

Deno.test("hashApiKey - known key produces expected hash", async () => {
  const key = "REDACTED_API_KEY";
  const hash = await hashApiKey(key);
  assertEquals(hash, "d20e3745c096785a075283dde93910ee79fb739c8376745f704a07ec45b5bea2");
});

// ============================================
// Unit Tests: isValidAction
// ============================================

Deno.test("isValidAction - create_client is valid", () => {
  assertEquals(isValidAction("create_client"), true);
});

Deno.test("isValidAction - rotate_api_key is valid", () => {
  assertEquals(isValidAction("rotate_api_key"), true);
});

Deno.test("isValidAction - deactivate_client is valid", () => {
  assertEquals(isValidAction("deactivate_client"), true);
});

Deno.test("isValidAction - unknown action is invalid", () => {
  assertEquals(isValidAction("delete_all_data"), false);
  assertEquals(isValidAction(""), false);
  assertEquals(isValidAction("CREATE_CLIENT"), false);
  assertEquals(isValidAction(null), false);
  assertEquals(isValidAction(undefined), false);
  assertEquals(isValidAction(123), false);
});

// ============================================
// Unit Tests: validateCreateClientPayload
// ============================================

Deno.test("validateCreateClientPayload - valid with name only", () => {
  assertEquals(validateCreateClientPayload({ name: "Test Company" }), true);
});

Deno.test("validateCreateClientPayload - valid with name and settings", () => {
  assertEquals(validateCreateClientPayload({ 
    name: "Test Company",
    settings: { timezone: "America/New_York" }
  }), true);
});

Deno.test("validateCreateClientPayload - invalid without name", () => {
  assertEquals(validateCreateClientPayload({ settings: {} }), false);
});

Deno.test("validateCreateClientPayload - invalid with empty name", () => {
  assertEquals(validateCreateClientPayload({ name: "" }), false);
});

Deno.test("validateCreateClientPayload - invalid with null", () => {
  assertEquals(validateCreateClientPayload(null), false);
});

Deno.test("validateCreateClientPayload - invalid with number name", () => {
  assertEquals(validateCreateClientPayload({ name: 123 }), false);
});

// ============================================
// Unit Tests: validateRotateKeyPayload
// ============================================

Deno.test("validateRotateKeyPayload - valid payload", () => {
  assertEquals(validateRotateKeyPayload({
    client_id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    current_api_key: "sk_live_abc123def456"
  }), true);
});

Deno.test("validateRotateKeyPayload - invalid without client_id", () => {
  assertEquals(validateRotateKeyPayload({
    current_api_key: "sk_live_abc123"
  }), false);
});

Deno.test("validateRotateKeyPayload - invalid without current_api_key", () => {
  assertEquals(validateRotateKeyPayload({
    client_id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
  }), false);
});

Deno.test("validateRotateKeyPayload - invalid with wrong key prefix", () => {
  assertEquals(validateRotateKeyPayload({
    client_id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    current_api_key: "sk_test_abc123"
  }), false);
});

Deno.test("validateRotateKeyPayload - invalid with empty client_id", () => {
  assertEquals(validateRotateKeyPayload({
    client_id: "",
    current_api_key: "sk_live_abc123"
  }), false);
});

// ============================================
// Unit Tests: validateDeactivatePayload
// ============================================

Deno.test("validateDeactivatePayload - valid payload", () => {
  assertEquals(validateDeactivatePayload({
    client_id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
  }), true);
});

Deno.test("validateDeactivatePayload - invalid without client_id", () => {
  assertEquals(validateDeactivatePayload({}), false);
});

Deno.test("validateDeactivatePayload - invalid with empty client_id", () => {
  assertEquals(validateDeactivatePayload({ client_id: "" }), false);
});

Deno.test("validateDeactivatePayload - invalid with null", () => {
  assertEquals(validateDeactivatePayload(null), false);
});

// ============================================
// Unit Tests: CORS Headers
// ============================================

Deno.test("corsHeaders - allow all origins", () => {
  assertEquals(corsHeaders['Access-Control-Allow-Origin'], '*');
});

Deno.test("corsHeaders - include required headers", () => {
  assertStringIncludes(corsHeaders['Access-Control-Allow-Headers'], 'authorization');
  assertStringIncludes(corsHeaders['Access-Control-Allow-Headers'], 'apikey');
  assertStringIncludes(corsHeaders['Access-Control-Allow-Headers'], 'content-type');
});

// ============================================
// Unit Tests: validActions array
// ============================================

Deno.test("validActions - contains exactly 3 actions", () => {
  assertEquals(validActions.length, 3);
});

Deno.test("validActions - is readonly", () => {
  // TypeScript enforces this at compile time with 'as const'
  // Runtime check that array exists and has expected values
  assertEquals([...validActions].sort(), ["create_client", "deactivate_client", "rotate_api_key"]);
});