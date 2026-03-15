-- Enable the UUID extension (crucial for uuid_generate_v4)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Leads Table
CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  phone TEXT UNIQUE NOT NULL,
  status TEXT DEFAULT 'Qualifying' CHECK (status IN ('Qualifying', 'Booked', 'Escalated', 'DNC')),
  service_type TEXT,
  ai_confidence FLOAT,
  timezone TEXT DEFAULT 'America/New_York',
  booking_link TEXT,
  last_interaction TIMESTAMPTZ DEFAULT now(),
  appointment_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Transcripts Table
CREATE TABLE IF NOT EXISTS transcripts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lead_id UUID REFERENCES leads(id) ON DELETE CASCADE,
  sender TEXT CHECK (sender IN ('lead', 'ai', 'system')),
  message TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Unified Logger Table
CREATE TABLE IF NOT EXISTS logger (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMPTZ DEFAULT now(),
  event_type TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT DEFAULT 'info' CHECK (severity IN ('info', 'low', 'medium', 'high', 'critical')),
  stack_trace TEXT,
  context TEXT,
  metadata JSONB DEFAULT '{}',
  lead_id UUID REFERENCES leads(id) ON DELETE SET NULL
);

-- Create Index for high-performance log querying
CREATE INDEX IF NOT EXISTS idx_logger_created_at ON logger (created_at DESC);

-- The Fix: Correct syntax for setting search path
SET search_path TO public;