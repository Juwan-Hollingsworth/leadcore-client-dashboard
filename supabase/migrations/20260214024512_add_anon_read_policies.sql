-- Allow anon role to read data for the demo dashboard
-- This only grants SELECT (read) access, no writes

CREATE POLICY "Anon can read leads"
  ON leads FOR SELECT TO anon USING (true);

CREATE POLICY "Anon can read transcripts"
  ON transcripts FOR SELECT TO anon USING (true);

CREATE POLICY "Anon can read clients"
  ON clients FOR SELECT TO anon USING (true);