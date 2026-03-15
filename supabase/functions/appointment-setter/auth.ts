// supabase/functions/appointment-setter/auth.ts
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

export interface AuthResult {
  isValid: boolean;
  clientId?: string;
  error?: string;
}

async function hashApiKey(apiKey: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(apiKey)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

export async function validateApiKey(apiKey: string): Promise<AuthResult> {
  if (!apiKey || !apiKey.startsWith('sk_live_')) {
    return { isValid: false, error: 'Invalid API key format' }
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false } }
  )

  const apiKeyHash = await hashApiKey(apiKey)

  const { data: client, error } = await supabase
    .from('clients')
    .select('id, is_active')
    .eq('api_key_hash', apiKeyHash)
    .single()

  if (error || !client) {
    return { isValid: false, error: 'Invalid API key' }
  }

  if (!client.is_active) {
    return { isValid: false, error: 'API key has been deactivated' }
  }

  return { isValid: true, clientId: client.id }
}