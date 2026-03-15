-- Enable Realtime for leads and transcripts tables
-- so the dashboard updates live when the Edge Function writes data.

ALTER PUBLICATION supabase_realtime ADD TABLE leads;
ALTER PUBLICATION supabase_realtime ADD TABLE transcripts;