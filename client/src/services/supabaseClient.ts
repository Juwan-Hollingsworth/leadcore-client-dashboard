// client/src/services/supabaseClient.ts
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Client auth context
export async function authenticateClient(apiKey: string) {
  const response = await fetch(`${supabaseUrl}/functions/v1/validate-client`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': apiKey,
    },
  })
  
  if (!response.ok) {
    throw new Error('Invalid API key')
  }
  
  return response.json() // { clientId, settings }
}