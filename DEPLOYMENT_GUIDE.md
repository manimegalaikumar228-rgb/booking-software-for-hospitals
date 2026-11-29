# Cloudflare Pages Publishing & Build Fix Guide - Just Smile Dental & ENT Specialities

Follow these steps to publish your clinic website for free on **Cloudflare Pages** with your **Cloudflare custom domain** connected to your live Google Sheets, Google Calendar, and Doctor Gmail backend (`Code.gs`).

---

## Step 1: Deploy Your Live Google Apps Script Backend (`Code.gs`)

1. Open the Staff Portal (`#admin`) -> click **Demo Mode** -> open the **Get /exec URL (Code.gs)** tab.
2. Fill in your clinic domain (`SITE_URL`), a strong new `ADMIN_PIN`, and both doctors' Gmail addresses and Calendar IDs (`primary` or their shared Calendar ID), then click **Copy Configured Code.gs**.
3. Open [sheets.google.com](https://sheets.google.com), create a blank spreadsheet named **Just Smile Clinic**, and click **Extensions -> Apps Script**.
4. Delete the default code, paste your copied `Code.gs`, and press **Save**.
5. Select `setupSheets` in the toolbar dropdown and click **Run** once (approve the Google permissions prompt so the `Appointments` and `Closures` tabs are created).
6. Click **Deploy -> New deployment -> Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone`
7. Copy the resulting Web App URL ending in `/exec`.

---

## Step 2: Push Your Project to GitHub (Important: Do Not Commit `bun.lock`)

1. Push all project files to your GitHub repository (including `.nvmrc`, `.node-version`, `wrangler.jsonc`, `public/_headers`, `package.json`, `index.html`, `public/`, and `src/`).
2. **Important:** `.gitignore` now ignores `bun.lock`. If `bun.lock` was already pushed to GitHub earlier, delete `bun.lock` from your GitHub repository so Cloudflare Pages uses `npm install` on Node 22 instead of an older bundled Bun version.

---

## Step 3: Configure Cloudflare Pages Build & Environment Variables

In the [Cloudflare Dashboard](https://dash.cloudflare.com/):

1. Go to **Workers & Pages -> Create -> Pages -> Connect to Git** and select your GitHub repository.
   - *(If you already imported under **Workers**, this repo now includes `wrangler.jsonc` pointing to `./dist`, so both Workers Static Assets and Pages work.)*
2. Set the exact build configuration:
   - **Framework preset:** `Vite` (or `None`)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
3. Under **Environment variables (Production & Preview)**, add **only these 3 variables** (skip `GEMINI_API_KEY` and `APP_URL`):

| Variable Name | Value | Why It Is Needed |
| :--- | :--- | :--- |
| `NODE_VERSION` | `22` | Vite 8 and Tailwind CSS v4 require Node 22 (Cloudflare defaults to Node 18 otherwise). |
| `VITE_APP_MODE` | `live` | Switches every visitor automatically from demo mode to live bookings. |
| `VITE_APPS_SCRIPT_URL` | `https://script.google.com/macros/s/.../exec` | Connects the site to your Google Sheet, Calendar, and Doctor Gmail alerts. |

4. Click **Save and Deploy**.

---

## Step 4: Connect Your Cloudflare Custom Domain (Automatic DNS + HTTPS)

Because both your hosting and domain are on Cloudflare:

1. Open your Cloudflare Pages project -> **Custom domains -> Set up a custom domain**.
2. Enter your domain (for example, `justsmilemadipakkam.in`) and click **Continue**.
3. Cloudflare detects that your domain is already in your account and automatically creates the proxied `CNAME` record and provisions free HTTPS SSL.
4. Optional: Repeat for `www.justsmilemadipakkam.in` (or add a Cloudflare Redirect Rule from `www` to the root domain).

---

## Troubleshooting Common Cloudflare Pages Build Errors

- **Error during `npm run build` / `crypto.hash is not a function` / Node 18 warning:**
  Confirm `NODE_VERSION` is set to `22` in **Settings -> Environment variables** (and `.nvmrc` + `.node-version` are in your repo root). Then open **Deployments -> ... -> Clear cache and retry deployment**.
- **Error during `bun install` / lockfile parse failure:**
  Delete `bun.lock` from your GitHub repository (if it was committed previously) and re-run **Clear cache and retry deployment** so Cloudflare runs `npm install` on Node 22 cleanly.
- **Error: Missing entry-point / Wrangler deploy failure on Workers:**
  Make sure `wrangler.jsonc` is in your repo root, and set the deploy command to `npx wrangler deploy` (or use the **Pages** tab with build command `npm run build` and output directory `dist`).
- **404 on refresh or missing logo/images:**
  Confirm **Build output directory** is set strictly to `dist` (not `build`), confirm `wrangler.jsonc` has `"not_found_handling": "single-page-application"`, and confirm `public/assets/` was committed to GitHub. Do not add a catch-all `/* /index.html 200` rule in `public/_redirects`, as Cloudflare rejects it with error `100324`.
