# Just Smile Dental & ENT Specialities - Product Documentation

## 1. Project Overview
A mobile-first public clinic website and PIN-protected Staff Portal for **Just Smile Dental & ENT Specialities** in Madipakkam, Chennai, India.

* **Clinic Name:** Just Smile Dental & ENT Specialities
* **Address:** 1A, 1st Floor, Kanmani Complex, Medavakkam Main Road, Opp. Latha Supermarket, Near Ganesh Mahal, Madipakkam, Chennai, Tamil Nadu 600091
* **Clinic Phone:** `+91 63851 23587` (tap-to-dial across Home, Confirmation, Privacy Policy, and Footer)
* **Time Zone:** Indian Standard Time (IST, `Asia/Kolkata`)
* **Target Architecture (Ultra-Lean):**
  * **Frontend:** Single-file static web app (`index.html`) hosted on **Cloudflare Pages** (₹0/mo)
  * **Database:** Google Sheets (`Just Smile Clinic`) (₹0/mo)
  * **Backend & Automations:** Google Apps Script Web App (`Code.gs`) (₹0/mo)
  * **Doctor Follow-up:** Pre-filled Click-to-Chat WhatsApp (`wa.me`) links inside Doctor Gmail alerts, Google Calendar descriptions, and the Staff Portal (₹0/mo)
  * **Optional Patient Alerts:** Fast2SMS (Quick SMS or DLT) or direct Meta WhatsApp Cloud API (deferred until launch)

---

## 2. Doctors & Working Hours (IST)

### Dr. M. Prem Kumar
* **Specialty:** Dental Surgeon, Oral Medicine & Radiology
* **Experience:** 19 years
* **Credentials:**
  * BDS - Ragas Dental College & Hospital, Chennai (2008)
  * MDS (Oral Medicine & Radiology) - RGUHS, Bangalore (2013)
  * Certificate Course in Endodontics (Dentsply)
* **Timings (IST):** Mon-Sat 10:00 AM–12:30 PM & 6:30 PM–9:00 PM; Sunday closed
* **Slot Starts (35-min duration, spaced every 40 min):** `10:00 AM`, `10:40 AM`, `11:20 AM`, `06:30 PM`, `07:10 PM`, `07:50 PM`

### Dr. Ramya C.V.
* **Specialty:** ENT / Otorhinolaryngologist
* **Experience:** 15 years
* **Credentials:**
  * MBBS - Aarupadai Veedu Medical College, Puducherry (2011)
  * Diploma in Otorhinolaryngology (DLO) - Annamalai University (2016)
  * Tamil Nadu Medical Council Reg. No. 92686
* **Timings (IST):** Mon-Wed & Fri-Sat 12:00 PM–1:00 PM & 6:00 PM–8:00 PM; Thursday 6:00 PM–8:00 PM; Sunday closed
* **Slot Starts (35-min duration, spaced every 40 min):**
  * Mon-Wed, Fri-Sat: `12:00 PM`, `06:00 PM`, `06:40 PM`, `07:20 PM`
  * Thursday: `06:00 PM`, `06:40 PM`, `07:20 PM`

---

## 3. Core Business Rules & Constraints
1. **No Consultation Fees Displayed:** Do not show fees anywhere on the public site or modals.
2. **Payment Policy:** Offline at the clinic and via UPI. No upfront online payment required to book.
3. **Consultation Modes:** `In-Person`, `WhatsApp Video`, `Phone Call`.
4. **Booking Window:** Next 14 days. Sundays show as closed. Past, already booked, and closed slots are hidden.
5. **Doctor Isolation:** A booked slot blocks only that specific doctor; both doctors can be booked at the same time.
6. **Race-Condition Protection:** `Code.gs` uses `LockService.getScriptLock()` and re-checks existing bookings and closures immediately before saving.
7. **Data Visibility:**
   * Patients do **not** get a self-service patient data lookup portal.
   * Patients receive only a confirmation screen (IST date/time, clinic phone, and a private `#cancel/CODE` link).
   * **Doctors receive full patient details immediately upon booking** via:
     1. Instant Gmail notification (with Symptoms, Area, Phone, Visit Type, New/Returning status, and a `Contact Patient via WhatsApp` button).
     2. Google Calendar 35-minute event on the assigned doctor's calendar.
     3. Immediate entry in the Staff Portal (`#admin`).
8. **Patient Fields Collected:** Name, Phone (10-digit Indian), Area, Consultation Type, Patient Status (`New` or `Returning`), optional Symptoms, and DPDP Privacy Consent checkbox. No patient email is collected.

---

## 4. Look & UX Notes
* **Theme:** Teal (`#0d9488` light / `#14b8a6` dark) and Deep Navy (`#0f172a` / `#0b1120`), supporting both Light and Dark mode via a header toggle.
* **Typography:** Inter (Google Fonts).
* **Punctuation Rule:** No em-dashes anywhere in UI copy or documentation. Use hyphens (`-`) for separators and en-dashes (`–`) for time ranges (e.g., `10:00 AM–12:30 PM`).
* **Branding:** Custom inline SVG "Just Smile" logo in header and login screen. No third-party builder badges.
* **Homepage Section Order:**
  1. Sticky Header (`Home`, `Services`, `Book Appointment`, `Contact & Location`, Theme Toggle, `Staff login`)
  2. Hero Section (`Dental and ENT clinic for families`, `Comprehensive Dental & ENT Care in Madipakkam, Chennai`, CTA buttons, clinic photo)
  3. Meet our doctors (2-column cards with `PK` and `RC` badges, credentials, IST hours, per-doctor booking buttons)
  4. Our services (Dental Specialities + ENT Specialities)
  5. Visit us, or see the doctor from home (In-Person + Teleconsultations + Offline/UPI payment banner)
  6. Find the clinic (Address, clickable phone, IST note, Get Directions button, Google Maps iframe)
  7. Ready to see a doctor? (Teal-to-navy CTA banner)
  8. Footer (Address, Phone, Hours in IST, Legal -> Privacy Policy, Staff -> Staff Portal)

---

## 5. Staff Portal Specification (`#admin`)
* **Authentication:** Single shared Admin login (`manimegalaicreates@gmail.com` + PIN). Sign-up is disabled. Split-screen login layout with clinic photo.
* **Dashboard Tab:**
  * 5 KPI tiles: Scheduled to come (`Scheduled` + `Confirmed`), Visits today, Visits this week, Completed share (30d), No-shows + Cancelled.
  * Charts: Bookings by Doctor, Visits by Status.
  * Lists: `Next up` and `Newest bookings`.
* **Appointments Tab:**
  * Table with Date/Doctor, Patient/Phone/Area, Visit Type/Symptoms, Status, and Row Actions (`WhatsApp`, `Edit` drawer, `Confirm`, `Complete`, `No-Show`, `Cancel` with confirmation dialog).
  * Filters: Doctor toggle (`All`, `Dr. M. Prem Kumar`, `Dr. Ramya C.V.`), Status dropdown, `Today` and `Upcoming` shortcuts, Search bar (name, phone, area), `+ Add` drawer.
* **Availability Tab:**
  * Add whole-day or time-range closures for one doctor or the whole clinic, with optional reason.
  * Live clash warning showing how many existing bookings overlap (existing bookings are not auto-cancelled).
  * Active closures list with `Remove` button.

---

## 6. Google Sheets Schema (`Just Smile Clinic`)

### Sheet 1: `Appointments`
`ID | CreatedAt | Doctor | StartISO | PatientName | Phone | Area | ConsultationType | PatientStatus | Symptoms | Consent | Status | CancelCode | CalendarEventId | WhatsAppLink`

* **ID Format:** `APT-1001`, `APT-1002`, ...
* **Status Values:** `Scheduled`, `Confirmed`, `Completed`, `No-Show`, `Cancelled`

### Sheet 2: `Closures`
`ID | Doctor | ClosedFromISO | ClosedToISO | AllDay | Reason`

* Blank `Doctor` means the closure applies to the whole clinic.

---

## 7. Backend API Contract (`Code.gs`)

### GET Endpoints
| Query | Auth | Returns |
| :--- | :--- | :--- |
| `?action=public_slots` | Public | `{ ok, bookedSlots: [{ doctor, startISO }], closures: [...] }` (no patient PII) |
| `?action=cancel_lookup&code=XXX` | Public | `{ ok, appointment: { id, doctor, istFormatted, consultationType, status, canCancel } }` |
| `?action=admin_data&pin=XXXX` | Admin PIN | `{ ok, appointments: [...], closures: [...] }` |

### POST Endpoints
All `POST` requests MUST use `Content-Type: text/plain;charset=utf-8` with `JSON.stringify(payload)` to avoid CORS preflight failures on Google Apps Script.

| `action` | Auth | Purpose |
| :--- | :--- | :--- |
| `create_booking` | Public | Locks sheet, validates closures/slots, creates Calendar event, logs row, emails doctor with `wa.me` link |
| `patient_cancel` | Cancel Code | Sets status to `Cancelled`, deletes Calendar event, emails doctor |
| `update_status` | Admin PIN | Updates booking status; deletes Calendar event if set to `Cancelled` |
| `edit_booking` | Admin PIN | Updates booking fields and regenerates `WhatsAppLink` |
| `delete_booking` | Admin PIN | Deletes Calendar event and removes row |
| `add_closure` | Admin PIN | Appends a clinic or doctor closure |
| `remove_closure` | Admin PIN | Deletes a closure row |

---

## 8. Monthly Cost Summary (300 Bookings/Month)
* **Cloudflare Pages:** ₹0/month (unlimited static bandwidth, custom domain SSL included)
* **Google Sheets + Apps Script + Gmail + Calendar:** ₹0/month (within free 100 emails/day & 5,000 calendar events/day quotas)
* **Custom Domain (`.in` / `.com`):** ~₹85/month (billed yearly)
* **Optional Patient Alerts:** ₹0/month (manual doctor `wa.me`), ~₹35/month (Meta WhatsApp Cloud API direct at ₹0.115/msg), or ~₹567/month (Fast2SMS DLT + amortized TRAI fee).