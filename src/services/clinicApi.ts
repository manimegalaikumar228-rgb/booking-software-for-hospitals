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
  SaveClinicalNotesPayload,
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

export type RuntimeConfigSource = 'override' | 'env' | 'window' | 'default';

function readBuildEnvConfig(): { mode?: 'demo' | 'live'; appsScriptUrl?: string } {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env || {};
  const rawUrl = String(
    env.VITE_APPS_SCRIPT_URL || env.VITE_APP_SCRIPT_URL || env.VITE_APPS_URL || ''
  ).trim();
  const rawMode = String(env.VITE_APP_MODE || '').trim().toLowerCase();
  const mode: 'demo' | 'live' | undefined =
    rawMode === 'live' ? 'live' : rawMode === 'demo' ? 'demo' : undefined;
  return {
    mode,
    appsScriptUrl: rawUrl || undefined,
  };
}

interface StoredRuntimeOverride extends Partial<AppRuntimeConfig> {
  envSnapshot?: string;
}

function readStoredOverride(): StoredRuntimeOverride | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.runtimeConfig);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredRuntimeOverride;
    if (!parsed || typeof parsed !== 'object') return null;

    // If Cloudflare/hosting has a live VITE_APPS_SCRIPT_URL and it differs from
    // the snapshot when this browser override was saved, clear the stale override
    // so bookings never silently route to an older Apps Script deployment.
    const buildEnv = readBuildEnvConfig();
    if (buildEnv.appsScriptUrl && parsed.envSnapshot !== buildEnv.appsScriptUrl) {
      localStorage.removeItem(STORAGE_KEYS.runtimeConfig);
      return null;
    }

    return parsed;
  } catch {
    // Ignore storage parse error
  }
  return null;
}

export function getConfigSource(): RuntimeConfigSource {
  if (readStoredOverride()) return 'override';
  const buildEnv = readBuildEnvConfig();
  if (buildEnv.appsScriptUrl || buildEnv.mode) return 'env';
  const winCfg = (typeof window !== 'undefined' && window.APP_CONFIG) || {};
  if (winCfg.appsScriptUrl || winCfg.mode === 'live') return 'window';
  return 'default';
}

export function getRuntimeConfig(): AppRuntimeConfig {
  const stored = readStoredOverride();
  const buildEnv = readBuildEnvConfig();
  const winCfg = (typeof window !== 'undefined' && window.APP_CONFIG) || {};

  const appsScriptUrl = String(
    stored?.appsScriptUrl ?? buildEnv.appsScriptUrl ?? winCfg.appsScriptUrl ?? ''
  ).trim();

  const requestedMode =
    stored?.mode ??
    buildEnv.mode ??
    (buildEnv.appsScriptUrl ? 'live' : undefined) ??
    winCfg.mode ??
    'demo';

  const mode: 'demo' | 'live' =
    requestedMode === 'live' && appsScriptUrl.length > 0 ? 'live' : 'demo';

  return {
    mode,
    appsScriptUrl,
    clinicPhone: stored?.clinicPhone ?? winCfg.clinicPhone ?? CLINIC_INFO.phoneDisplay,
  };
}

export function saveRuntimeConfig(config: Partial<AppRuntimeConfig>): AppRuntimeConfig {
  const current = getRuntimeConfig();
  const buildEnv = readBuildEnvConfig();
  const next: AppRuntimeConfig = {
    mode: config.mode ?? current.mode,
    appsScriptUrl: (config.appsScriptUrl ?? current.appsScriptUrl).trim(),
    clinicPhone: config.clinicPhone ?? current.clinicPhone,
  };

  if (next.mode === 'live' && !next.appsScriptUrl) {
    next.mode = 'demo';
  }

  try {
    const toStore: StoredRuntimeOverride = {
      ...next,
      envSnapshot: buildEnv.appsScriptUrl || '',
    };
    localStorage.setItem(STORAGE_KEYS.runtimeConfig, JSON.stringify(toStore));
  } catch {
    // Ignore storage error
  }
  if (typeof window !== 'undefined') {
    window.APP_CONFIG = { ...window.APP_CONFIG, ...next };
  }
  return next;
}

export function clearRuntimeConfigOverride(): AppRuntimeConfig {
  try {
    localStorage.removeItem(STORAGE_KEYS.runtimeConfig);
  } catch {
    // Ignore storage error
  }
  return getRuntimeConfig();
}

export async function testAppsScriptConnection(
  rawUrl: string
): Promise<{ bookedCount: number; closureCount: number }> {
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('https://')) {
    throw new Error('URL must start with https:// and point to your Apps Script /exec endpoint.');
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL(trimmed);
  } catch {
    throw new Error('Please enter a valid Web App URL.');
  }

  targetUrl.searchParams.set('action', 'public_slots');

  let response: Response;
  try {
    response = await fetch(targetUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
    });
  } catch {
    throw new Error(
      'Could not reach this URL. Confirm the script is deployed as a Web App with "Who has access: Anyone".'
    );
  }

  if (!response.ok) {
    throw new Error(`Apps Script returned HTTP ${response.status}. Check your deployment URL.`);
  }

  let data: Record<string, unknown>;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      'Response was not JSON. Ensure you copied the /exec Web App URL and set "Who has access: Anyone".'
    );
  }

  if (!data || data.ok === false) {
    throw new Error(String(data?.error || 'Apps Script responded with an error.'));
  }

  const booked = Array.isArray(data.bookedSlots) ? data.bookedSlots.length : 0;
  const closures = Array.isArray(data.closures) ? data.closures.length : 0;
  return { bookedCount: booked, closureCount: closures };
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

function normalizeAppointment(raw: Record<string, unknown>): Appointment {
  const doctorRaw = String(raw.Doctor ?? raw.doctor ?? '').trim();
  const doctor: DoctorName =
    doctorRaw === 'Dr. Ramya C.V.' ? 'Dr. Ramya C.V.' : 'Dr. M. Prem Kumar';

  const statusRaw = String(raw.Status ?? raw.status ?? 'Scheduled').trim();
  const validStatuses: AppointmentStatus[] = [
    'Scheduled',
    'Confirmed',
    'Completed',
    'No-Show',
    'Cancelled',
  ];
  const status: AppointmentStatus = validStatuses.includes(statusRaw as AppointmentStatus)
    ? (statusRaw as AppointmentStatus)
    : 'Scheduled';

  const typeRaw = String(raw.ConsultationType ?? raw.consultationType ?? 'In-Person').trim();
  const consultationType =
    typeRaw === 'WhatsApp Video' || typeRaw === 'Phone Call' ? typeRaw : 'In-Person';

  const patientStatusRaw = String(raw.PatientStatus ?? raw.patientStatus ?? 'New').trim();
  const patientStatus = patientStatusRaw === 'Returning' ? 'Returning' : 'New';

  const phone = String(raw.Phone ?? raw.phone ?? '').trim();
  const patientName = String(raw.PatientName ?? raw.patientName ?? '').trim();
  const startISO = String(raw.StartISO ?? raw.startISO ?? '').trim();
  const rawWa = String(raw.WhatsAppLink ?? raw.whatsAppLink ?? '').trim();
  const whatsAppLink =
    rawWa ||
    (phone
      ? buildWhatsAppLink(phone, patientName || 'Patient', doctor, formatISTDateTime(startISO))
      : '#');

  return {
    ID: String(raw.ID ?? raw.id ?? '').trim(),
    CreatedAt: String(raw.CreatedAt ?? raw.createdAt ?? '').trim(),
    Doctor: doctor,
    StartISO: startISO,
    PatientName: patientName,
    Phone: phone,
    Area: String(raw.Area ?? raw.area ?? '').trim(),
    ConsultationType: consultationType,
    PatientStatus: patientStatus,
    Symptoms: String(raw.Symptoms ?? raw.symptoms ?? '').trim(),
    Consent: String(raw.Consent ?? raw.consent ?? 'Yes').trim() === 'No' ? 'No' : 'Yes',
    Status: status,
    CancelCode: String(raw.CancelCode ?? raw.cancelCode ?? '').trim(),
    CalendarEventId: String(raw.CalendarEventId ?? raw.calendarEventId ?? '').trim(),
    WhatsAppLink: whatsAppLink,
    Diagnosis: String(raw.Diagnosis ?? raw.diagnosis ?? '').trim(),
    SessionNotes: String(raw.SessionNotes ?? raw.sessionNotes ?? '').trim(),
    Prescription: String(raw.Prescription ?? raw.prescription ?? '').trim(),
    FollowUpAdvice: String(raw.FollowUpAdvice ?? raw.followUpAdvice ?? '').trim(),
    NotesUpdatedAt: String(raw.NotesUpdatedAt ?? raw.notesUpdatedAt ?? '').trim(),
  };
}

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

  let response: Response;
  try {
    response = await fetch(url.toString(), {
      method: 'GET',
      redirect: 'follow',
    });
  } catch {
    throw new Error(
      'Unable to load live clinic calendar. If you manage this site, ensure the Google Apps Script Web App is deployed with "Who has access: Anyone" (otherwise Google redirects to a sign-in page). Patients may call +91 63851 23587.'
    );
  }

  if (!response.ok) {
    throw new Error(`Clinic backend returned status ${response.status}.`);
  }

  let data: Record<string, unknown>;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      'Clinic backend returned an HTML page instead of booking data. Set Google Apps Script Web App "Who has access" to "Anyone" and redeploy.'
    );
  }

  if (!data || data.ok === false) {
    throw new Error(String(data?.error || 'Request to clinic backend failed.'));
  }
  return data as T;
}

async function livePost<T>(payload: Record<string, unknown>): Promise<T> {
  const cfg = getRuntimeConfig();
  let response: Response;
  try {
    response = await fetch(cfg.appsScriptUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      'Unable to reach the live clinic booking server. Ensure the Google Apps Script Web App has "Who has access: Anyone", or call +91 63851 23587 to book.'
    );
  }

  if (!response.ok) {
    throw new Error(`Clinic backend returned status ${response.status}.`);
  }

  let data: Record<string, unknown>;
  try {
    data = await response.json();
  } catch {
    throw new Error(
      'Clinic backend returned HTML instead of JSON. Set Google Apps Script Web App "Who has access" to "Anyone" and redeploy.'
    );
  }

  if (!data || data.ok === false) {
    throw new Error(String(data?.error || 'Action failed on clinic backend.'));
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
      bookedSlots: (res.bookedSlots || [])
        .map((s) => ({
          doctor: String(s?.doctor ?? '') as DoctorName,
          startISO: String(s?.startISO ?? ''),
        }))
        .filter((s) => Boolean(s.doctor && s.startISO)),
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
    Diagnosis: '',
    SessionNotes: '',
    Prescription: '',
    FollowUpAdvice: '',
    NotesUpdatedAt: '',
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
      appointments: Array<Record<string, unknown>>;
      closures: Array<Record<string, unknown>>;
    }>({ action: 'admin_data', pin });

    return {
      appointments: (res.appointments || [])
        .map(normalizeAppointment)
        .filter((a) => Boolean(a.ID || a.PatientName || a.StartISO)),
      closures: (res.closures || []).map(normalizeClosure).filter((c) => Boolean(c.id || c.closedFromISO)),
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

  const nextDiagnosis =
    payload.diagnosis !== undefined ? payload.diagnosis.trim() : current.Diagnosis || '';
  const nextSessionNotes =
    payload.sessionNotes !== undefined ? payload.sessionNotes.trim() : current.SessionNotes || '';
  const nextPrescription =
    payload.prescription !== undefined ? payload.prescription.trim() : current.Prescription || '';
  const nextFollowUpAdvice =
    payload.followUpAdvice !== undefined
      ? payload.followUpAdvice.trim()
      : current.FollowUpAdvice || '';

  const notesChanged =
    nextDiagnosis !== (current.Diagnosis || '') ||
    nextSessionNotes !== (current.SessionNotes || '') ||
    nextPrescription !== (current.Prescription || '') ||
    nextFollowUpAdvice !== (current.FollowUpAdvice || '');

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
    Diagnosis: nextDiagnosis,
    SessionNotes: nextSessionNotes,
    Prescription: nextPrescription,
    FollowUpAdvice: nextFollowUpAdvice,
    NotesUpdatedAt: notesChanged ? new Date().toISOString() : current.NotesUpdatedAt || '',
  };
  saveDemoAppointments(next);
}

export async function saveClinicalNotes(
  pin: string,
  payload: SaveClinicalNotesPayload
): Promise<{ notesUpdatedAt: string }> {
  const cfg = getRuntimeConfig();
  if (cfg.mode === 'live') {
    try {
      const res = await livePost<{ ok: true; id: string; notesUpdatedAt: string }>({
        action: 'save_notes',
        pin,
        ...payload,
      });
      return { notesUpdatedAt: res.notesUpdatedAt || new Date().toISOString() };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.toLowerCase().includes('unknown post action')) {
        throw new Error(
          'Your live Google Apps Script needs the v2.5 update to save clinical notes. Open "Live Sheet -> Get /exec URL (Code.gs)" to copy and deploy a new version of Code.gs v2.5.'
        );
      }
      throw err;
    }
  }

  assertDemoPin(pin);
  const appointments = loadDemoAppointments();
  const idx = appointments.findIndex((a) => a.ID === payload.id);
  if (idx === -1) throw new Error('Appointment not found.');

  const notesUpdatedAt = new Date().toISOString();
  const next = [...appointments];
  next[idx] = {
    ...appointments[idx],
    Diagnosis: payload.diagnosis.trim(),
    SessionNotes: payload.sessionNotes.trim(),
    Prescription: payload.prescription.trim(),
    FollowUpAdvice: payload.followUpAdvice.trim(),
    NotesUpdatedAt: notesUpdatedAt,
  };
  saveDemoAppointments(next);
  return { notesUpdatedAt };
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
