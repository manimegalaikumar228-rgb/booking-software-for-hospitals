/**
 * Just Smile Dental & ENT Specialities - Google Apps Script Backend
 * Sheets required: "Appointments", "Closures" (auto-created by setupSheets())
 */

const CONFIG = {
  TIMEZONE: 'Asia/Kolkata',
  CLINIC_NAME: 'Just Smile Dental & ENT Specialities',
  CLINIC_PHONE: '+91 63851 23587',
  SITE_URL: 'https://your-site.pages.dev', // Replace with your Cloudflare Pages or custom domain
  ADMIN_PIN: '1234', // Change to a strong PIN before going live
  SLOT_DURATION_MINS: 35,
  DOCTORS: {
    'Dr. M. Prem Kumar': {
      email: 'DR_PREM_EMAIL@example.com',
      calendarId: 'primary', // Or Dr. Prem Kumar's shared Google Calendar ID
    },
    'Dr. Ramya C.V.': {
      email: 'DR_RAMYA_EMAIL@example.com',
      calendarId: 'primary', // Or Dr. Ramya's shared Google Calendar ID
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
 * Run once manually from the Apps Script editor to initialize tabs and headers.
 */
function setupSheets() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, SHEET_APPOINTMENTS, APPOINTMENT_HEADERS);
  ensureSheet_(ss, SHEET_CLOSURES, CLOSURE_HEADERS);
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
  }
  return sheet;
}

/**
 * GET endpoint:
 * - ?action=public_slots               -> Booked slots (no PII) + closures for the 14-day picker
 * - ?action=cancel_lookup&code=XXX     -> Non-sensitive summary for /#cancel/CODE
 * - ?action=admin_data&pin=XXXX        -> Full Appointments + Closures for Staff Portal
 */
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

/**
 * POST endpoint:
 * Frontend MUST send Content-Type: text/plain;charset=utf-8 with JSON.stringify(payload)
 * to avoid browser CORS preflight (OPTIONS) requests.
 */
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

/* ============================================================================
 * BOOKING CREATION (with LockService to prevent double-booking race condition)
 * ============================================================================ */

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

    // 1. Re-check closures just before saving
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

    // 2. Re-check existing active bookings for the same doctor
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

    // 3. Generate IDs, WhatsApp link, and Google Calendar event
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

    // 4. Write to Google Sheets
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
    ]);
    SpreadsheetApp.flush();

    // 5. Email the assigned doctor with full patient details + Contact via WhatsApp button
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
        cancelUrl: CONFIG.SITE_URL.replace(/\/$/, '') + '/#cancel/' + cancelCode,
      },
    };
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * PUBLIC AVAILABILITY & SELF-SERVICE CANCELLATION
 * ============================================================================ */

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

/* ============================================================================
 * STAFF PORTAL ACTIONS (PIN Protected)
 * ============================================================================ */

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
  const updatedWa = buildWhatsAppLink_(
    updatedPhone,
    updatedName,
    updatedDoctor,
    formatIST_(new Date(updatedStart))
  );

  const rowValues = [
    current.ID,
    current.CreatedAt,
    updatedDoctor,
    updatedStart,
    updatedName,
    updatedPhone,
    payload.area !== undefined ? payload.area : current.Area,
    payload.consultationType || current.ConsultationType,
    payload.patientStatus || current.PatientStatus,
    payload.symptoms !== undefined ? payload.symptoms : current.Symptoms,
    current.Consent,
    payload.status || current.Status,
    current.CancelCode,
    current.CalendarEventId,
    updatedWa,
  ];

  sheet.getRange(idx + 2, 1, 1, APPOINTMENT_HEADERS.length).setValues([rowValues]);
  return { ok: true, id: current.ID };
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

/* ============================================================================
 * GOOGLE CALENDAR & DOCTOR GMAIL NOTIFICATIONS
 * ============================================================================ */

function createCalendarEvent_(doctor, startTime, endTime, info) {
  try {
    const docCfg = CONFIG.DOCTORS[doctor];
    const cal = CalendarApp.getCalendarById(docCfg.calendarId);
    if (!cal) return '';

    const title = info.patientName + ' (' + info.consultationType + ') - ' + info.bookingId;
    const description = [
      'Booking ID: ' + info.bookingId,
      'Patient: ' + info.patientName + ' (' + info.patientStatus + ')',
      'Phone: +' + info.phone,
      'Area: ' + info.area,
      'Visit Type: ' + info.consultationType,
      'Symptoms: ' + (info.symptoms || 'Not provided'),
      '',
      'Contact via WhatsApp: ' + info.waLink,
    ].join('\n');

    const event = cal.createEvent(title, startTime, endTime, { description: description });
    return event.getId();
  } catch (err) {
    Logger.log('Calendar create failed: ' + err);
    return '';
  }
}

function deleteCalendarEvent_(doctor, eventId) {
  if (!eventId || !CONFIG.DOCTORS[doctor]) return;
  try {
    const cal = CalendarApp.getCalendarById(CONFIG.DOCTORS[doctor].calendarId);
    if (!cal) return;
    const ev = cal.getEventById(eventId);
    if (ev) ev.deleteEvent();
  } catch (err) {
    Logger.log('Calendar delete failed: ' + err);
  }
}

function sendDoctorBookingEmail_(doctor, info) {
  const docCfg = CONFIG.DOCTORS[doctor];
  if (!docCfg || !docCfg.email || docCfg.email.indexOf('@example.com') !== -1) return;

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
    'Contact via WhatsApp: ' + info.waLink,
  ].join('\n');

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

  MailApp.sendEmail({
    to: docCfg.email,
    subject: subject,
    body: plainBody,
    htmlBody: htmlBody,
  });
}

function sendDoctorCancelEmail_(doctor, row, istFormatted) {
  const docCfg = CONFIG.DOCTORS[doctor];
  if (!docCfg || !docCfg.email || docCfg.email.indexOf('@example.com') !== -1) return;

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
}

/* ============================================================================
 * HELPERS
 * ============================================================================ */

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
  const digits = String(raw || '').replace(/\D/g, '');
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