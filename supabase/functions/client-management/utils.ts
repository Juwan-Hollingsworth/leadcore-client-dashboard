// supabase/functions/client-management/utils.ts

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

export async function hashApiKey(apiKey: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(apiKey);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateApiKey(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return `sk_live_${Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('')}`;
}

export interface CreateClientPayload {
  name: string;
  settings?: Record<string, unknown>;
}

export interface RotateKeyPayload {
  client_id: string;
  current_api_key: string;
}

export interface DeactivateClientPayload {
  client_id: string;
}

export function validateCreateClientPayload(payload: unknown): payload is CreateClientPayload {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as Record<string, unknown>;
  return typeof p.name === "string" && p.name.length > 0;
}

export function validateRotateKeyPayload(payload: unknown): payload is RotateKeyPayload {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as Record<string, unknown>;
  return (
    typeof p.client_id === "string" && 
    p.client_id.length > 0 &&
    typeof p.current_api_key === "string" &&
    p.current_api_key.startsWith("sk_live_")
  );
}

export function validateDeactivatePayload(payload: unknown): payload is DeactivateClientPayload {
  if (!payload || typeof payload !== "object") return false;
  const p = payload as Record<string, unknown>;
  return typeof p.client_id === "string" && p.client_id.length > 0;
}

export const validActions = ["create_client", "rotate_api_key", "deactivate_client"] as const;
export type ActionType = typeof validActions[number];

export function isValidAction(action: unknown): action is ActionType {
  return typeof action === "string" && validActions.includes(action as ActionType);
}