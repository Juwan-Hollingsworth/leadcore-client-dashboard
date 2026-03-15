# AI Appointment Setter - LeadCore

A serverless edge function that acts as an AI-powered appointment setter for HVAC/Plumbing businesses. Handles incoming SMS webhooks and responds with qualifying questions or booking links.

## Environment Variables

Set the following environment variables in your Supabase project:

### Required

| Variable | Description |
|----------|-------------|
| `OPENAI_API_KEY` | Your OpenAI API key for GPT-4o-mini |

### Optional

| Variable | Description | Default |
|----------|-------------|---------|
| `COMPANY_NAME` | Business name used in responses | "Our Company" |
| `CALENDAR_TYPE` | Calendar provider: `google` or `ghl` | "google" |
| `CALENDAR_ID` | Google Calendar ID or GHL Location ID | - |
| `CALENDAR_API_KEY` | API key for calendar provider | - |

## API Usage

### Endpoint

```
POST /functions/v1/appointment-setter
```

### Request Headers

```
Authorization: Bearer <SUPABASE_ANON_KEY>
Content-Type: application/json
```

### Request Body

```json
{
  "lead_phone": "+15551234567",
  "lead_name": "John Smith",
  "last_message": "My AC stopped working, need help ASAP",
  "service_type": "HVAC Repair",
  "company_name": "Cool Air HVAC"
}
```

### Response

```json
{
  "message_to_send": "Hi John! Sorry about your AC. Is it not cooling at all or making strange noises? We have openings tomorrow at 9am.",
  "status": "Qualifying",
  "appointment_data": null
}
```

### Response Fields

| Field | Type | Description |
|-------|------|-------------|
| `message_to_send` | string | SMS response (max 160 chars) |
| `status` | string | `Qualifying`, `Booked`, or `Escalated` |
| `appointment_data` | object/null | Booking details if applicable |

### Status Values

- **Qualifying**: Lead is being qualified for service type and urgency
- **Booked**: Appointment has been scheduled or booking link sent
- **Escalated**: Human follow-up required (hostile or off-topic messages)

## Escalation Triggers

The system automatically escalates to human review when detecting:

- Profanity or hostile language
- Legal threats (lawyer, sue, court)
- Complaints (BBB, fraud, scam)
- Requests for management
- Off-topic or wrong number messages

## Calendar Integration

### Google Calendar

1. Create a Google Cloud project
2. Enable the Calendar API
3. Create an API key
4. Set `CALENDAR_TYPE=google`
5. Set `CALENDAR_ID` to your calendar email
6. Set `CALENDAR_API_KEY` to your API key

### GoHighLevel (GHL)

1. Get your GHL API key from Settings > API Keys
2. Set `CALENDAR_TYPE=ghl`
3. Set `CALENDAR_ID` to your Location ID
4. Set `CALENDAR_API_KEY` to your GHL API key

## Architecture

```
appointment-setter/
├── index.ts           # Main handler and routing
├── types.ts           # TypeScript interfaces
├── openai-service.ts  # OpenAI API with retry logic
└── calendar-service.ts # Calendar availability fetching
```

## Features

- GPT-4o-mini powered responses
- Automatic retry logic (3 attempts with exponential backoff)
- SMS-compliant 160 character limit
- Automatic escalation detection
- Multi-calendar support (Google/GHL)
- Business hours slot generation (Mon-Fri, 8am-5pm)

## Testing

### Unit Tests (Deno)

Run unit tests for Edge Functions:

```bash
# Install Deno (if not installed)
brew install deno

# Run all tests
deno test supabase/functions/

# Run specific function tests
deno test supabase/functions/appointment-setter/
deno test supabase/functions/client-management/

# Run with coverage
deno test --coverage=coverage supabase/functions/
```

### API Tests (Bruno)

Run integration tests against local Supabase:

```bash
# Start local Supabase
supabase start
supabase functions serve --env-file .env

# Reset database (applies migrations + seed data)
supabase db reset

# Run all API tests
cd bruno && npx @usebruno/cli run . --env local -r

# Run specific endpoint tests
cd bruno && npx @usebruno/cli run ./appointment-setter --env local
cd bruno && npx @usebruno/cli run ./client-management --env local
```

### Test Coverage

| Function | Unit Tests | API Tests |
|----------|------------|-----------|
| appointment-setter | `auth.test.ts`, `index.test.ts` | 6 requests, 18 assertions |
| client-management | `index.test.ts` | 4 requests, 13 assertions |

### Bruno Collection Structure

```
bruno/
├── bruno.json                    # Collection config
├── environments/
│   ├── local.bru                 # Local dev environment
│   └── production.bru            # Production (gitignored)
├── appointment-setter/
│   ├── basic-inquiry.bru
│   ├── booking-request.bru
│   ├── escalation-trigger.bru
│   ├── hostile-language.bru
│   ├── missing-api-key.bru
│   └── invalid-payload.bru
└── client-management/
    ├── create-client.bru
    ├── rotate-api-key.bru
    ├── deactivate-client.bru
    └── invalid-action.bru
```

## Local Development

```bash
# Install dependencies
npm run install:client

# Start Supabase locally
supabase start

# Serve Edge Functions with env vars
supabase functions serve --env-file .env

# Reset database (run migrations + seed)
supabase db reset
```

## Database

### Migrations

Database schema is managed via migrations in `supabase/migrations/`. Apply with:

```bash
supabase db reset  # Local: drops and recreates
supabase db push   # Remote: applies pending migrations
```

### Seed Data

Test data is loaded from `supabase/seed.sql` during `db reset`. Includes a test client with API key for local development.


Request → Auth (X-API-Key → client_id)
       → upsertLead(client_id, phone)
           ├─ SELECT leads WHERE client_id + phone
           ├─ Found?  → UPDATE last_interaction, return lead_id
           └─ Not found? → INSERT new lead, return lead_id
       → appendTranscript(lead_id, "lead", message)
       → Escalation check / OpenAI call
       → appendTranscript(lead_id, "ai", response)
       → updateLeadStatus(lead_id, status)
       → Return { lead_id, is_new_lead, message_to_send, status, appointment_data }

       [
  { role: "system",    content: "You are a professional office manager for Premier HVAC..." },
  { role: "user",      content: "How much does AC repair cost?" },          ← history[0]
  { role: "assistant", content: "Depends on the issue. Is it not cooling?" }, ← history[1]
  { role: "user",      content: "Yes, no cold air at all" },                ← history[2]
  { role: "assistant", content: "That could be refrigerant. $150-300..." }, ← history[3]
  { role: "user",      content: "Lead: John\nService: HVAC\nMessage: What times tomorrow?" } ← current
]# leadcore-client-dashboard
