import {
  CLINIC_INFO,
  createSeedAppointments,
  createSeedClosures,
} from '../data/clinicData';
import type {
  AddClosurePayload,
  Appointment,
  AppointmentStatus,
  AppRuntimeConfig,
  BookingConfirmation,
  CancelLookupAppointment,
  Closure,
  CreateBookingPayload,
  DoctorName,
  EditBookingPayload,
  PublicAvailability,
} from '../types';
import {
  buildWhatsAppLink,
  formatISTDateTime,
  normalizeIndianPhone,
  SLOT_DURATION_MS,
} from '../utils/istTime';

const STORAGE_KEYS = {
  appointments: 'just_smile_demo_appointments_v1',
  closures: 'just_smile_demo_closures_v1',
  runtimeConfig: 'just_smile_runtime_config_v1',
};

export function getRuntimeConfig(): AppRuntimeConfig {
  const winCfg = (typeof window !== 'undefined' && window.APP_CONFIG) || {};
  let stored: Partial<AppRuntimeConfig> = {};
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.runtimeConfig);
    if (raw) stored = JSON.parse(raw);
  } catch {
    // Ignore storage parse error
  }

  const appsScriptUrl = (stored.appsScriptUrl ?? winCfg.appsScriptUrl ?? '').trim();
  const requestedMode = stored.mode ?? winCfg.mode ?? 'demo';
  const mode: 'demo' | 'live' =
    requestedMode === 'live' && appsScriptUrl.length > 0 ? 'live' : 'demo';

  return {
    mode,
    appsScriptUrl,
    clinicPhone: stored.clinicPhone ?? winCfg.clinicPhone ?? CLINIC_INFO.phoneDisplay,
  };
}

export function saveRuntimeConfig(config: Partial<AppRuntimeConfig>): AppRuntimeConfig {
  const current = getRuntimeConfig();
  const next: AppRuntimeConfig = {
    mode: config.mode ?? current.mode,
    appsScriptUrl: (config.appsScriptUrl ?? current.appsScriptUrl).trim(),
    clinicPhone: config.clinicPhone ?? current.clinicPhone,
  };

  if (next.mode === 'live' && !next.appsScriptUrl) {
    next.mode = 'demo';
  }

  try {
    localStorage.setItem(STORAGE_KEYS.runtimeConfig, JSON.stringify(next));
  } catch {
    // Ignore storage error
  }
  if (typeof window !== 'undefined') {
    window.APP_CONFIG = { ...window.APP_CONFIG, ...next };
  }
  return next;
}

/* ============================================================================
 * DEMO STORAGE HELPERS
 * ============================================================================ */

function loadDemoAppointments(): Appointment[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.appointments);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall through to seed
  }
  const seed = createSeedAppointments();
  saveDemoAppointments(seed);
  return seed;
}

function saveDemoAppointments(rows: Appointment[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.appointments, JSON.stringify(rows));
  } catch {
    // Ignore quota errors
  }
}

function loadDemoClosures(): Closure[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.closures);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fall through to seed
  }
  const seed = createSeedClosures();
  saveDemoClosures(seed);
  return seed;
}

function saveDemoClosures(rows: Closure[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.closures, JSON.stringify(rows));
  } catch {
    // Ignore quota errors
  }
}

export function resetDemoData(): void {
  saveDemoAppointments(createSeedAppointments());
  saveDemoClosures(createSeedClosures());
}

/* ============================================================================
 * APPS SCRIPT LIVE TRANSPORT
 * Uses Content-Type: text/plain;charset=utf-8 to prevent browser CORS preflight.
 * ============================================================================ */

function normalizeClosure(raw: Record<string, unknown>): Closure {
  const allDayVal = raw.allDay ?? raw.AllDay ?? false;
  return {
    id: String(raw.id ?? raw.ID ?? ''),
    doctor: String(raw.doctor ?? raw.Doctor ?? '') as DoctorName | '',
    closedFromISO: String(raw.closedFromISO ?? raw.ClosedFromISO ?? ''),
    closedToISO: String(raw.closedToISO ?? raw.ClosedToISO ?? ''),
    allDay:
      typeof allDayVal === 'boolean'
        ? allDayVal
        : String(allDayVal).toLowerCase() === 'true',
    reason: String(raw.reason ?? raw.Reason ?? ''),
  };
}

async function liveGet<T>(params: Record<string, string>): Promise<T> {
  const cfg = getRuntimeConfig();
  const url = new URL(cfg.appsScriptUrl);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));

  const response = await fetch(url.toString(), {
    method: 'GET',
    redirect: 'follow',
  });

  if (!response.ok) {
    throw new Error(`Clinic backend returned status ${response.status}.`);
  }

  const data = await response.json();
  if (!data || data.ok === false) {
    throw new Error(data?.error || 'Request to clinic backend failed.');
  }
  return data as T;
}

async function livePost<T>(payload: Record<string, unknown>): Promise<T> {
  const cfg = getRuntimeConfig();
  const response = await fetch(cfg.appsScriptUrl, {
    method: 'POST',
    redirect: 'follow',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Clinic backend returned status ${response.status}.`);
  }

  const data = await response.json();
  if (!data || data.ok === false) {
    throw new Error(data?.error || 'Action failed on clinic backend.');
  }
  return data as T;
}

/* ============================================================================
 * PUBLIC API METHODS
 * ============================================================================ */

export async function fetchPublicSlots(): Promise<PublicAvailability> {
  const cfg = getRuntimeConfig();
  if (cfg.mode === 'live') {
    const res = await liveGet<{
      ok: true;
      bookedSlots: Array<{ doctor: DoctorName; startISO: string }>;
      closures: Array<Record<string, unknown>>;
    }>({ action: 'public_slots' });

    return {
      bookedSlots: res.bookedSlots || [],
      closures: (res.closures || []).map(normalizeClosure),
    };
  }

  const appointments = loadDemoAppointments();
  const closures = loadDemoClosures();
  const bookedSlots = appointments
    .filter((a) => a.Status !== 'Cancelled' && a.Status !== 'No-Show')
    .map((a) => ({
      doctor: a.Doctor,
      startISO: a.StartISO,
    }));

  return { bookedSlots, closures };
}

export async function createBooking(
  payload: CreateBookingPayload
): Promise<BookingConfirmation> {
  const cfg = getRuntimeConfig();
  if (cfg.mode === 'live') {
    const res = await livePost<{ ok: true; booking: BookingConfirmation }>({
      action: 'create_booking',
      ...payload,
    });
    return res.booking;
  }

  // Demo mode validation mirroring Code.gs exactly
  const startTime = new Date(payload.startISO);
  if (isNaN(startTime.getTime())) {
    throw new Error('Invalid appointment time.');
  }
  const endTime = new Date(startTime.getTime() + SLOT_DURATION_MS);

  const phone = normalizeIndianPhone(payload.phone);
  if (phone.length < 10) {
    throw new Error('Please enter a valid 10-digit mobile number.');
  }
  if (!payload.patientName.trim() || !payload.area.trim()) {
    throw new Error('Name, phone, area, and slot time are required.');
  }
  if (!payload.consent) {
    throw new Error('Consent is required to book an appointment.');
  }

  const closures = loadDemoClosures();
  for (const c of closures) {
    if (c.doctor && c.doctor !== payload.doctor) continue;
    const cStart = new Date(c.closedFromISO).getTime();
    const cEnd = new Date(c.closedToISO).getTime();
    if (startTime.getTime() < cEnd && endTime.getTime() > cStart) {
      throw new Error('This slot is no longer available due to a clinic closure.');
    }
  }

  const appointments = loadDemoAppointments();
  for (const row of appointments) {
    if (row.Doctor !== payload.doctor) continue;
    if (row.Status === 'Cancelled' || row.Status === 'No-Show') continue;
    const exStart = new Date(row.StartISO).getTime();
    const exEnd = exStart + SLOT_DURATION_MS;
    if (startTime.getTime() < exEnd && endTime.getTime() > exStart) {
      throw new Error('That slot was just booked. Please pick another time.');
    }
  }

  const maxNum = appointments.reduce((acc, row) => {
    const n = Number(String(row.ID).replace(/\D/g, ''));
    return Number.isFinite(n) && n > acc ? n : acc;
  }, 1000);
  const bookingId = `APT-${maxNum + 1}`;
  const cancelCode = Array.from(crypto.getRandomValues(new Uint8Array(6)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

  const istFormatted = formatISTDateTime(payload.startISO);
  const waLink = buildWhatsAppLink(
    phone,
    payload.patientName.trim(),
    payload.doctor,
    istFormatted
  );

  const newRow: Appointment = {
    ID: bookingId,
    CreatedAt: new Date().toISOString(),
    Doctor: payload.doctor,
    StartISO: payload.startISO,
    PatientName: payload.patientName.trim(),
    Phone: phone,
    Area: payload.area.trim(),
    ConsultationType: payload.consultationType,
    PatientStatus: payload.patientStatus,
    Symptoms: payload.symptoms.trim(),
    Consent: 'Yes',
    Status: 'Scheduled',
    CancelCode: cancelCode,
    CalendarEventId: `demo-cal-${bookingId.toLowerCase()}`,
    WhatsAppLink: waLink,
  };

  saveDemoAppointments([...appointments, newRow]);

  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : '';

  return {
    id: bookingId,
    doctor: payload.doctor,
    startISO: payload.startISO,
    istFormatted,
    consultationType: payload.consultationType,
    cancelCode,
    cancelUrl: `${baseUrl}#cancel/${cancelCode}`,
  };
}

export async function lookupCancelCode(code: string): Promise<CancelLookupAppointment> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) {
    throw new Error('Missing cancellation code.');
  }

  const cfg = getRuntimeConfig();
  if (cfg.mode === 'live') {
    const res = await liveGet<{ ok: true; appointment: CancelLookupAppointment }>({
      action: 'cancel_lookup',
      code: cleanCode,
    });
    return res.appointment;
  }

  const appointments = loadDemoAppointments();
  const match = appointments.find(
    (a) => String(a.CancelCode).toUpperCase() === cleanCode
  );
  if (!match) {
    throw new Error('Invalid or expired cancellation link.');
  }

  const startMs = new Date(match.StartISO).getTime();
  const isUpcoming = startMs > Date.now();
  const canCancel =
    isUpcoming && (match.Status === 'Scheduled' || match.Status === 'Confirmed');

  return {
    id: match.ID,
    doctor: match.Doctor,
    istFormatted: formatISTDateTime(match.StartISO),
    consultationType: match.ConsultationType,
    status: match.Status,
    canCancel,
  };
}

export async function patientCancelBooking(code: string): Promise<{ id: string; status: 'Cancelled' }> {
  const cleanCode = code.trim().toUpperCase();
  const cfg = getRuntimeConfig();
  if (cfg.mode === 'live') {
    const res = await livePost<{ ok: true; id: string; status: 'Cancelled' }>({
      action: 'patient_cancel',
      code: cleanCode,
    });
    return { id: res.id, status: res.status };
  }

  const appointments = loadDemoAppointments();
  const idx = appointments.findIndex(
    (a) => String(a.CancelCode).toUpperCase() === cleanCode
  );
  if (idx === -1) throw new Error('Invalid cancellation link.');

  const row = appointments[idx];
  if (new Date(row.StartISO).getTime() <= Date.now()) {
    throw new Error('Past appointments cannot be cancelled online.');
  }
  if (row.Status !== 'Scheduled' && row.Status !== 'Confirmed') {
    throw new Error(`This appointment is already ${row.Status.toLowerCase()}.`);
  }

  const updated = [...appointments];
  updated[idx] = { ...row, Status: 'Cancelled' };
  saveDemoAppointments(updated);

  return { id: row.ID, status: 'Cancelled' };
}

/* ============================================================================
 * STAFF PORTAL API METHODS (PIN PROTECTED)
 * ============================================================================ */

function assertDemoPin(pin: string): void {
  if (String(pin || '').trim() !== CLINIC_INFO.demoPin) {
    throw new Error('Unauthorized: invalid Staff Portal PIN.');
  }
}

export async function fetchAdminData(
  pin: string
): Promise<{ appointments: Appointment[]; closures: Closure[] }> {
  const cfg = getRuntimeConfig();
  if (cfg.mode === 'live') {
    const res = await liveGet<{
      ok: true;
      appointments: Appointment[];
      closures: Array<Record<string, unknown>>;
    }>({ action: 'admin_data', pin });

    return {
      appointments: res.appointments || [],
      closures: (res.closures || []).map(normalizeClosure),
    };
  }

  assertDemoPin(pin);
  return {
    appointments: loadDemoAppointments(),
    closures: loadDemoClosures(),
  };
}

export async function updateBookingStatus(
  pin: string,
  id: string,
  status: AppointmentStatus
): Promise<void> {
  const cfg = getRuntimeConfig();
  if (cfg.mode === 'live') {
    await livePost({ action: 'update_status', pin, id, status });
    return;
  }

  assertDemoPin(pin);
  const appointments = loadDemoAppointments();
  const idx = appointments.findIndex((a) => a.ID === id);
  if (idx === -1) throw new Error('Appointment not found.');

  const next = [...appointments];
  next[idx] = { ...next[idx], Status: status };
  saveDemoAppointments(next);
}

export async function editBooking(pin: string, payload: EditBookingPayload): Promise<void> {
  const cfg = getRuntimeConfig();
  if (cfg.mode === 'live') {
    await livePost({ action: 'edit_booking', pin, ...payload });
    return;
  }

  assertDemoPin(pin);
  const appointments = loadDemoAppointments();
  const idx = appointments.findIndex((a) => a.ID === payload.id);
  if (idx === -1) throw new Error('Appointment not found.');

  const current = appointments[idx];
  const updatedPhone = payload.phone ? normalizeIndianPhone(payload.phone) : current.Phone;
  const updatedName = payload.patientName ?? current.PatientName;
  const updatedDoctor = payload.doctor ?? current.Doctor;
  const updatedStart = payload.startISO ?? current.StartISO;
  const updatedWa = buildWhatsAppLink(
    updatedPhone,
    updatedName,
    updatedDoctor,
    formatISTDateTime(updatedStart)
  );

  const next = [...appointments];
  next[idx] = {
    ...current,
    Doctor: updatedDoctor,
    StartISO: updatedStart,
    PatientName: updatedName,
    Phone: updatedPhone,
    Area: payload.area !== undefined ? payload.area : current.Area,
    ConsultationType: payload.consultationType ?? current.ConsultationType,
    PatientStatus: payload.patientStatus ?? current.PatientStatus,
    Symptoms: payload.symptoms !== undefined ? payload.symptoms : current.Symptoms,
    Status: payload.status ?? current.Status,
    WhatsAppLink: updatedWa,
  };
  saveDemoAppointments(next);
}

export async function deleteBooking(pin: string, id: string): Promise<void> {
  const cfg = getRuntimeConfig();
  if (cfg.mode === 'live') {
    await livePost({ action: 'delete_booking', pin, id });
    return;
  }

  assertDemoPin(pin);
  const appointments = loadDemoAppointments();
  const filtered = appointments.filter((a) => a.ID !== id);
  saveDemoAppointments(filtered);
}

export async function addClosure(pin: string, payload: AddClosurePayload): Promise<string> {
  const cfg = getRuntimeConfig();
  if (cfg.mode === 'live') {
    const res = await livePost<{ ok: true; id: string }>({
      action: 'add_closure',
      pin,
      ...payload,
    });
    return res.id;
  }

  assertDemoPin(pin);
  const closures = loadDemoClosures();
  const id = `CLS-${Date.now().toString().slice(-6)}`;
  const newClosure: Closure = {
    id,
    doctor: payload.doctor,
    closedFromISO: payload.closedFromISO,
    closedToISO: payload.closedToISO,
    allDay: payload.allDay,
    reason: payload.reason.trim(),
  };
  saveDemoClosures([...closures, newClosure]);
  return id;
}

export async function removeClosure(pin: string, id: string): Promise<void> {
  const cfg = getRuntimeConfig();
  if (cfg.mode === 'live') {
    await livePost({ action: 'remove_closure', pin, id });
    return;
  }

  assertDemoPin(pin);
  const closures = loadDemoClosures();
  saveDemoClosures(closures.filter((c) => c.id !== id));
}
