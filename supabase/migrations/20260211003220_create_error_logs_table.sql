/*
  # Create Error Logs Table

  1. New Tables
    - `error_logs`
      - `id` (uuid, primary key) - Unique identifier for each error log
      - `error_type` (text) - Category of error (component_error, api_error, etc.)
      - `message` (text) - Human-readable error message
      - `stack_trace` (text) - JavaScript stack trace
      - `component_name` (text) - Component where error occurred
      - `severity` (text) - Error severity level (low, medium, high, critical)
      - `url` (text) - Page URL where error occurred
      - `user_agent` (text) - Browser user agent string
      - `metadata` (jsonb) - Additional contextual data
      - `created_at` (timestamptz) - When the error occurred

  2. Security
    - Enable RLS on `error_logs` table
    - Add policy for authenticated users to insert errors
    - Add policy for service role to read all errors

  3. Notes
    - This table stores frontend error logs for monitoring
    - Errors are batched and sent from the client-side error logger
    - Sensitive data should be sanitized before logging
*/

CREATE TABLE IF NOT EXISTS error_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  error_type text NOT NULL DEFAULT 'unknown',
  message text NOT NULL DEFAULT '',
  stack_trace text DEFAULT '',
  component_name text DEFAULT NULL,
  severity text NOT NULL DEFAULT 'medium',
  url text DEFAULT NULL,
  user_agent text DEFAULT NULL,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE error_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert error logs"
  ON error_logs
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Service role can read error logs"
  ON error_logs
  FOR SELECT
  TO service_role
  USING (true);

CREATE INDEX IF NOT EXISTS idx_error_logs_created_at ON error_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_type ON error_logs (error_type);
CREATE INDEX IF NOT EXISTS idx_error_logs_severity ON error_logs (severity);
