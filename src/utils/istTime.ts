import type { Appointment, BookedSlotRef, Closure, DoctorName } from '../types';

export const IST_TIMEZONE = 'Asia/Kolkata';
export const SLOT_DURATION_MINS = 35;
export const SLOT_DURATION_MS = SLOT_DURATION_MINS * 60 * 1000;

export interface ISTDayOption {
  dateStr: string; // YYYY-MM-DD in IST
  weekdayIndex: number; // 0 = Sun ... 6 = Sat
  weekdayShort: string; // Mon, Tue...
  weekdayLong: string;
  dayNum: string; // 01..31
  monthShort: string; // Jan..Dec
  isSunday: boolean;
  isToday: boolean;
}

/**
 * Returns YYYY-MM-DD in IST for any Date instance, independent of browser timezone.
 */
export function getISTDateString(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return `${year}-${month}-${day}`;
}

/**
 * Builds an explicit IST (+05:30) ISO timestamp string so bookings never shift across timezones.
 */
export function buildISTIso(dateStr: string, time24: string): string {
  const cleanTime = time24.length === 5 ? `${time24}:00` : time24;
  return `${dateStr}T${cleanTime}+05:30`;
}

/**
 * Adds N calendar days to a YYYY-MM-DD IST date string safely using noon IST anchor.
 */
export function addDaysToISTDate(dateStr: string, days: number): string {
  const anchor = new Date(`${dateStr}T12:00:00+05:30`);
  anchor.setTime(anchor.getTime() + days * 24 * 60 * 60 * 1000);
  return getISTDateString(anchor);
}

/**
 * Returns the weekday index (0 = Sunday ... 6 = Saturday) for an IST date string.
 */
export function getISTWeekdayIndex(dateStr: string): number {
  const anchor = new Date(`${dateStr}T12:00:00+05:30`);
  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    weekday: 'short',
  }).format(anchor);

  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[weekday] ?? 0;
}

/**
 * Generates the next 14 IST calendar days starting from today (IST).
 */
export function getNext14ISTDays(now: Date = new Date()): ISTDayOption[] {
  const todayStr = getISTDateString(now);
  const days: ISTDayOption[] = [];

  for (let i = 0; i < 14; i++) {
    const dateStr = addDaysToISTDate(todayStr, i);
    const anchor = new Date(`${dateStr}T12:00:00+05:30`);
    const weekdayIndex = getISTWeekdayIndex(dateStr);

    const weekdayShort = new Intl.DateTimeFormat('en-US', {
      timeZone: IST_TIMEZONE,
      weekday: 'short',
    }).format(anchor);

    const weekdayLong = new Intl.DateTimeFormat('en-US', {
      timeZone: IST_TIMEZONE,
      weekday: 'long',
    }).format(anchor);

    const monthShort = new Intl.DateTimeFormat('en-US', {
      timeZone: IST_TIMEZONE,
      month: 'short',
    }).format(anchor);

    const dayNum = dateStr.slice(8, 10);

    days.push({
      dateStr,
      weekdayIndex,
      weekdayShort,
      weekdayLong,
      dayNum,
      monthShort,
      isSunday: weekdayIndex === 0,
      isToday: i === 0,
    });
  }

  return days;
}

/**
 * Exact doctor slot starts (24-hour HH:mm) in IST.
 * 35-minute duration, spaced every 40 minutes.
 */
export function getDoctorSlotTimes24(doctor: DoctorName, weekdayIndex: number): string[] {
  if (weekdayIndex === 0) return []; // Sunday closed for both doctors

  if (doctor === 'Dr. M. Prem Kumar') {
    // Mon-Sat: 10:00 AM–12:30 PM & 6:30 PM–9:00 PM
    return ['10:00', '10:40', '11:20', '18:30', '19:10', '19:50'];
  }

  // Dr. Ramya C.V.: Mon-Wed & Fri-Sat 12:00 PM–1:00 PM & 6:00 PM–8:00 PM; Thursday 6:00 PM–8:00 PM
  if (weekdayIndex === 4) {
    return ['18:00', '18:40', '19:20'];
  }
  return ['12:00', '18:00', '18:40', '19:20'];
}

export function format24To12(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const paddedHour = hour12 < 10 ? `0${hour12}` : String(hour12);
  return `${paddedHour}:${mStr} ${period}`;
}

export function formatISTDateTime(iso: string): string {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return iso;

  const weekday = new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    weekday: 'short',
  }).format(date);

  const day = new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
  }).format(date);

  const month = new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    month: 'short',
  }).format(date);

  const year = new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
  }).format(date);

  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);

  return `${weekday}, ${day} ${month} ${year}, ${time}`;
}

export function formatISTDateOnly(iso: string): string {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return iso;

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatISTTimeOnly(iso: string): string {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return iso;

  return new Intl.DateTimeFormat('en-US', {
    timeZone: IST_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

/**
 * Checks whether a specific doctor's slot overlaps a closure or existing booking.
 */
export function isSlotBlocked(
  doctor: DoctorName,
  startISO: string,
  bookedSlots: BookedSlotRef[],
  closures: Closure[],
  nowMs: number = Date.now()
): { blocked: boolean; reason?: 'past' | 'closed' | 'booked'; closureReason?: string } {
  const startMs = new Date(startISO).getTime();
  if (isNaN(startMs)) return { blocked: true, reason: 'past' };
  const endMs = startMs + SLOT_DURATION_MS;

  // Hide slots that have already started (or start within next 5 mins)
  if (startMs <= nowMs + 5 * 60 * 1000) {
    return { blocked: true, reason: 'past' };
  }

  for (const c of closures) {
    if (c.doctor && c.doctor !== doctor) continue;
    const cStart = new Date(c.closedFromISO).getTime();
    const cEnd = new Date(c.closedToISO).getTime();
    if (!isNaN(cStart) && !isNaN(cEnd) && startMs < cEnd && endMs > cStart) {
      return { blocked: true, reason: 'closed', closureReason: c.reason };
    }
  }

  for (const b of bookedSlots) {
    if (b.doctor !== doctor) continue;
    const bStart = new Date(b.startISO).getTime();
    if (isNaN(bStart)) continue;
    const bEnd = bStart + SLOT_DURATION_MS;
    if (startMs < bEnd && endMs > bStart) {
      return { blocked: true, reason: 'booked' };
    }
  }

  return { blocked: false };
}

export interface AvailableSlot {
  time24: string;
  label: string;
  period: 'Morning' | 'Afternoon' | 'Evening';
  startISO: string;
}

/**
 * Computes open, bookable slots for a given doctor and IST date.
 * Automatically excludes Sundays, past slots, booked slots for that doctor, and closures.
 */
export function getAvailableSlotsForDate(
  doctor: DoctorName,
  dateStr: string,
  bookedSlots: BookedSlotRef[],
  closures: Closure[],
  nowMs: number = Date.now()
): { slots: AvailableSlot[]; closedReason: string | null } {
  const weekdayIndex = getISTWeekdayIndex(dateStr);
  if (weekdayIndex === 0) {
    return { slots: [], closedReason: 'Clinic is closed on Sundays.' };
  }

  const allTimes = getDoctorSlotTimes24(doctor, weekdayIndex);
  const available: AvailableSlot[] = [];
  let closureCount = 0;
  let lastClosureReason = '';

  for (const time24 of allTimes) {
    const startISO = buildISTIso(dateStr, time24);
    const check = isSlotBlocked(doctor, startISO, bookedSlots, closures, nowMs);
    if (!check.blocked) {
      const hour = Number(time24.split(':')[0]);
      const period: 'Morning' | 'Afternoon' | 'Evening' =
        hour < 12 ? 'Morning' : hour < 16 ? 'Afternoon' : 'Evening';
      available.push({
        time24,
        label: format24To12(time24),
        period,
        startISO,
      });
    } else if (check.reason === 'closed') {
      closureCount++;
      if (check.closureReason) lastClosureReason = check.closureReason;
    }
  }

  if (available.length === 0 && closureCount === allTimes.length && allTimes.length > 0) {
    return {
      slots: [],
      closedReason: lastClosureReason
        ? `Closed: ${lastClosureReason}`
        : 'Doctor is unavailable on this date.',
    };
  }

  return { slots: available, closedReason: null };
}

/**
 * Checks whether an entire day is covered by an all-day closure for the selected doctor.
 */
export function getDayClosureNote(
  doctor: DoctorName,
  dateStr: string,
  closures: Closure[]
): string | null {
  const dayStart = new Date(`${dateStr}T00:00:00+05:30`).getTime();
  const dayEnd = new Date(`${dateStr}T23:59:59+05:30`).getTime();

  for (const c of closures) {
    if (c.doctor && c.doctor !== doctor) continue;
    const cStart = new Date(c.closedFromISO).getTime();
    const cEnd = new Date(c.closedToISO).getTime();
    if (!isNaN(cStart) && !isNaN(cEnd) && cStart <= dayStart && cEnd >= dayEnd) {
      return c.reason || 'Clinic closure';
    }
  }
  return null;
}

/**
 * Counts existing active appointments overlapping a proposed closure interval.
 */
export function getClashingAppointments(
  doctor: DoctorName | '',
  closedFromISO: string,
  closedToISO: string,
  appointments: Appointment[]
): Appointment[] {
  const cStart = new Date(closedFromISO).getTime();
  const cEnd = new Date(closedToISO).getTime();
  if (isNaN(cStart) || isNaN(cEnd) || cEnd <= cStart) return [];

  return appointments.filter((appt) => {
    if (appt.Status !== 'Scheduled' && appt.Status !== 'Confirmed') return false;
    if (doctor && appt.Doctor !== doctor) return false;
    const aStart = new Date(appt.StartISO).getTime();
    if (isNaN(aStart)) return false;
    const aEnd = aStart + SLOT_DURATION_MS;
    return aStart < cEnd && aEnd > cStart;
  });
}

export function normalizeIndianPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  return digits;
}

export function formatPhoneDisplay(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return phone;
}

export function buildWhatsAppLink(
  phoneWithCountry: string,
  patientName: string,
  doctor: string,
  istFormatted: string
): string {
  const cleanPhone = normalizeIndianPhone(phoneWithCountry);
  const msg = `Hello ${patientName}, this is Just Smile Dental & ENT Specialities regarding your appointment with ${doctor} on ${istFormatted} IST.`;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
}
