# Deploying Prostuti (full site) to Vercel

The full project = student site + admin panel + AI tutor/voice chat, all on one Vercel project, with Supabase as the database.

## 1. Put the code on GitHub
1. Unzip the project, create a new **private** GitHub repository, and upload everything (the `.gitignore` already keeps `.env` and `node_modules` out).
2. Never upload a `.env` file or any key.

## 2. Supabase (one time)
- The database tables and functions already exist in your Supabase project. If you move to a *new* project, the SQL is in `drizzle/migrations` plus the tables listed in `docs/supabase-setup.md`.
- Authentication → Sign In / Providers → Email → turn **Confirm email OFF**.
- Authentication → URL Configuration → **Site URL** = your Vercel domain, and add `https://YOUR-DOMAIN/**` to **Redirect URLs** (do this after step 4 when you know the domain).

## 3. Vercel project
1. vercel.com → Add New → Project → import the GitHub repo.
2. Framework Preset: **Other** (`vercel.json` already sets the build command and `NITRO_PRESET=vercel`). Do not change it.
3. Before pressing Deploy, open **Environment Variables** and add (Production):

| Name | Value / where from |
|---|---|
| `VITE_SUPABASE_URL` and `SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` (Supabase → Project Settings → API Keys) |
| `VITE_SUPABASE_PROJECT_ID` and `SUPABASE_PROJECT_ID` | the project ref |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key (server only) |
| `TUTOR_API_KEY` | Google AI Studio API key |
| `ADMIN_USERNAME` | your admin username |
| `ADMIN_PASSWORD_HASH` | output of `node scripts/admin-hash.mjs` |
| `ADMIN_SESSION_SECRET` | a long random string (40+ characters) |

Optional: `TUTOR_BASE_URL`, `TUTOR_MODEL`. Do not set `LOVABLE_API_KEY` on Vercel.

4. Press **Deploy**. After it is Ready, any later change to variables needs **Deployments → ⋯ → Redeploy**.

## 4. After the first deploy – checklist
- Open the site, create a student account, log in, open the dashboard.
- `/admin/login` → log in → Students Management shows data.
- AI tutor → voice chat: speak in Chrome/Edge; an answer should stream back.
- Admin → Customer Support: set the WhatsApp URL, address, email and phone.
- Admin → Plans Management: set real plan prices (payments are not connected yet).
- Add your domain (Vercel → Settings → Domains), then update the Supabase Site URL.

## 5. Not built yet (be honest with students)
Online payments, referral rewards / earnings (balance stays ৳0 until credited), XP, push notifications, AI Management, community moderation.
