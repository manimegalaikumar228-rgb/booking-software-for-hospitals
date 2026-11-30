# Cookie Policy, Browser Storage & Staff Login Data Handling

**Clinic:** Just Smile Dental & ENT Specialities (Madipakkam, Chennai, India)  
**Applies to:** Public appointment booking website, self-service cancellation page (`#cancel/CODE`), and Staff Portal (`#admin`)  
**Last Updated:** 29 November 2026

---

## 1. What Is a Cookie Policy?

A **Cookie Policy** is a plain-language disclosure explaining:

1. **What small files or browser storage entries** a website places on a visitor's phone or computer (HTTP cookies, `localStorage`, or `sessionStorage`).
2. **Why each entry is used** (for example: remembering dark/light display theme vs. advertising/analytics tracking).
3. **Which third-party services** embedded on the site (such as Google Maps) may set their own cookies.
4. **How visitors can control or clear** that stored data in their browser settings.

Under India's **Digital Personal Data Protection (DPDP) Act** and international web privacy norms (such as GDPR/ePrivacy), websites that do **not** run advertising pixels or third-party tracking analytics do not need intrusive tracking-consent popups, but should still clearly document any functional browser storage and embedded third-party services.

---

## 2. Cookies & Browser Storage Used by This Application

### 2.1 First-Party HTTP Cookies
- **Count:** **Zero (0)**
- This website does **not** set any first-party cookies via `document.cookie` or server `Set-Cookie` headers.
- There are **no** Google Analytics scripts, Meta/Facebook pixels, advertising trackers, or session cookies.

### 2.2 Browser `localStorage` Inventory
The application stores a small number of strictly functional keys in the visitor's browser `localStorage`. None of these keys contain a patient's live booking history or the Staff Portal PIN.

| Storage Key | Who Uses It | Purpose | Sent to Server? | Persistence |
| :--- | :--- | :--- | :--- | :--- |
| `just_smile_theme_v1` | All visitors & staff | Remembers Light (`light`) or Dark (`dark`) theme selection. | No | Until cleared by user |
| `just_smile_runtime_config_v1` | Staff only (optional) | Stores a temporary per-device Backend & Hosting override (Demo vs. Live URL). Automatically cleared if Cloudflare's live `VITE_APPS_SCRIPT_URL` changes. | No (only the configured endpoint URL is called) | Until reset or env update |
| `just_smile_launch_checklist_v1` | Staff only | Remembers checked setup items in the Staff Portal "Backend & Hosting" modal. | No | Until cleared by user |
| `just_smile_demo_appointments_v1` | Demo Mode only | Holds sample appointments when running in offline Demo Mode. Not read or written in Live Mode. | No | Until cleared / reset |
| `just_smile_demo_closures_v1` | Demo Mode only | Holds sample clinic closures when running in offline Demo Mode. Not read or written in Live Mode. | No | Until cleared / reset |

- **`sessionStorage`:** Not used anywhere in the application.

### 2.3 Third-Party Services & Embedded Content
While the clinic website sets no first-party cookies, the browser communicates with the following external services when rendering the page or completing a booking:

| Third-Party Service | Purpose | Cookie / Data Notes |
| :--- | :--- | :--- |
| **Cloudflare Workers (Static Assets)** | Hosts the website files and provides HTTPS/TLS encryption and DDoS protection. | Standard static asset serving does not set marketing cookies. Cloudflare may set strictly necessary security cookies only if Bot Management or challenge rules are enabled on your Cloudflare account. |
| **Google Maps Embed (`<iframe>`)** | Displays the interactive clinic location map on the homepage. | Because the map loads from `maps.google.com`, Google may set or read its own third-party cookies governed by Google's Privacy Policy. |
| **Google Fonts** | Loads typography (`Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono`) from `fonts.googleapis.com` and `fonts.gstatic.com`. | Used solely to fetch font files; does not set tracking cookies. |
| **Google Apps Script (`/exec` Web App)** | Processes slot availability, bookings, cancellations, and Staff Portal actions against the clinic's private Google Sheet and Google Calendars. | Called via stateless HTTPS `fetch` requests; the app does not set or read patient authentication cookies. |
| **WhatsApp (`wa.me`)** | Outbound links allowing patients or staff to open WhatsApp chat. | No WhatsApp script runs on the clinic site. WhatsApp's policies apply only after a user clicks the link and leaves the site. |

### 2.4 How Visitors Can Manage or Clear Storage
Visitors can clear all `localStorage` entries at any time through their browser settings (Site Settings -> Clear data / Clear storage) without affecting any confirmed appointment stored in the clinic's Google Sheet.

---

## 3. How Staff Login Data Is Handled

The Staff Portal (`/#admin`) uses a **single shared clinic admin login** with self-registration disabled. Below is the exact lifecycle of staff credentials from entry to sign-out.

### 3.1 Credentials Collected at Sign-In
1. **Admin Email (`#staff-email`):** Pre-filled with the authorized clinic admin email (`manitest228@gmail.com`). Validated on the client against `CLINIC_INFO.adminEmail` before any network request is made.
2. **Staff Portal PIN (`#staff-pin`):** Masked password input (`type="password"`, `inputMode="numeric"`).

### 3.2 Where the Staff PIN Lives (Client-Side)
- **In-Memory Only:** After successful verification, the PIN is stored **strictly in React component memory** (`useState` inside `src/App.tsx`).
- **Never Persisted by the App:** The application **never** writes the Staff PIN to cookies, `localStorage`, `sessionStorage`, or IndexedDB.
- **Automatic Session Clearing:**
  - Clicking **Sign Out** immediately resets `staffPin` and `staffInitialData` to `null`.
  - Refreshing the browser tab (`F5` / reload) or closing the tab immediately wipes the PIN and loaded appointment list from memory, requiring staff to sign in again.
- **Browser Password Manager Note:** The login inputs include standard `autoComplete="username"` and `autoComplete="current-password"` attributes. On personal devices, a browser password manager may offer to remember the PIN. On shared reception desks, staff should decline saving the PIN in the browser.

### 3.3 How Credentials Are Transmitted & Verified (Live Mode)
All live requests travel over **HTTPS (TLS)** directly between the browser and the clinic's deployed Google Apps Script Web App (`/exec` URL configured via Cloudflare environment variables):

1. **Initial Sign-In & Refresh (`admin_data`):**
   - The browser sends an HTTPS `GET` request to the Apps Script `/exec` endpoint with query parameters `action=admin_data` and `pin=<entered_pin>`.
   - Apps Script runs `assertAdmin_(params.pin)` and compares it strictly against `CONFIG.ADMIN_PIN` inside your private Google Apps Script project (`Code.gs`).
   - If the PIN does not match, Apps Script returns `{ ok: false, error: "Unauthorized: invalid Staff Portal PIN." }` and zero appointment data is returned.
2. **Staff Actions (`update_status`, `edit_booking`, `delete_booking`, `add_closure`, `remove_closure`):**
   - Each action sends an HTTPS `POST` request (`Content-Type: text/plain;charset=utf-8` to prevent CORS preflight issues with Apps Script) with `{ action, pin, ... }` in the JSON body.
   - Apps Script re-validates `assertAdmin_(data.pin)` on every single write request before touching Google Sheets or Google Calendar.
3. **Where the Master PIN Is Stored:**
   - In Live Mode, the master PIN exists **only** inside `CONFIG.ADMIN_PIN` in the clinic's private Google Apps Script editor (`manitest228@gmail.com`). It is **not** hardcoded in the GitHub repository or compiled into the public frontend JavaScript bundle.
   - In Demo Mode only (when no live Apps Script URL is configured), the app validates locally against the non-sensitive demo PIN (`1234`).

### 3.4 Logging & Sensitive Data Safeguards
- **Frontend Console Logs:** Diagnostic logs record only aggregate counts and non-sensitive structural metadata (e.g., total appointment count, booking ID, doctor name, status). They **never** log the Staff PIN, patient phone numbers, or symptom notes.
- **HTTP Security Headers (`public/_headers`):**
  - `X-Content-Type-Options: nosniff` (prevents MIME-sniffing attacks)
  - `Referrer-Policy: strict-origin-when-cross-origin` (limits referrer URL leakage)
  - `X-Frame-Options: SAMEORIGIN` (prevents clickjacking by blocking external sites from embedding the clinic portal in an iframe)

---

## 4. Security Notes & Operational Best Practices for Clinic Staff

Because this architecture runs at zero monthly backend cost on Cloudflare Static Assets + Google Apps Script, clinic administrators should be aware of these operational practices and current trade-offs:

1. **Choose a Strong Staff PIN:** Replace the default `1234` with a unique 6-to-8+ digit PIN inside `Code.gs` (`CONFIG.ADMIN_PIN`), then deploy a new Apps Script Web App version.
2. **Rotate the PIN on Staff Changes:** Because all reception staff share one PIN, update `CONFIG.ADMIN_PIN` immediately if a staff member leaves or if a device is lost.
3. **Sign Out on Shared Computers:** Always click **Sign Out** or close the browser tab when stepping away from the reception desk. Do not save the PIN in browser autofill on shared clinic devices.
4. **Keep the Apps Script URL Private in Cloudflare Env Vars:** Continue storing `VITE_APPS_SCRIPT_URL` in Cloudflare Environment Variables rather than committing it into public source files.
5. **Known Technical Limitations & Future Hardening Options:**
   - **PIN in GET Query String:** Currently, fetching the appointment list (`action=admin_data`) sends the PIN as a URL query parameter over HTTPS. While encrypted in transit, URL query strings can appear in browser DevTools network logs. If stricter hardening is desired later, `admin_data` can be moved from `doGet` to `doPost` so the PIN is never placed in a URL.
   - **No Failed-Attempt Rate Limiting or Per-User Audit Trail:** Google Apps Script `CONFIG.ADMIN_PIN` checks do not lock out repeated failed guesses and do not track *which* staff member made an edit. If the clinic grows to multiple receptionists requiring individual logins, session expiration tokens, and audit logs, consider migrating authentication to Firebase Authentication or Google Sign-In.
