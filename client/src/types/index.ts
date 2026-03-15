// Lead status matches DB CHECK constraint
export type LeadStatus = 'Qualifying' | 'Booked' | 'Escalated' | 'DNC';

// Severity for logger matches DB CHECK constraint
export type LogSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';

// Sender type for transcripts matches DB CHECK constraint
export type MessageSender = 'lead' | 'ai' | 'system';

export interface Lead {
  id: string;
  client_id: string; // NEW
  name: string;
  phone: string;
  status: LeadStatus;
  service_type: string | null;
  ai_confidence: number | null;
  timezone: string;
  booking_link: string | null;
  last_interaction: string;
  appointment_date: string | null;
  created_at: string;
}

export interface Transcript {
  id: string;
  lead_id: string;
  client_id: string; // NEW
  sender: MessageSender;
  message: string;
  metadata: TranscriptMetadata;
  created_at: string;
}

export interface TranscriptMetadata {
  confidenceScore?: number;
  intentDetected?: string;
  escalationReason?: string;
  suggestedSlots?: string[];
  rawResponse?: object;
}

export interface LogEntry {
  id: string;
  created_at: string;
  event_type: string;
  message: string;
  severity: LogSeverity;
  stack_trace: string | null;
  context: string | null;
  metadata: Record<string, unknown>;
  lead_id: string | null;
}

export interface BusinessSettings {
  companyName: string;
  bookingLink: string;
  businessHours: {
    start: string;
    end: string;
    days: string[];
  };
  escalationEmail: string;
}

export interface DashboardMetrics {
  totalLeads: number;
  appointmentsBooked: number;
  escalationsRequired: number;
  conversionRate: number;
}

// Add to existing types
export interface Client {
  id: string;
  name: string;
  api_key: string; // Only shown once at creation
  is_active: boolean;
  settings: ClientSettings;
  created_at: string;
  updated_at: string;
}

export interface ClientSettings {
  companyName: string;
  bookingLink: string;
  businessHours: {
    start: string;
    end: string;
    days: string[];
  };
  escalationEmail: string;
  timezone: string;
  webhookUrl?: string; // Optional webhook for events
}
