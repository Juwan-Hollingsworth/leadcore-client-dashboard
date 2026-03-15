import type { BusySlot, CalendarAvailability } from "./types.ts";

const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 1000;

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchGoogleCalendarBusySlots(
  calendarId: string,
  apiKey: string,
  retryCount = 0
): Promise<BusySlot[]> {
  try {
    const now = new Date();
    const endDate = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const response = await fetch(
      `https://www.googleapis.com/calendar/v3/freeBusy?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          timeMin: now.toISOString(),
          timeMax: endDate.toISOString(),
          items: [{ id: calendarId }],
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Google Calendar API error: ${response.status}`);
    }

    const data = await response.json();
    return data.calendars?.[calendarId]?.busy || [];
  } catch (error) {
    if (retryCount < MAX_RETRIES) {
      await sleep(RETRY_DELAY_MS * (retryCount + 1));
      return fetchGoogleCalendarBusySlots(calendarId, apiKey, retryCount + 1);
    }
    console.error("Failed to fetch Google Calendar:", error);
    return [];
  }
}

export async function fetchGHLAvailability(
  locationId: string,
  apiKey: string,
  retryCount = 0
): Promise<BusySlot[]> {
  try {
    const response = await fetch(
      `https://services.leadconnectorhq.com/calendars/?locationId=${locationId}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          Version: "2021-04-15",
        },
      }
    );

    if (!response.ok) {
      throw new Error(`GHL API error: ${response.status}`);
    }

    const data = await response.json();
    return data.busy || [];
  } catch (error) {
    if (retryCount < MAX_RETRIES) {
      await sleep(RETRY_DELAY_MS * (retryCount + 1));
      return fetchGHLAvailability(locationId, apiKey, retryCount + 1);
    }
    console.error("Failed to fetch GHL availability:", error);
    return [];
  }
}

export function generateAvailableSlots(busySlots: BusySlot[]): string[] {
  const availableSlots: string[] = [];
  const now = new Date();
  const businessStartHour = 8;
  const businessEndHour = 17;
  const slotDurationMinutes = 60;

  for (let dayOffset = 0; dayOffset < 7 && availableSlots.length < 5; dayOffset++) {
    const currentDay = new Date(now);
    currentDay.setDate(currentDay.getDate() + dayOffset);

    if (currentDay.getDay() === 0 || currentDay.getDay() === 6) {
      continue;
    }

    for (
      let hour = businessStartHour;
      hour < businessEndHour && availableSlots.length < 5;
      hour++
    ) {
      const slotStart = new Date(currentDay);
      slotStart.setHours(hour, 0, 0, 0);

      const slotEnd = new Date(slotStart);
      slotEnd.setMinutes(slotEnd.getMinutes() + slotDurationMinutes);

      if (slotStart <= now) {
        continue;
      }

      const isConflicting = busySlots.some((busy) => {
        const busyStart = new Date(busy.start);
        const busyEnd = new Date(busy.end);
        return slotStart < busyEnd && slotEnd > busyStart;
      });

      if (!isConflicting) {
        const dayName = slotStart.toLocaleDateString("en-US", {
          weekday: "short",
        });
        const timeStr = slotStart.toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        });
        availableSlots.push(`${dayName} ${timeStr}`);
      }
    }
  }

  return availableSlots;
}

export async function getCalendarAvailability(
  calendarType: "google" | "ghl",
  calendarId: string,
  apiKey: string
): Promise<CalendarAvailability> {
  let busySlots: BusySlot[] = [];

  if (calendarType === "google") {
    busySlots = await fetchGoogleCalendarBusySlots(calendarId, apiKey);
  } else if (calendarType === "ghl") {
    busySlots = await fetchGHLAvailability(calendarId, apiKey);
  }

  const availableSlots = generateAvailableSlots(busySlots);

  return {
    busy_slots: busySlots,
    available_slots: availableSlots,
  };
}
