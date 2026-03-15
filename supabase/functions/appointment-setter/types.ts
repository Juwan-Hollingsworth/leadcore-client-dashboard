export interface WebhookPayload {
  lead_phone: string;
  lead_name: string;
  last_message: string;
  service_type: string;
  company_name?: string;
}

export type LeadStatus = "Qualifying" | "Booked" | "Escalated";

export interface AppointmentData {
  date?: string;
  time?: string;
  service_type?: string;
  booking_link?: string;
}

export interface ApiResponse {
  lead_id: string;
  is_new_lead: boolean;
  message_to_send: string;
  status: LeadStatus;
  appointment_data: AppointmentData | null;
}

export interface BusySlot {
  start: string;
  end: string;
}

export interface CalendarAvailability {
  busy_slots: BusySlot[];
  available_slots: string[];
}

export interface OpenAIMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface OpenAIResponse {
  choices: Array<{
    message: {
      content: string;
    };
  }>;
}