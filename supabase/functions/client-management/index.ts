// supabase/functions/client-management/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import {
  corsHeaders,
  hashApiKey,
  generateApiKey,
  validateCreateClientPayload,
  validateRotateKeyPayload,
  validateDeactivatePayload,
  isValidAction,
} from './utils.ts'

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    )

    const { action, ...payload } = await req.json()

    if (!isValidAction(action)) {
      return new Response(
        JSON.stringify({ error: 'Unknown action' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    switch (action) {
      case 'create_client': {
        if (!validateCreateClientPayload(payload)) {
          return new Response(
            JSON.stringify({ error: 'Invalid payload: name is required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        const { name, settings } = payload
        const apiKey = generateApiKey()
        const apiKeyHash = await hashApiKey(apiKey)

        const { data, error } = await supabaseAdmin
          .from('clients')
          .insert({
            name,
            api_key_hash: apiKeyHash,
            settings: settings || {},
          })
          .select('id, name, created_at')
          .single()

        if (error) throw error

        return new Response(
          JSON.stringify({
            success: true,
            client: data,
            api_key: apiKey,
            warning: 'Save this API key securely. It cannot be retrieved again.',
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      case 'rotate_api_key': {
        if (!validateRotateKeyPayload(payload)) {
          return new Response(
            JSON.stringify({ error: 'Invalid payload: client_id and current_api_key required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        const { client_id, current_api_key } = payload
        
        const currentHash = await hashApiKey(current_api_key)
        const { data: client } = await supabaseAdmin
          .from('clients')
          .select('id')
          .eq('id', client_id)
          .eq('api_key_hash', currentHash)
          .single()

        if (!client) {
          return new Response(
            JSON.stringify({ error: 'Invalid credentials' }),
            { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        const newApiKey = generateApiKey()
        const newApiKeyHash = await hashApiKey(newApiKey)

        await supabaseAdmin
          .from('clients')
          .update({ api_key_hash: newApiKeyHash, updated_at: new Date().toISOString() })
          .eq('id', client_id)

        return new Response(
          JSON.stringify({
            success: true,
            api_key: newApiKey,
            warning: 'Save this new API key securely. The old key is now invalid.',
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }

      case 'deactivate_client': {
        if (!validateDeactivatePayload(payload)) {
          return new Response(
            JSON.stringify({ error: 'Invalid payload: client_id required' }),
            { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          )
        }

        const { client_id } = payload
        
        await supabaseAdmin
          .from('clients')
          .update({ is_active: false, updated_at: new Date().toISOString() })
          .eq('id', client_id)

        return new Response(
          JSON.stringify({ success: true }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
    }
  } catch (error) {
    return new Response(
      JSON.stringify({ error: (error as Error).message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})