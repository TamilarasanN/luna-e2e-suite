# Full “working” deployment guide

Steps to get the Luna app running in production with Supabase + a hosted frontend (e.g. Vercel).

---

## Part 1: Production Supabase

### 1.1 Create a Supabase project

1. Go to [supabase.com](https://supabase.com) → sign in → **New project**.
2. Choose **Organization**, set **Name**, **Database password** (save it), **Region** → **Create new project**.
3. Wait for the project to be ready.

### 1.2 Get API keys

1. In the dashboard: **Project Settings** (gear) → **API**.
2. Copy and save:
   - **Project URL** (e.g. `https://xxxxx.supabase.co`)
   - **anon public** key (under "Project API keys").

Your **project reference** is the `xxxxx` part of the URL (e.g. `abcdefghijklmnop`).

### 1.3 Run database migrations

1. Open **SQL Editor** in the Supabase dashboard.
2. Run the **first migration** (tables + RLS). Copy the full contents of `supabase/migrations/20260219201504_init_decks_slides.sql` from this repo, paste into a new query, then **Run**.
3. Run the **second migration** (Realtime). Copy the full contents of `supabase/migrations/20260220000000_realtime_slides_publication.sql`, paste into a new query, then **Run**.

### 1.4 Deploy Edge Functions

You need the Supabase CLI linked to this project.

1. Install Supabase CLI if needed: `pnpm add -g supabase` or see [Supabase CLI](https://supabase.com/docs/guides/cli).
2. Log in and link the project (use your project ref from 1.2):

   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   ```

   When prompted, use your **database password** from 1.1.

3. Deploy the functions:

   ```bash
   supabase functions deploy ai-generate-deck
   supabase functions deploy export-deck
   supabase functions deploy validate-upload
   ```

4. Confirm in the dashboard: **Edge Functions** should list all three.

Your AI function URL will be:

`https://YOUR_PROJECT_REF.supabase.co/functions/v1/ai-generate-deck`

---

## Part 2: Deploy the frontend (Vercel)

### 2.1 Import the repo

1. Go to [vercel.com](https://vercel.com) → sign in (e.g. with GitHub).
2. **Add New** → **Project** → import **TamilarasanN/luna-e2e-suite** (or your fork).
3. Leave **Root Directory** as default unless the app lives in a subfolder.

### 2.2 Build settings

- **Framework Preset:** Vite (or leave blank).
- **Build Command:** `pnpm build` or `npm run build`
- **Output Directory:** `dist`
- **Install Command:** `pnpm install` or `npm install`

### 2.3 Environment variables

In the project **Settings** → **Environment Variables**, add these for **Production** (and Preview if you want):

| Name | Value | Notes |
|------|--------|--------|
| `VITE_SUPABASE_URL` | `https://YOUR_PROJECT_REF.supabase.co` | From Supabase → Settings → API |
| `VITE_SUPABASE_ANON_KEY` | Your anon public key | From Supabase → Settings → API |
| `VITE_AI_FUNCTION_URL` | `https://YOUR_PROJECT_REF.supabase.co/functions/v1/ai-generate-deck` | Replace `YOUR_PROJECT_REF` |

Save, then trigger a new deployment (e.g. **Redeploy** from the Deployments tab).

### 2.4 Auth redirect URLs (optional but recommended)

1. Supabase dashboard → **Authentication** → **URL Configuration**.
2. Set **Site URL** to your app URL (e.g. `https://luna-e2e-suite.vercel.app`).
3. Under **Redirect URLs**, add:
   - `https://luna-e2e-suite.vercel.app/**`
   - `https://*.vercel.app/**` if you use preview deployments.

---

## Part 3: Verify

1. Open your deployed URL (e.g. `https://your-project.vercel.app`).
2. Sign up with an email/password → you should land on the Deck Builder.
3. Enter a prompt (e.g. “Quarterly Report”) → **Generate Deck** → you should get a deck and be redirected to `/deck/:id`.
4. Check slide content, rename a slide, export PDF/PPTX, and confirm Realtime if you use it.

---

## Quick reference: env vars for production

Frontend (Vercel) needs:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_AI_FUNCTION_URL`

Supabase Edge Functions use Supabase-injected env (e.g. `SUPABASE_URL`, `SUPABASE_ANON_KEY`); optional: `RATE_LIMIT_MAX` for `ai-generate-deck` (default 400).
