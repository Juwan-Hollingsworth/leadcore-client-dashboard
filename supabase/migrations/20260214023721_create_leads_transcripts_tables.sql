/*
  # Create Leads and Transcripts Tables

  1. New Tables
    - `leads` - Stores lead information for each client
    - `transcripts` - Stores conversation messages between leads and AI

  2. Security
    - Enable RLS on both tables
    - Policies scoped to client_id for multi-tenant isolation
*/

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Leads Table
CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  status TEXT DEFAULT 'Qualifying' CHECK (status IN ('Qualifying', 'Booked', 'Escalated', 'DNC')),
  service_type TEXT,
  ai_confidence FLOAT,
  timezone TEXT DEFAULT 'America/New_York',
  booking_link TEXT,
  last_interaction TIMESTAMPTZ DEFAULT now(),
  appointment_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(client_id, phone)
);

-- 2. Transcripts Table
CREATE TABLE IF NOT EXISTS transcripts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID REFERENCES leads(id) ON DELETE CASCADE,
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  sender TEXT CHECK (sender IN ('lead', 'ai', 'system')),
  message TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_leads_client_id ON leads(client_id);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
CREATE INDEX IF NOT EXISTS idx_leads_last_interaction ON leads(last_interaction DESC);
CREATE INDEX IF NOT EXISTS idx_transcripts_lead_id ON transcripts(lead_id);
CREATE INDEX IF NOT EXISTS idx_transcripts_client_id ON transcripts(client_id);
CREATE INDEX IF NOT EXISTS idx_transcripts_created_at ON transcripts(created_at DESC);

-- Enable RLS
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE transcripts ENABLE ROW LEVEL SECURITY;

-- RLS Policies for leads (multi-tenant isolation)
CREATE POLICY "Clients can view their own leads"
  ON leads FOR SELECT
  USING (client_id = current_setting('app.current_client_id', true)::uuid);

CREATE POLICY "Clients can insert their own leads"
  ON leads FOR INSERT
  WITH CHECK (client_id = current_setting('app.current_client_id', true)::uuid);

CREATE POLICY "Clients can update their own leads"
  ON leads FOR UPDATE
  USING (client_id = current_setting('app.current_client_id', true)::uuid);

CREATE POLICY "Service role has full access to leads"
  ON leads FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- RLS Policies for transcripts
CREATE POLICY "Clients can view their own transcripts"
  ON transcripts FOR SELECT
  USING (client_id = current_setting('app.current_client_id', true)::uuid);

CREATE POLICY "Clients can insert their own transcripts"
  ON transcripts FOR INSERT
  WITH CHECK (client_id = current_setting('app.current_client_id', true)::uuid);

CREATE POLICY "Service role has full access to transcripts"
  ON transcripts FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
