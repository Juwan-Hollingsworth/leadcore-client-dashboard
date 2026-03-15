-- Seed file for local development
-- Test API Key: set TEST_API_KEY env var (see README)

-- 1. Test Client
INSERT INTO public.clients (id, name, api_key_hash, settings, is_active)
VALUES (
  'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  'Premier HVAC & Plumbing',
  'd20e3745c096785a075283dde93910ee79fb739c8376745f704a07ec45b5bea2',
  '{"timezone": "America/New_York", "notifications_enabled": true, "companyName": "Premier HVAC & Plumbing", "bookingLink": "https://calendly.com/premier-hvac", "escalationEmail": "dispatch@premier-hvac.com"}',
  true
)
ON CONFLICT (id) DO NOTHING;

-- 2. Test Leads
INSERT INTO public.leads (id, client_id, name, phone, status, service_type, ai_confidence, timezone, booking_link, last_interaction, appointment_date, created_at) VALUES
  ('11111111-1111-1111-1111-111111111111', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'John Martinez', '+15552345678', 'Booked', 'HVAC Repair', 0.94, 'America/New_York', 'https://calendly.com/premier-hvac/john', '2026-02-10T14:32:00Z', '2026-02-11T09:00:00Z', '2026-02-10T09:15:00Z'),
  ('22222222-2222-2222-2222-222222222222', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'Sarah Thompson', '+15558765432', 'Escalated', 'Plumbing Emergency', 0.99, 'America/New_York', NULL, '2026-02-10T13:45:00Z', NULL, '2026-02-10T12:30:00Z'),
  ('33333333-3333-3333-3333-333333333333', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'Michael Chen', '+15551112222', 'Qualifying', 'AC Installation', 0.91, 'America/New_York', NULL, '2026-02-10T15:10:00Z', NULL, '2026-02-10T14:45:00Z'),
  ('44444444-4444-4444-4444-444444444444', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'Emily Davis', '+15553334444', 'Qualifying', 'Water Heater', 0.85, 'America/New_York', NULL, '2026-02-10T15:25:00Z', NULL, '2026-02-10T15:20:00Z'),
  ('55555555-5555-5555-5555-555555555555', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'Robert Wilson', '+15555556666', 'Booked', 'HVAC Maintenance', 0.96, 'America/New_York', 'https://calendly.com/premier-hvac/robert', '2026-02-09T16:40:00Z', '2026-02-10T14:00:00Z', '2026-02-09T10:00:00Z'),
  ('66666666-6666-6666-6666-666666666666', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'Lisa Anderson', '+15557778888', 'DNC', 'Drain Cleaning', 0.72, 'America/New_York', NULL, '2026-02-08T11:20:00Z', NULL, '2026-02-08T09:00:00Z'),
  ('77777777-7777-7777-7777-777777777777', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'David Brown', '+15559990000', 'Qualifying', 'Furnace Repair', 0.88, 'America/New_York', NULL, '2026-02-10T10:15:00Z', NULL, '2026-02-10T09:30:00Z')
ON CONFLICT DO NOTHING;

-- 3. Test Transcripts
INSERT INTO public.transcripts (id, lead_id, client_id, sender, message, metadata, created_at) VALUES
  -- John Martinez (Booked flow)
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'lead', 'Hi, my AC stopped blowing cold air this morning. Can someone come take a look?', '{}', '2026-02-10T09:15:00Z'),
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'ai', 'Hi John! Sorry to hear about your AC. Is it making any unusual noises, or just not cooling? We have openings tomorrow at 9am and 2pm.', '{"confidenceScore": 0.94, "intentDetected": "service_request_hvac", "suggestedSlots": ["2026-02-11T09:00", "2026-02-11T14:00"]}', '2026-02-10T09:16:00Z'),
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'lead', 'It''s just not cooling at all. 9am tomorrow works for me.', '{}', '2026-02-10T09:20:00Z'),
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'ai', 'Perfect! You''re booked for tomorrow 9am. A tech will call 30 min before. Book here to confirm: link.co/book', '{"confidenceScore": 0.98, "intentDetected": "booking_confirmation"}', '2026-02-10T09:21:00Z'),
  (gen_random_uuid(), '11111111-1111-1111-1111-111111111111', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'system', 'Appointment booked: Feb 11, 2026 at 9:00 AM - HVAC Repair', '{}', '2026-02-10T09:21:30Z'),

  -- Sarah Thompson (Escalation flow)
  (gen_random_uuid(), '22222222-2222-2222-2222-222222222222', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'lead', 'THERE IS WATER EVERYWHERE! My pipe burst and my basement is flooding!', '{}', '2026-02-10T12:30:00Z'),
  (gen_random_uuid(), '22222222-2222-2222-2222-222222222222', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'ai', 'This sounds like an emergency! Please shut off your main water valve. I''m flagging this for immediate callback.', '{"confidenceScore": 0.99, "intentDetected": "emergency_plumbing", "escalationReason": "emergency_situation"}', '2026-02-10T12:31:00Z'),
  (gen_random_uuid(), '22222222-2222-2222-2222-222222222222', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'system', 'ESCALATED: Emergency plumbing situation - Requires immediate human follow-up', '{"intentDetected": "escalation", "escalationReason": "emergency_situation"}', '2026-02-10T12:31:30Z'),
  (gen_random_uuid(), '22222222-2222-2222-2222-222222222222', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'lead', 'I found the valve! When can someone get here? This is ridiculous that I can''t talk to a real person!', '{}', '2026-02-10T13:45:00Z'),

  -- Michael Chen (Qualifying flow)
  (gen_random_uuid(), '33333333-3333-3333-3333-333333333333', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'lead', 'I''m looking to get a new AC unit installed. Can you give me a quote?', '{}', '2026-02-10T14:45:00Z'),
  (gen_random_uuid(), '33333333-3333-3333-3333-333333333333', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'ai', 'Hi Michael! Happy to help with AC installation. What''s the square footage of your home, and is this a replacement or first-time install?', '{"confidenceScore": 0.91, "intentDetected": "quote_request_hvac"}', '2026-02-10T14:46:00Z'),
  (gen_random_uuid(), '33333333-3333-3333-3333-333333333333', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'lead', 'It''s about 2,200 sq ft. Replacing an old unit from 2008.', '{}', '2026-02-10T15:10:00Z'),

  -- Emily Davis (Qualifying flow)
  (gen_random_uuid(), '44444444-4444-4444-4444-444444444444', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'lead', 'Hello, is anyone there?', '{}', '2026-02-10T15:20:00Z'),
  (gen_random_uuid(), '44444444-4444-4444-4444-444444444444', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'ai', 'Hi Emily! Yes, I''m here to help. What can we assist you with today - HVAC or plumbing?', '{"confidenceScore": 0.85, "intentDetected": "greeting_inquiry"}', '2026-02-10T15:21:00Z'),
  (gen_random_uuid(), '44444444-4444-4444-4444-444444444444', 'a1b2c3d4-e5f6-7890-abcd-ef1234567890', 'lead', 'My water heater is making weird noises', '{}', '2026-02-10T15:25:00Z')
ON CONFLICT DO NOTHING;