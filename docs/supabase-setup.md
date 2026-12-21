# Supabase database for Prostuti

The schema below is already applied to the Supabase project `szauqxigsxxipzplfnaw` (https://szauqxigsxxipzplfnaw.supabase.co).
It was applied as two migrations: `core_accounts_and_study` and `activity_reviews_plans_leaderboard`.

## Tables (all in `public`, all with row level security)

| Table | What it holds | Browser access |
| --- | --- | --- |
| `profiles` | name, phone, class level, institution, photo time (1 row per auth user, made by a trigger) | read own |
| `user_settings` | reminders, quiet hours, leaderboard name/visibility | read, insert, update own |
| `study_sessions` | every logged study session (subject, minutes, day) | read, insert, delete own |
| `exam_attempts` | every finished exam (kind, mode, score, time) | read, insert, delete own |
| `subscriptions` | the student's plan (`free`, `pro`, `premium`) and status | read own; written by server code only |
| `reviews` | homepage reviews; saved unapproved, only `approved = true` rows are readable | anyone may insert; read approved |
| `account_links` | Google/Apple logins bound to an account | read own; written by server code only |

Functions: `study_summary()` (the signed-in student's totals), `leaderboard()` (top 50 by current streak, respects each
student's "show my name" and "leaderboard" settings), `handle_new_user()` (trigger that creates profile, settings and a free plan).
Storage: private `avatars` bucket (a student can read only `<their id>/...`; uploads are server-side).

## Environment variables

Browser and server (publishable, safe to expose): `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID`,
`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_PROJECT_ID`.

Server only (never commit, never prefix with `VITE_`): `SUPABASE_SERVICE_ROLE_KEY` — copy it from
Supabase → Project Settings → API Keys (the `service_role` / secret key). Sign-up with a mobile number, profile edits,
photo upload and Google/Apple linking need it.

## Dashboard settings to check once

1. Authentication → Providers → Email: turn **Confirm email** OFF (mobile-number accounts use a synthetic address and are created already confirmed by the server).
2. Authentication → URL Configuration: set Site URL to the Vercel address and add it (and `<address>/**`) to Redirect URLs.
3. Authentication → Providers: enable Google / Apple only when you have their credentials.

## Admin panel login (`/admin/login`)

Credentials are never stored in code. Set three server-only env vars (Vercel → Settings → Environment Variables):

| Name | Value |
| --- | --- |
| `ADMIN_USERNAME` | your admin username |
| `ADMIN_PASSWORD_HASH` | output of `node scripts/admin-hash.mjs` (PBKDF2-SHA256) |
| `ADMIN_SESSION_SECRET` | random string, 32+ chars (the script prints one) |

Run `node scripts/admin-hash.mjs` on your own computer, type the password when asked (hidden), and paste the two printed lines into Vercel. Redeploy afterwards. If the vars are missing, the login page says the panel is not configured. Sessions last 8 hours (HttpOnly, SameSite=Strict cookie); 5 failed attempts per IP lock sign-in for 15 minutes (best-effort on serverless).

- Admin overview (total / active students) reads Supabase with SUPABASE_SERVICE_ROLE_KEY on the server; without it the cards show a notice.

## Student status (real time)
The dashboard pings `touch_last_seen()` about once a minute; a student is Active when seen in the last 3 minutes. This needs the `profiles.last_seen_at` column and function from the `profiles_last_seen` migration (already applied to the Prostuti project).

## Answer sheets (উত্তরপত্র)
Each new MCQ/model/live paper saves its questions with the result in `exam_attempts.review` (jsonb, added by the `exam_attempts_review` migration). Only the latest 40 papers keep their sheet. CQ results have no sheet.

## Levels and subjects (admin "Level & Sub")

Two tables hold what the signup popup and the subject lists show:

- `public.levels` (`value` slug, `label`, `group_name`, `description`, `sort_order`, `active`)
- `public.level_subjects` (`level_value` → `levels.value`, `name`, `group_name`, `sort_order`; unique per level and name)

Row level security is on. Everyone may read both tables (the signup popup needs them before sign-in). There are no write policies, so only the server (service role, behind the admin login) can change them.

The project was seeded with 20 levels and 287 subjects: Class 6 to 10, SSC, HSC, Dakhil, Alim, Diploma, Degree, Honours, Masters, Medical, Engineering, University admission, BCS, Bank job, NTRCA and Primary teacher. The subject lists are a starting point based on common Bangladesh syllabi, so please review them in the admin panel. On an empty database, the "ডিফল্ট লেভেল ও বিষয় যোগ করো" button loads the same set.

Rules: a level that students use cannot be deleted (hide it with the switch instead). Hidden levels disappear from the signup popup but existing students keep them. Changes show up for students after the 5 minute cache or a reload.

## Question bank (admin "Question Bank")

`public.questions` holds MCQs: `level_value`, `subject_id` (→ `level_subjects`), `body`, `difficulty` (easy / medium / hard), `options` (jsonb array of 2–6 texts), `correct_index`, `explanation`. RLS is on with no policies, so only the server (service role, behind the admin login) can read or write. Deleting a level or subject deletes its questions. Signed-in students may read it (policy `questions_read`), because the exam is graded in the browser; visitors who are not signed in cannot. The project was seeded with the 48 starter MCQs under SSC (ICT, Physics, Chemistry, Math); delete or edit them in the admin panel.

The student "পরীক্ষা শুরু" page (MCQ practice and exam, model tests, live tests) builds every paper from this table for the chosen level. Model and live tests are generated from whatever the level holds, and appear once a level has at least 5 questions. The CQ tab and the public sign-up-free level test on the home page still use the built-in starter set.

## Plans (admin "Plans Management")

`public.plans` holds the subscription plans shown on the student Subscription page: `id`, `name`, `tagline`, `monthly` (taka), `year_months` (months billed for a year), `popular`, `active`, `features` (jsonb list), `sort_order`. Visible (`active`) plans are public to read; only the server (service role, behind the admin login) writes. Starter plans: free, pro and premium.

Rules: the `free` plan cannot be deleted, hidden or priced; only one plan carries the "most popular" ribbon; a plan with active subscribers cannot be deleted (hide it instead). Paying is still not wired up, so every student is on the free plan and the plan buttons read "শীঘ্রই চালু হচ্ছে".

## Creative questions (সৃজনশীল) — Exam Setup

Admin panel → **Exam Setup** manages `public.creative_questions`:

- Columns: `level_value` (→ `levels.value`), `subject_id` (→ `level_subjects.id`), `difficulty` (easy/medium/hard), `stem` (উদ্দীপক), `parts` (jsonb array of exactly four `{q, model}` for ক, খ, গ, ঘ; `model` is the optional model answer).
- Marks and kinds are fixed per part: ক জ্ঞানমূলক 1, খ অনুধাবনমূলক 2, গ প্রয়োগমূলক 3, ঘ উচ্চতর দক্ষতা 4 (total 10).
- RLS is on. Signed-in students can read (`creative_questions_read`); writes go only through the admin server functions with the service-role key.
- Deleting a level or subject deletes its creative questions.
- Four starter questions (ICT, Physics, Chemistry, Math) were seeded under SSC.
- Students see them in পরীক্ষা শুরু → সৃজনশীল (CQ), filtered by their chosen level, subject and difficulty. Answers are self-marked against the model answer.

## Community group chat

`public.community_messages` (`id`, `user_id` → auth.users, `author_name`, `body` 1–1000 chars, `created_at`) backs the student Community page.

- RLS is on. Every signed-in student can read; a student can insert and delete only rows with their own `user_id`.
- `author_name` is stored on the message (profiles are private), and is "শিক্ষার্থী" when the student turned off "লিডারবোর্ডে নাম দেখাও".
- The page polls every 4 seconds while it is open. There is no admin moderation screen yet; remove abusive rows from the Supabase table editor.

## Subject books (বিষয়সমূহ)

`level_subjects.book_url` (nullable, must start with http:// or https://) is the link the student's "দেখো" button opens. Set it in Admin → Level & Sub → a subject's edit dialog. Subjects without a link show "শীঘ্রই আসছে".

## Learning resources (শিক্ষা উপকরণ) — Admin → Content Management

- `public.resources`: `kind` (`oneshot` = uploaded book file, `bullet` = text points), `title`, optional `level_value` / `subject_id` (empty = every level), `description`, `body` (one point per line), `file_path` / `file_name` / `file_size`, `active`.
- Storage bucket `resources` (public read, 50 MB per file; PDF, DOCX, PPTX, PNG, JPG). The admin page asks the server for a one-time signed upload URL (admin session + service-role key) and the browser uploads straight to storage.
- RLS: signed-in students can read active rows only; all writes go through the admin server functions. Deleting a resource also deletes its file.
- Files in the bucket are readable by anyone who has the link, so do not upload anything that must stay private.

## Referral code at sign-up

The sign-up popup has an optional "রেফারেল কোড" step before the password (Skip or Next). A code must look like `PRO` + 6 letters/digits; it is saved on the new account as `user_metadata.referred_by`. The code is not checked against real accounts and no reward is paid yet.

## Challenge Room (rooms, chat, shared exam)

Tables `challenge_rooms`, `challenge_members`, `challenge_messages`, `challenge_tries` have RLS on and **no client policies**: students reach them only through `security definer` functions (`challenge_create`, `challenge_lookup`, `challenge_join`, `challenge_state`, `challenge_start`, `challenge_submit`, `challenge_send`, `challenge_leave`, `challenge_active`; `challenge_state_raw` is internal). The room password never leaves the database except to the host; five wrong passwords lock a student out of a room. A room code works only while the room is `lobby`/`running` and younger than 3 hours; dismissing it (host leaves or "রুম বন্ধ করো") stops the code at once.

- MCQ comes from `questions`, CQ from `creative_questions` (same level and subject as the host's profile). Start picks the questions once and sets a shared start time 6 seconds ahead (server clock).
- MCQ is graded in the database at submit time; correct answers are hidden from `challenge_state` until the student has submitted. CQ is self-marked per part (clamped to 0–10 per question).
- "Realtime" is polling every 1.5 seconds (members, chat, start signal). No websocket setup is needed.

## Daily Task (topics per subject)

`level_subjects.topic_count` (nullable, 1–300) is the number of topics a subject has; the admin sets it in **Level & Sub → subject → মোট টপিক সংখ্যা**. Empty means 10. The student's Daily Task page spreads the open topics over the days left before the exam (a few days are kept for revision when the exam is far away), gives weak subjects more, and plans at most 4 subjects and 12 topics a day. Weakness comes from the student's saved exam answer sheets (MCQ) and creative-question marks. Ticked-off topics are stored in the browser (`localStorage`), not in Supabase.

The first time a student opens Daily Task (and again if their level changes) a popup asks for the department (Science, Arts, Commerce …). Departments are the subject groups set in Level & Sub; groups named "সাধারণ" or "ধর্মীয়" are shared by every department. The choice is saved in the account (`user_metadata.daily_department`) with a local copy, and can be changed from the chip on the page.

Each topic ticked off in Daily Task adds a 25-minute row to `study_sessions` (subject = the subject's name, today's date); the − button removes the newest such 25-minute row for that subject and day. That is how finished topics reach the dashboard, the header streak and the Performance page, which all read `study_summary()`.

## Manage Books & Study Materials (admin)

- `/admin/books` (Manage Books): pick a level, set each subject's "Book view link" (`level_subjects.book_url`). The student বিষয়সমূহ page shows it as the **দেখো** button.
- `/admin/materials` (Study Materials): *One Shot Boi* = file upload and/or Book view link (`resources.link_url`, added by migration `resources_link_url`); *Bullet Points* = Heading/Name + Description (one point per line). Both appear on the student শিক্ষা উপকরণ page.

## Community Feed

- Tables `feed_posts`, `feed_likes`, `feed_comments` (RLS on, no client policies) with security-definer RPCs `feed_list`, `feed_post`, `feed_delete`, `feed_like`, `feed_comments`, `feed_comment`, `feed_comment_delete`.
- Public storage bucket `feed` (images only, 5 MB); students may upload/delete only inside their own `<user id>/` folder. Photos are shrunk in the browser (long side 1600 px) before upload; up to 4 per post.
- The community page has two tabs: **ফিড** (posts) and **কমিউনিটি** (the existing group chat).

## Balance & withdrawals

- Tables `wallets` (one balance per student) and `withdraw_requests` (RLS on, no client policies). Student RPCs: `wallet_get`, `withdraw_request` (deducts the balance atomically, min ৳50, bKash/Nagad, 11-digit number), `withdraw_mine`.
- Admin page `/admin/withdrawals` lists all requests; `withdraw_decide` (service role only) approves or rejects. Rejecting returns the amount to the student's balance.
- Nothing credits a balance yet (referral rewards/earnings are not built). To test, add a balance in SQL: `insert into wallets (user_id, balance) values ('<user id>', 500) on conflict (user_id) do update set balance = 500;`

## Customer Support & footer contact

- Table `site_settings` (RLS on, no client policies; keys `support_whatsapp`, `footer_address`, `footer_email`, `footer_phone`). Everyone can read through the `site_contact()` function; only the admin panel (service role) writes.
- Admin → Customer Support: the WhatsApp URL feeds the student "সাপোর্ট" page button; address/email/phone replace the defaults in the homepage footer's "যোগাযোগ" column.

## Paid / Free students (admin overview)

A student is **paid** while their `subscriptions` row is `active`, on a plan other than `free`, and not past `current_period_end`; everyone else (including every new account) is **free**. Nothing writes subscriptions yet — payment is not wired up — so for now paid stays 0 until a row is added by server code.
