# Shashwat Group CRM — Live Setup Guide

Architecture (no server to maintain): **GitHub Pages** (frontend) + **Supabase** (database/storage) + **Google Apps Script** (OTP email + Google Drive uploads). GitHub cannot run a Node server, so the Express `server/` folder is retained for reference/future use only — the live app does not call it.

## One-time steps (about 5 minutes, only you can do these in your logged-in browser)

### 1) Create all database tables in Supabase
1. Open your project: https://supabase.com/dashboard/project/ymunsylwdfyswbppsnux
2. Left menu → **SQL Editor** → **New query**.
3. Open `database/supabase_ready_setup.sql` from this repo, copy the **entire** file, paste it, click **Run**.
4. You should see “Success”. This creates all 11 tables (including `crm_users`, `work_activity_logs`, `wood_categories`, `pending_orders_sync`), enables RLS (scoped to anon/authenticated roles), and creates the `crm-documents` storage bucket. It is safe to run again later.

### 2) Give the live website its Supabase keys (GitHub Secrets)
1. In Supabase: **Settings → API** → copy the **Project URL** and the **anon public** key.
2. In GitHub: repo `founder-svg/Shashwat-Group-SAAS-software` → **Settings → Secrets and variables → Actions → New repository secret**, add:
   - `VITE_SUPABASE_URL` = `https://ymunsylwdfyswbppsnux.supabase.co`
   - `VITE_SUPABASE_ANON_KEY` = *(paste the anon public key)*
   - `VITE_GAS_OTP_URL` = *(your existing Google Apps Script Web App URL ending in `/exec` — the same one already used for OTP)*
   - `VITE_GOOGLE_DRIVE_GAS_URL` = *(same value as above, unless you deploy a separate Drive script)*
3. Go to **Actions → Deploy to GitHub Pages → Run workflow** (or push any commit). The site rebuilds with the keys.
   - For local testing on this PC, paste the anon key into `client/.env` instead (that file is git-ignored).

Verify: open the site on phone + PC, log in, add a product on one device — it appears on the other after refresh.

### 3) File storage: Cloudinary (25 GB free) with Supabase Storage fallback
File bytes (invoice PDFs, uploaded documents) are stored in the cloud and synced to every device:
- **Primary: Cloudinary** — create a free account at cloudinary.com → note your **Cloud name** (dashboard top) → **Settings → Upload → Add upload preset**, set it to **Unsigned** (name e.g. `shashwat-crm`) → add GitHub secrets `VITE_CLOUDINARY_CLOUD_NAME` + `VITE_CLOUDINARY_UPLOAD_PRESET`.
- **Fallback (works today, no setup): Supabase Storage** private bucket `crm-documents` — used automatically until Cloudinary keys are added.
- Google Drive uploads were removed by client choice; the Apps Script (`cloud/email/google-apps-script-otp.gs`) is now used for **OTP email only**.

### 4) HTTPS + Pages source on the custom domain
Repo → **Settings → Pages**:
- **Build and deployment → Source: `GitHub Actions`** (recommended). Until this is switched, Pages serves the committed root build (`index.html` + `assets/` at repo root, with `.nojekyll`) — that is why those files are tracked. After switching to Actions, the workflow builds `client/dist` fresh on every push and the root copies can be deleted.
- Custom domain `www.shashwatgroupcrm.online`, tick **Enforce HTTPS** once GitHub shows the certificate as ready. (A `CNAME` file is included at repo root and in every build.)

### 5) Install on Android (no APK needed)
Open the site in Chrome on Android → menu → **Install app / Add to Home screen**. The PWA manifest + icons + service worker are included.

## Notes
- Demo/test data is intentionally kept for now (client-side seeding). Use **Factory Reset** in the app when you are ready to start clean — then remove the default seeded user accounts from `client/src/services/authService.js` at the same time (planned Supabase Auth migration).
- The anon key and Apps Script URL appear in the website bundle by design (any browser app must send them). Protection is server-side: Supabase RLS + the Apps Script recipient/folder locks. Never put the Supabase **service_role** key in GitHub or the website.
- Customer PDFs are kept locally in the git-ignored `private-documents/` folder and are no longer committed to GitHub.
