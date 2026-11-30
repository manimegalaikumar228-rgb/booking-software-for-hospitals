export const CODE_GS_VERSION = 'v2.5';

export interface CodeGsConfigOptions {
  siteUrl: string;
  adminPin: string;
  drPremEmail: string;
  drPremCalendarId: string;
  drRamyaEmail: string;
  drRamyaCalendarId: string;
}

function escapeSingleQuotedJs(val: string): string {
  return String(val || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, '');
}

/**
 * Produces the complete, production-ready Google Apps Script (Code.gs) backend
 * pre-populated with the clinic's domain URL, Staff PIN, and doctor emails/calendars.
 */
export function generateConfiguredCodeGs(opts: CodeGsConfigOptions): string {
  const siteUrl = escapeSingleQuotedJs(
    opts.siteUrl.trim().replace(/\/+$/, '') ||
      'https://booking-software-for-hospitals.manimegalaikumar228.workers.dev'
  );
  const adminPin = escapeSingleQuotedJs(opts.adminPin.trim() || '1234');
  const drPremEmail = escapeSingleQuotedJs(
    opts.drPremEmail.trim() || 'manimegalaik822@gmail.com'
  );
  const drPremCalendarId = escapeSingleQuotedJs(
    opts.drPremCalendarId.trim() ||
      'e143c58fe2a1005f87402c0abca061839eb91e3ccd2a8e06f816ca4911a08cc9@group.calendar.google.com'
  );
  const drRamyaEmail = escapeSingleQuotedJs(
    opts.drRamyaEmail.trim() || 'manimegalaik822@gmail.com'
  );
  const drRamyaCalendarId = escapeSingleQuotedJs(
    opts.drRamyaCalendarId.trim() ||
      'f433bf7f02a7894fcc28fa67958d3f9c63a33c9df1ced95cdb608d3cb98dcf5f@group.calendar.google.com'
  );

  return `/**
 * Just Smile Dental & ENT Specialities - Google Apps Script Backend (${CODE_GS_VERSION})
 * Clinic Google Account (runs this script): manitest228@gmail.com
 * Doctor Calendar & Notification Email: ${drPremEmail}
 * Functions to run in Apps Script: setupSheets, testCalendarSync
 * Sheets required: "Appointments", "Closures" (auto-created by setupSheets())
 */

const CONFIG = {
  TIMEZONE: 'Asia/Kolkata',
  CLINIC_NAME: 'Just Smile Dental & ENT Specialities',
  CLINIC_PHONE: '+91 63851 23587',
  SITE_URL: '${siteUrl}',
  ADMIN_PIN: '${adminPin}',
  SLOT_DURATION_MINS: 35,
  DOCTORS: {
    'Dr. M. Prem Kumar': {
      email: '${drPremEmail}',
      calendarId: '${drPremCalendarId}',
    },
    'Dr. Ramya C.V.': {
      email: '${drRamyaEmail}',
      calendarId: '${drRamyaCalendarId}',
    },
  },
};

const SHEET_APPOINTMENTS = 'Appointments';
const SHEET_CLOSURES = 'Closures';

const APPOINTMENT_HEADERS = [
  'ID',
  'CreatedAt',
  'Doctor',
  'StartISO',
  'PatientName',
  'Phone',
  'Area',
  'ConsultationType',
  'PatientStatus',
  'Symptoms',
  'Consent',
  'Status',
  'CancelCode',
  'CalendarEventId',
  'WhatsAppLink',
  'Diagnosis',
  'SessionNotes',
  'Prescription',
  'FollowUpAdvice',
  'NotesUpdatedAt',
];

const CLOSURE_HEADERS = [
  'ID',
  'Doctor',
  'ClosedFromISO',
  'ClosedToISO',
  'AllDay',
  'Reason',
];

/**
 * Run once manually from the Apps Script editor to initialize tabs, headers,
 * and approve Google Sheets + Google Calendar + Gmail permissions.
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, SHEET_APPOINTMENTS, APPOINTMENT_HEADERS);
  ensureSheet_(ss, SHEET_CLOSURES, CLOSURE_HEADERS);
  const defaultCal = CalendarApp.getDefaultCalendar();
  Logger.log('Sheets ready. Default clinic calendar: ' + (defaultCal ? defaultCal.getName() : 'none'));
}

/**
 * Diagnostic: run manually in Apps Script to verify read AND write access on both doctors' calendars.
 * Creates and immediately deletes a 1-minute temporary test event on each resolved calendar.
 */
function testCalendarSync() {
  Object.keys(CONFIG.DOCTORS).forEach(function (docName) {
    const res = resolveDoctorCalendar_(docName);
    const docCfg = CONFIG.DOCTORS[docName];
    let writeStatus = 'SKIPPED';
    if (res.cal) {
      try {
        const testStart = new Date(Date.now() + 24 * 60 * 60 * 1000);
        const testEnd = new Date(testStart.getTime() + 60 * 1000);
        const ev = res.cal.createEvent('[Test Sync - Safe to Delete]', testStart, testEnd);
        ev.deleteEvent();
        writeStatus = 'WRITE_OK';
      } catch (writeErr) {
        writeStatus = 'WRITE_DENIED (' + writeErr + ') - will use clinic default calendar + invite fallback';
      }
    }
    Logger.log(
      docName +
        ' -> calendarId="' +
        docCfg.calendarId +
        '" | resolved="' +
        (res.cal ? res.cal.getName() : 'NONE') +
        '" | fallbackToDefault=' +
        res.isFallback +
        ' | ' +
        writeStatus +
        ' | email=' +
        (isRealEmail_(docCfg.email) ? docCfg.email : 'none')
    );
  });
}

function ensureSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
    return sheet;
  }
  // Auto-append any newly added columns (e.g. clinical notes columns in v2.5)
  // without altering existing rows or column order.
  const currentLastCol = Math.max(sheet.getLastColumn(), 1);
  const existingHeaders = sheet
    .getRange(1, 1, 1, currentLastCol)
    .getValues()[0]
    .map(function (h) {
      return String(h || '').trim();
    });
  for (let i = 0; i < headers.length; i++) {
    if (existingHeaders.indexOf(headers[i]) === -1) {
      const nextCol = existingHeaders.length + 1;
      sheet.getRange(1, nextCol).setValue(headers[i]).setFontWeight('bold');
      existingHeaders.push(headers[i]);
    }
  }
  return sheet;
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || '';

    if (action === 'public_slots') {
      return jsonResponse_(getPublicAvailability_());
    }

    if (action === 'cancel_lookup') {
      return jsonResponse_(lookupCancelCode_(params.code || ''));
    }

    if (action === 'admin_data') {
      assertAdmin_(params.pin);
      return jsonResponse_(getAdminData_());
    }

    return jsonResponse_({ ok: false, error: 'Unknown GET action.' });
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const data = JSON.parse(raw);
    const action = data.action || '';

    switch (action) {
      case 'create_booking':
        return jsonResponse_(createBooking_(data));
      case 'patient_cancel':
        return jsonResponse_(patientCancelBooking_(data.code || ''));
      case 'update_status':
        assertAdmin_(data.pin);
        return jsonResponse_(updateBookingStatus_(data.id, data.status));
      case 'edit_booking':
        assertAdmin_(data.pin);
        return jsonResponse_(editBooking_(data));
      case 'save_notes':
        assertAdmin_(data.pin);
        return jsonResponse_(saveClinicalNotes_(data));
      case 'delete_booking':
        assertAdmin_(data.pin);
        return jsonResponse_(deleteBooking_(data.id));
      case 'add_closure':
        assertAdmin_(data.pin);
        return jsonResponse_(addClosure_(data));
      case 'remove_closure':
        assertAdmin_(data.pin);
        return jsonResponse_(removeClosure_(data.id));
      default:
        return jsonResponse_({ ok: false, error: 'Unknown POST action.' });
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: err.message || String(err) });
  }
}

function createBooking_(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    throw new Error('Clinic booking system is busy. Please try again in a few seconds.');
  }

  try {
    const doctor = String(payload.doctor || '').trim();
    const startISO = String(payload.startISO || '').trim();
    const patientName = String(payload.patientName || '').trim();
    const phone = normalizePhone_(payload.phone);
    const area = String(payload.area || '').trim();
    const consultationType = String(payload.consultationType || 'In-Person').trim();
    const patientStatus = String(payload.patientStatus || 'New').trim();
    const symptoms = String(payload.symptoms || '').trim();
    const consent = Boolean(payload.consent);

    if (!CONFIG.DOCTORS[doctor]) throw new Error('Invalid doctor selected.');
    if (!startISO || !patientName || !phone || !area) {
      throw new Error('Name, phone, area, and slot time are required.');
    }
    if (!consent) throw new Error('Consent is required to book an appointment.');

    const startTime = new Date(startISO);
    if (isNaN(startTime.getTime())) throw new Error('Invalid appointment time.');
    const endTime = new Date(startTime.getTime() + CONFIG.SLOT_DURATION_MINS * 60 * 1000);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const apptSheet = ensureSheet_(ss, SHEET_APPOINTMENTS, APPOINTMENT_HEADERS);
    const closureSheet = ensureSheet_(ss, SHEET_CLOSURES, CLOSURE_HEADERS);

    const closures = readTable_(closureSheet);
    for (let i = 0; i < closures.length; i++) {
      const c = closures[i];
      if (c.Doctor && c.Doctor !== doctor) continue;
      const cStart = new Date(c.ClosedFromISO);
      const cEnd = new Date(c.ClosedToISO);
      if (startTime < cEnd && endTime > cStart) {
        throw new Error('This slot is no longer available due to a clinic closure.');
      }
    }

    const existing = readTable_(apptSheet);
    for (let i = 0; i < existing.length; i++) {
      const row = existing[i];
      if (row.Doctor !== doctor) continue;
      if (row.Status === 'Cancelled' || row.Status === 'No-Show') continue;
      const exStart = new Date(row.StartISO);
      const exEnd = new Date(exStart.getTime() + CONFIG.SLOT_DURATION_MINS * 60 * 1000);
      if (startTime < exEnd && endTime > exStart) {
        throw new Error('That slot was just booked. Please pick another time.');
      }
    }

    const bookingId = generateBookingId_(existing);
    const cancelCode = Utilities.getUuid().replace(/-/g, '').slice(0, 12).toUpperCase();
    const istFormatted = formatIST_(startTime);
    const waLink = buildWhatsAppLink_(phone, patientName, doctor, istFormatted);
    const calEventId = createCalendarEvent_(doctor, startTime, endTime, {
      bookingId,
      patientName,
      phone,
      area,
      consultationType,
      patientStatus,
      symptoms,
      waLink,
    });

    apptSheet.appendRow([
      bookingId,
      new Date().toISOString(),
      doctor,
      startTime.toISOString(),
      patientName,
      phone,
      area,
      consultationType,
      patientStatus,
      symptoms,
      consent ? 'Yes' : 'No',
      'Scheduled',
      cancelCode,
      calEventId,
      waLink,
      '',
      '',
      '',
      '',
      '',
    ]);
    SpreadsheetApp.flush();

    sendDoctorBookingEmail_(doctor, {
      bookingId,
      istFormatted,
      patientName,
      phone,
      area,
      consultationType,
      patientStatus,
      symptoms,
      waLink,
    });

    return {
      ok: true,
      booking: {
        id: bookingId,
        doctor,
        startISO: startTime.toISOString(),
        istFormatted,
        consultationType,
        cancelCode,
        cancelUrl: CONFIG.SITE_URL.replace(/\\/$/, '') + '/#cancel/' + cancelCode,
      },
    };
  } finally {
    lock.releaseLock();
  }
}

function getPublicAvailability_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const apptSheet = ensureSheet_(ss, SHEET_APPOINTMENTS, APPOINTMENT_HEADERS);
  const closureSheet = ensureSheet_(ss, SHEET_CLOSURES, CLOSURE_HEADERS);

  const bookedSlots = readTable_(apptSheet)
    .filter((r) => r.Status !== 'Cancelled' && r.Status !== 'No-Show')
    .map((r) => ({
      doctor: r.Doctor,
      startISO: r.StartISO,
    }));

  const closures = readTable_(closureSheet).map((c) => ({
    id: c.ID,
    doctor: c.Doctor || '',
    closedFromISO: c.ClosedFromISO,
    closedToISO: c.ClosedToISO,
    allDay: String(c.AllDay).toLowerCase() === 'true',
    reason: c.Reason || '',
  }));

  return { ok: true, bookedSlots, closures };
}

function lookupCancelCode_(code) {
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode) return { ok: false, error: 'Missing cancellation code.' };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ensureSheet_(ss, SHEET_APPOINTMENTS, APPOINTMENT_HEADERS);
  const rows = readTable_(sheet);
  const match = rows.find((r) => String(r.CancelCode).toUpperCase() === cleanCode);

  if (!match) return { ok: false, error: 'Invalid or expired cancellation link.' };

  const startTime = new Date(match.StartISO);
  const isUpcoming = startTime.getTime() > Date.now();
  const canCancel =
    isUpcoming && (match.Status === 'Scheduled' || match.Status === 'Confirmed');

  return {
    ok: true,
    appointment: {
      id: match.ID,
      doctor: match.Doctor,
      istFormatted: formatIST_(startTime),
      consultationType: match.ConsultationType,
      status: match.Status,
      canCancel,
    },
  };
}

function patientCancelBooking_(code) {
  const cleanCode = String(code || '').trim().toUpperCase();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ensureSheet_(ss, SHEET_APPOINTMENTS, APPOINTMENT_HEADERS);
  const rows = readTable_(sheet);
  const idx = rows.findIndex((r) => String(r.CancelCode).toUpperCase() === cleanCode);

  if (idx === -1) throw new Error('Invalid cancellation link.');

  const row = rows[idx];
  const startTime = new Date(row.StartISO);
  if (startTime.getTime() <= Date.now()) {
    throw new Error('Past appointments cannot be cancelled online.');
  }
  if (row.Status !== 'Scheduled' && row.Status !== 'Confirmed') {
    throw new Error('This appointment is already ' + row.Status.toLowerCase() + '.');
  }

  const sheetRow = idx + 2;
  const statusCol = APPOINTMENT_HEADERS.indexOf('Status') + 1;
  sheet.getRange(sheetRow, statusCol).setValue('Cancelled');

  deleteCalendarEvent_(row.Doctor, row.CalendarEventId);
  sendDoctorCancelEmail_(row.Doctor, row, formatIST_(startTime));

  return { ok: true, id: row.ID, status: 'Cancelled' };
}

function getAdminData_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const appointments = readTable_(ensureSheet_(ss, SHEET_APPOINTMENTS, APPOINTMENT_HEADERS));
  const closures = readTable_(ensureSheet_(ss, SHEET_CLOSURES, CLOSURE_HEADERS));
  return { ok: true, appointments, closures };
}

function updateBookingStatus_(id, newStatus) {
  const allowed = ['Scheduled', 'Confirmed', 'Completed', 'No-Show', 'Cancelled'];
  if (allowed.indexOf(newStatus) === -1) throw new Error('Invalid status value.');

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ensureSheet_(ss, SHEET_APPOINTMENTS, APPOINTMENT_HEADERS);
  const rows = readTable_(sheet);
  const idx = rows.findIndex((r) => r.ID === id);
  if (idx === -1) throw new Error('Appointment not found.');

  const statusCol = APPOINTMENT_HEADERS.indexOf('Status') + 1;
  sheet.getRange(idx + 2, statusCol).setValue(newStatus);

  if (newStatus === 'Cancelled') {
    deleteCalendarEvent_(rows[idx].Doctor, rows[idx].CalendarEventId);
  }

  return { ok: true, id, status: newStatus };
}

function editBooking_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ensureSheet_(ss, SHEET_APPOINTMENTS, APPOINTMENT_HEADERS);
  const rows = readTable_(sheet);
  const idx = rows.findIndex((r) => r.ID === payload.id);
  if (idx === -1) throw new Error('Appointment not found.');

  const current = rows[idx];
  const updatedPhone = payload.phone ? normalizePhone_(payload.phone) : current.Phone;
  const updatedName = payload.patientName || current.PatientName;
  const updatedDoctor = payload.doctor || current.Doctor;
  const updatedStart = payload.startISO || current.StartISO;
  const updatedArea = payload.area !== undefined ? payload.area : current.Area;
  const updatedType = payload.consultationType || current.ConsultationType;
  const updatedPatientStatus = payload.patientStatus || current.PatientStatus;
  const updatedSymptoms = payload.symptoms !== undefined ? payload.symptoms : current.Symptoms;
  const updatedStatus = payload.status || current.Status;

  const startDate = new Date(updatedStart);
  const normalizedStartISO = isNaN(startDate.getTime()) ? updatedStart : startDate.toISOString();
  const updatedWa = buildWhatsAppLink_(
    updatedPhone,
    updatedName,
    updatedDoctor,
    formatIST_(isNaN(startDate.getTime()) ? new Date(current.StartISO) : startDate)
  );

  let updatedCalEventId = current.CalendarEventId || '';
  const slotOrDetailsChanged =
    String(updatedDoctor) !== String(current.Doctor) ||
    String(normalizedStartISO) !== String(new Date(current.StartISO).toISOString()) ||
    String(updatedName) !== String(current.PatientName) ||
    String(updatedType) !== String(current.ConsultationType) ||
    String(updatedSymptoms) !== String(current.Symptoms);

  if (updatedStatus === 'Cancelled') {
    deleteCalendarEvent_(current.Doctor, current.CalendarEventId);
    updatedCalEventId = '';
  } else if (!isNaN(startDate.getTime()) && (slotOrDetailsChanged || !updatedCalEventId)) {
    if (current.CalendarEventId) {
      deleteCalendarEvent_(current.Doctor, current.CalendarEventId);
    }
    const endDate = new Date(startDate.getTime() + CONFIG.SLOT_DURATION_MINS * 60 * 1000);
    updatedCalEventId = createCalendarEvent_(updatedDoctor, startDate, endDate, {
      bookingId: current.ID,
      patientName: updatedName,
      phone: updatedPhone,
      area: updatedArea,
      consultationType: updatedType,
      patientStatus: updatedPatientStatus,
      symptoms: updatedSymptoms,
      waLink: updatedWa,
    });
  }

  const updatedDiagnosis =
    payload.diagnosis !== undefined ? String(payload.diagnosis).trim() : String(current.Diagnosis || '');
  const updatedSessionNotes =
    payload.sessionNotes !== undefined
      ? String(payload.sessionNotes).trim()
      : String(current.SessionNotes || '');
  const updatedPrescription =
    payload.prescription !== undefined
      ? String(payload.prescription).trim()
      : String(current.Prescription || '');
  const updatedFollowUpAdvice =
    payload.followUpAdvice !== undefined
      ? String(payload.followUpAdvice).trim()
      : String(current.FollowUpAdvice || '');

  const notesChanged =
    updatedDiagnosis !== String(current.Diagnosis || '') ||
    updatedSessionNotes !== String(current.SessionNotes || '') ||
    updatedPrescription !== String(current.Prescription || '') ||
    updatedFollowUpAdvice !== String(current.FollowUpAdvice || '');

  const updatedNotesAt = notesChanged
    ? new Date().toISOString()
    : String(current.NotesUpdatedAt || '');

  const rowValues = [
    current.ID,
    current.CreatedAt,
    updatedDoctor,
    normalizedStartISO,
    updatedName,
    updatedPhone,
    updatedArea,
    updatedType,
    updatedPatientStatus,
    updatedSymptoms,
    current.Consent,
    updatedStatus,
    current.CancelCode,
    updatedCalEventId,
    updatedWa,
    updatedDiagnosis,
    updatedSessionNotes,
    updatedPrescription,
    updatedFollowUpAdvice,
    updatedNotesAt,
  ];

  sheet.getRange(idx + 2, 1, 1, APPOINTMENT_HEADERS.length).setValues([rowValues]);
  return { ok: true, id: current.ID };
}

function saveClinicalNotes_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ensureSheet_(ss, SHEET_APPOINTMENTS, APPOINTMENT_HEADERS);
  const rows = readTable_(sheet);
  const idx = rows.findIndex(function (r) {
    return r.ID === payload.id;
  });
  if (idx === -1) throw new Error('Appointment not found.');

  const notesUpdatedAt = new Date().toISOString();
  const sheetRow = idx + 2;
  const startCol = APPOINTMENT_HEADERS.indexOf('Diagnosis') + 1;

  sheet.getRange(sheetRow, startCol, 1, 5).setValues([
    [
      String(payload.diagnosis || '').trim(),
      String(payload.sessionNotes || '').trim(),
      String(payload.prescription || '').trim(),
      String(payload.followUpAdvice || '').trim(),
      notesUpdatedAt,
    ],
  ]);

  return { ok: true, id: payload.id, notesUpdatedAt: notesUpdatedAt };
}

function deleteBooking_(id) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ensureSheet_(ss, SHEET_APPOINTMENTS, APPOINTMENT_HEADERS);
  const rows = readTable_(sheet);
  const idx = rows.findIndex((r) => r.ID === id);
  if (idx === -1) throw new Error('Appointment not found.');

  deleteCalendarEvent_(rows[idx].Doctor, rows[idx].CalendarEventId);
  sheet.deleteRow(idx + 2);
  return { ok: true, id };
}

function addClosure_(payload) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ensureSheet_(ss, SHEET_CLOSURES, CLOSURE_HEADERS);
  const id = 'CLS-' + Date.now().toString().slice(-6);

  sheet.appendRow([
    id,
    payload.doctor || '',
    payload.closedFromISO,
    payload.closedToISO,
    Boolean(payload.allDay),
    payload.reason || '',
  ]);
  return { ok: true, id };
}

function removeClosure_(id) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ensureSheet_(ss, SHEET_CLOSURES, CLOSURE_HEADERS);
  const rows = readTable_(sheet);
  const idx = rows.findIndex((r) => r.ID === id);
  if (idx === -1) throw new Error('Closure not found.');

  sheet.deleteRow(idx + 2);
  return { ok: true, id };
}

function isRealEmail_(email) {
  const clean = String(email || '').trim();
  return clean.indexOf('@') !== -1 && clean.indexOf('@example.com') === -1;
}

function resolveDoctorCalendar_(doctor) {
  const docCfg = CONFIG.DOCTORS[doctor];
  const rawId = docCfg ? String(docCfg.calendarId || '').trim() : '';
  const defaultCal = CalendarApp.getDefaultCalendar();

  // CalendarApp.getCalendarById('primary') returns null in Apps Script;
  // always use CalendarApp.getDefaultCalendar() for 'primary' or blank IDs.
  if (!rawId || rawId.toLowerCase() === 'primary') {
    return { cal: defaultCal, isDefault: true, isFallback: false };
  }

  try {
    const directCal = CalendarApp.getCalendarById(rawId);
    if (directCal) {
      return { cal: directCal, isDefault: false, isFallback: false };
    }
  } catch (err) {
    Logger.log('Could not open calendarId "' + rawId + '": ' + err);
  }

  // Fallback to default clinic calendar (and invite doctor via email) if shared calendar is not accessible yet
  return { cal: defaultCal, isDefault: true, isFallback: true };
}

function createCalendarEvent_(doctor, startTime, endTime, info) {
  const docCfg = CONFIG.DOCTORS[doctor];
  if (!docCfg) return '';

  const shortWaLink = 'https://wa.me/' + info.phone;
  const title = info.patientName + ' (' + info.consultationType + ') - ' + info.bookingId;
  const description = [
    'Doctor: ' + doctor,
    'Booking ID: ' + info.bookingId,
    'Patient: ' + info.patientName + ' (' + info.patientStatus + ')',
    'Phone: +' + info.phone,
    'Area: ' + info.area,
    'Visit Type: ' + info.consultationType,
    'Symptoms: ' + (info.symptoms || 'Not provided'),
    '',
    'WhatsApp: ' + shortWaLink,
  ].join('\\n');

  const resolved = resolveDoctorCalendar_(doctor);
  const doctorEmail = isRealEmail_(docCfg.email) ? String(docCfg.email).trim() : '';

  const buildOptions = function (includeDoctorGuest) {
    const opts = { description: description };
    if (includeDoctorGuest && doctorEmail) {
      opts.guests = doctorEmail;
      opts.sendInvites = true;
    }
    return opts;
  };

  try {
    if (resolved.cal) {
      // When booking on the clinic's default calendar (or fallback), invite the doctor's Gmail
      // so the appointment also appears directly on the doctor's personal Google Calendar.
      const event = resolved.cal.createEvent(
        title,
        startTime,
        endTime,
        buildOptions(resolved.isDefault)
      );
      return event.getId();
    }
  } catch (err) {
    Logger.log('Direct calendar create failed for ' + doctor + ': ' + err);
    // If direct write failed (e.g. doctor shared read-only), fall back to clinic default calendar + invite
    try {
      const defaultCal = CalendarApp.getDefaultCalendar();
      if (defaultCal) {
        const fallbackEvent = defaultCal.createEvent(title, startTime, endTime, buildOptions(true));
        return fallbackEvent.getId();
      }
    } catch (fallbackErr) {
      Logger.log('Fallback calendar create failed: ' + fallbackErr);
    }
  }

  return '';
}

function deleteCalendarEvent_(doctor, eventId) {
  if (!eventId || !CONFIG.DOCTORS[doctor]) return;
  try {
    const resolved = resolveDoctorCalendar_(doctor);
    if (resolved.cal) {
      const ev = resolved.cal.getEventById(eventId);
      if (ev) {
        ev.deleteEvent();
        return;
      }
    }
    // Also check default clinic calendar in case event was created via fallback
    const defaultCal = CalendarApp.getDefaultCalendar();
    if (defaultCal) {
      const fallbackEv = defaultCal.getEventById(eventId);
      if (fallbackEv) fallbackEv.deleteEvent();
    }
  } catch (err) {
    Logger.log('Calendar delete failed: ' + err);
  }
}

function sendDoctorBookingEmail_(doctor, info) {
  const docCfg = CONFIG.DOCTORS[doctor];
  if (!docCfg || !docCfg.email || docCfg.email.indexOf('@example.com') !== -1) return;

  const shortWaLink = 'https://wa.me/' + info.phone;
  const subject = 'New Appointment (' + info.bookingId + '): ' + info.patientName + ' - ' + info.istFormatted;
  const plainBody = [
    'New booking for ' + doctor,
    'Booking ID: ' + info.bookingId,
    'Date & Time (IST): ' + info.istFormatted,
    'Patient: ' + info.patientName + ' (' + info.patientStatus + ')',
    'Phone: +' + info.phone,
    'Area: ' + info.area,
    'Consultation Type: ' + info.consultationType,
    'Symptoms: ' + (info.symptoms || 'None mentioned'),
    '',
    'WhatsApp: ' + shortWaLink,
  ].join('\\n');

  const htmlBody =
    '<div style="font-family:Arial,sans-serif;max-width:560px;color:#0f172a;line-height:1.5;">' +
      '<div style="background:#0f172a;color:#ffffff;padding:16px 20px;border-radius:8px 8px 0 0;">' +
        '<h2 style="margin:0;font-size:18px;">New Appointment Booked</h2>' +
        '<p style="margin:4px 0 0;font-size:13px;color:#99f6e4;">' + escapeHtml_(doctor) + ' | ' + escapeHtml_(info.bookingId) + '</p>' +
      '</div>' +
      '<div style="border:1px solid #e2e8f0;border-top:none;padding:20px;border-radius:0 0 8px 8px;">' +
        '<table style="width:100%;border-collapse:collapse;font-size:14px;">' +
          rowHtml_('Date & Time (IST)', info.istFormatted) +
          rowHtml_('Patient Name', info.patientName) +
          rowHtml_('Patient Status', info.patientStatus) +
          rowHtml_('Phone', '+' + info.phone) +
          rowHtml_('Area', info.area) +
          rowHtml_('Consultation Type', info.consultationType) +
          rowHtml_('Symptoms / Notes', info.symptoms || 'None mentioned') +
        '</table>' +
        '<div style="margin-top:20px;">' +
          '<a href="' + info.waLink + '" style="display:inline-block;background:#0d9488;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:6px;font-weight:bold;font-size:14px;">' +
            'Contact Patient via WhatsApp' +
          '</a>' +
        '</div>' +
      '</div>' +
    '</div>';

  try {
    MailApp.sendEmail({
      to: docCfg.email,
      subject: subject,
      body: plainBody,
      htmlBody: htmlBody,
    });
  } catch (err) {
    Logger.log('Booking email failed for ' + doctor + ': ' + err);
  }
}

function sendDoctorCancelEmail_(doctor, row, istFormatted) {
  const docCfg = CONFIG.DOCTORS[doctor];
  if (!docCfg || !docCfg.email || docCfg.email.indexOf('@example.com') !== -1) return;

  try {
    MailApp.sendEmail({
      to: docCfg.email,
      subject: 'Cancelled by Patient (' + row.ID + '): ' + row.PatientName,
      body:
        row.PatientName +
        ' cancelled their ' +
        row.ConsultationType +
        ' appointment scheduled for ' +
        istFormatted +
        ' IST. The slot has been reopened on Google Calendar.',
    });
  } catch (err) {
    Logger.log('Cancel email failed for ' + doctor + ': ' + err);
  }
}

function assertAdmin_(pin) {
  if (String(pin || '') !== String(CONFIG.ADMIN_PIN)) {
    throw new Error('Unauthorized: invalid Staff Portal PIN.');
  }
}

function readTable_(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0];
  return values.slice(1).map((row) => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = row[i];
    });
    return obj;
  });
}

function generateBookingId_(existingRows) {
  const nextNum = 1001 + existingRows.length;
  return 'APT-' + nextNum;
}

function normalizePhone_(raw) {
  const digits = String(raw || '').replace(/\\D/g, '');
  if (digits.length === 10) return '91' + digits;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  return digits;
}

function buildWhatsAppLink_(phoneWithCountry, patientName, doctor, istFormatted) {
  const msg =
    'Hello ' +
    patientName +
    ', this is ' +
    CONFIG.CLINIC_NAME +
    ' regarding your appointment with ' +
    doctor +
    ' on ' +
    istFormatted +
    ' IST.';
  return 'https://wa.me/' + phoneWithCountry + '?text=' + encodeURIComponent(msg);
}

function formatIST_(dateObj) {
  return Utilities.formatDate(dateObj, CONFIG.TIMEZONE, 'EEE, dd MMM yyyy, hh:mm a');
}

function rowHtml_(label, value) {
  return (
    '<tr>' +
      '<td style="padding:8px 0;color:#475569;width:150px;vertical-align:top;"><strong>' + escapeHtml_(label) + '</strong></td>' +
      '<td style="padding:8px 0;color:#0f172a;">' + escapeHtml_(value) + '</td>' +
    '</tr>'
  );
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
`;
}
