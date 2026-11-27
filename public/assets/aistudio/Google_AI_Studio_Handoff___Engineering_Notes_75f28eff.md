# Google AI Studio Handoff & Engineering Notes

## 1. Files in Your Project Bundle
Upload all **4 files** into your new Google AI Studio chat or project workspace:
1. `index.html` - Complete single-file frontend (currently running in `demo` mode with local state and exact Softr-matched UI).
2. `Code.gs` - Production Google Apps Script backend for Google Sheets, Google Calendar, and Gmail alerts.
3. `just-smile-product-documentation.md` - Full PRD, look notes, database schema, and API contract.
4. `ai-studio-handoff-notes.md` - This file (current state, pending tasks, and starter prompt).

---

## 2. Current Build Status

### Completed
* Single-file mobile-first frontend (`index.html`) matching the teal & navy Light/Dark UI, with all 8 homepage sections, 14-day slot picker, self-service `#cancel/CODE` route, DPDP Privacy Policy, and 3-tab Staff Portal (Dashboard, Appointments, Availability).
* Standalone Google Apps Script backend (`Code.gs`) with `LockService` race-condition protection, Google Calendar event create/delete, Doctor Gmail HTML alerts with `wa.me` button, and PIN-protected Staff Portal APIs.

### Pending Next Steps (In Priority Order)
1. **Security Action (Immediate):** Rotate your old Twilio Auth Token if you have not already done so, since it was previously pasted in chat during the Softr prototype phase.
2. **Wire `index.html` Live Mode to `Code.gs`:** Update `index.html` so when `window.APP_CONFIG.mode === 'live'`, it calls the deployed Google Apps Script `/exec` URL for `public_slots`, `create_booking`, `cancel_lookup`, `patient_cancel`, `admin_data`, `update_status`, `edit_booking`, `delete_booking`, `add_closure`, and `remove_closure`.
3. **Configure Real Clinic Credentials in `Code.gs`:**
   * Add Dr. M. Prem Kumar's real Gmail address and Calendar ID.
   * Add Dr. Ramya C.V.'s real Gmail address and Calendar ID.
   * Change `CONFIG.ADMIN_PIN` from `1234` to a strong passcode.
   * Set `CONFIG.SITE_URL` to your live Cloudflare Pages or custom domain URL.
4. **Deploy Backend & Frontend:**
   * Run `setupSheets()` in Google Apps Script, deploy as Web App (`Execute as: Me`, `Who has access: Anyone`), and copy the `/exec` URL into `window.APP_CONFIG.appsScriptUrl`.
   * Push `index.html` to a GitHub repository and connect it to **Cloudflare Pages** (₹0/mo).
5. **Optional Patient Notifications (Later):** Add a `UrlFetchApp.fetch(...)` call inside `createBooking_()` in `Code.gs` to trigger either **Fast2SMS** (`POST https://www.fast2sms.com/dev/bulkV2`) or **Meta WhatsApp Cloud API** direct (~₹0.115/msg).

---

## 3. Critical Engineering Notes for Continuation
* **Google Apps Script CORS Rule:** Never send `Content-Type: application/json` from `index.html` to `Code.gs`. Always send `headers: { 'Content-Type': 'text/plain;charset=utf-8' }` with `body: JSON.stringify(payload)` so the browser skips the `OPTIONS` preflight check.
* **Timezone Handling:** Always convert date + time selections into explicit IST ISO timestamps (`+05:30`) before sending `startISO` to `Code.gs` so slots never shift if a patient books from a different browser timezone.
* **Calendar Permissions:** If the two doctors use separate Google accounts, each doctor must share their Google Calendar with the clinic Google account running `Code.gs` with **"Make changes to events"** permission.
* **Strict UI Rules:** Keep all CSS scoped under `#app-root`, maintain Light/Dark mode support, never display consultation fees, never add patient data lookup, and do not use em-dashes in copy.

---

## 4. Copy-Paste Starter Prompt for Google AI Studio

Paste the prompt below into Google AI Studio after attaching the 4 files:

```text
I am continuing development of the website and Staff Portal for Just Smile Dental & ENT Specialities (Madipakkam, Chennai, India). I have attached:
1. just-smile-product-documentation.md (full PRD, look notes, schema, and API contract)
2. index.html (complete single-file frontend currently running in demo mode)
3. Code.gs (complete Google Apps Script backend for Google Sheets, Google Calendar, and Doctor Gmail alerts)
4. ai-studio-handoff-notes.md (current status and engineering constraints)

Please read all four files carefully and confirm you understand the architecture, constraints (single-file HTML, teal/navy light+dark theme, no em-dashes, no fees shown, no patient lookup, CORS text/plain for Apps Script, IST +05:30 timestamps), and pending tasks.

Our first task here is: update index.html so that when window.APP_CONFIG.mode === 'live', every booking, cancellation, and Staff Portal action connects cleanly to the exact GET and POST endpoints in Code.gs while keeping demo mode working as a fallback.
```