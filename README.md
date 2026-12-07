# ISMD Student Hub

A web app for ISMD students and staff, in Mongolian first with English as the second language. It covers news and the Deadline Radar, opportunities, ABSD positions and micro-projects, portfolio and CV, seminars with QR attendance and certificates, mentoring, the faculty directory with moderated anonymous feedback, career and talent requests, Ногоон найз (one plant per student), wellbeing, tickets, thesis and internships, clubs and community, and the admin dashboard.

Built with Vite, React 19, TypeScript (strict), Tailwind v4 and Supabase. The app can be installed as a PWA. Times are shown in Asia/Ulaanbaatar.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check (tsc) + production build into dist/
```

With no `.env`, the app runs in **local demo mode**: all data lives in the browser (localStorage) and is seeded from `src/data/seed.ts`. To start over, clear the site data.

### Demo accounts

All demo accounts use the password `demo1234`.

| Role | Email |
|---|---|
| Student | demo.student@ufe.edu.mn |
| Teacher | demo.teacher@ufe.edu.mn |
| Head of department | demo.head@ufe.edu.mn |
| Admin | demo.admin@ufe.edu.mn |
| Organisation (partner) | demo.org@ufe.edu.mn |
| Alumni / mentor | demo.alumni@ufe.edu.mn |
| Counsellor | demo.counselor@ufe.edu.mn |

While `VITE_DEMO_MODE` is not `false`, a role switcher appears in the top bar. Set `VITE_DEMO_MODE=false` in production: this hides the switcher and the demo banner. All sample people, organisations and numbers are fictional and flagged `is_demo` / `is_sample`.

## Supabase mode

1. Create a Supabase project. Note that the free plan allows only 2 active projects; creating the ISMD-HACKATON project from this session was blocked by that limit.
2. Apply the migrations from `supabase/migrations/`, either with `supabase link` then `supabase db push`, or by pasting the files into the SQL editor in order:
   - `…_schema.sql`: 51 tables, constraints, `updated_at` triggers, and the new-user trigger.
   - `…_security.sql`: RLS on every table, role helpers, guard triggers for the business rules, masking views, and RPCs.
   - `…_realtime.sql`: the realtime publication.
3. Optionally load demo data with `supabase db reset`, or by pasting `supabase/seed.sql` into the SQL editor. Use **development or staging only**: it creates the seven demo logins above. If you change `src/data/seed.ts`, run `npm run seed:sql` to regenerate the file.
4. Copy `.env.example` to `.env` and set:
   ```
   VITE_DATA_MODE=supabase
   VITE_SUPABASE_URL=https://<project>.supabase.co
   VITE_SUPABASE_ANON_KEY=<anon / publishable key>
   VITE_DEMO_MODE=false
   ```
5. In Supabase Auth, restrict sign-ups to the school domain, or invite users.

### How the database protects data

- **Access rules live in the database.** Row-level security plus guard triggers decide every read and write; the client never filters for security. Examples:
  - at most 2 ABSD applications per student;
  - a 20-hour watering cooldown;
  - seminar capacity, waitlist and check-in code;
  - a teacher may only reply to feedback.
- **Private columns are hidden behind views.** Profiles, seminars, course feedback, mood check-ins and bookings are read through `*_directory` views:
  - each view hides emails, attendance codes and anonymous authors from people who may not see them;
  - secrets sit in side tables, which are never published to realtime.
- **Anonymous questions and tickets are reached by receipt code only,** through RPCs.
- **The checks were tested.** The migrations, the seed and 32 RLS and business-rule checks were run on Postgres 17 (PGlite) with a Supabase auth stub, and all passed.
- **Expect advisor warnings.** Supabase's security advisor will flag the security-definer views. That is intentional: the views do the masking.

## Deploy (Vercel)

`vercel.json` provides the SPA rewrite and makes sure the service worker is never cached. Build command: `npm run build`. Output directory: `dist`. Add the four `VITE_*` variables in the Vercel project settings.

## Assumptions

- The ISMD logo: no official logo file was supplied, so the app shows a plain text "ISMD" placeholder, and none was generated. Put the official file at `public/assets/ismd-logo.svg` (or `.png`). The `Logo` component picks it up automatically; also replace `public/favicon.svg` and the `icon-*.png` files.
- The AI chatbot (FR-81) is not built. There is no fake AI: opportunity matching and talent suggestions use transparent rules (`src/lib/match.ts`), and moderation uses a word list (`src/lib/moderation.ts`).
- Statistics are computed from stored data; nothing is hardcoded.

## Known limitations

- Uploaded files are stored as data URLs in table rows, capped at 20 MB with a fixed list of allowed types. They are not in Supabase Storage, and there is no virus scan.
- Telegram, Messenger and email delivery are not connected. Notifications are in-app; the settings for those channels are saved for later.
- Deleting an auth user needs the service role. In-app "delete my data" removes the profile data.
- The public landing-page crowd does not update in realtime for visitors who are not signed in.
- Offline use: the service worker caches the app shell and static files. In local mode the data is already in the browser; in Supabase mode, offline reads show only what is still in memory.

## Project layout

```
src/components/ui/    crowd hero, doodle footer, buttons, cards, forms
src/components/       character creator, plant art, app shell
src/data/             store (local + Supabase backends), auth, seed, actions/*
src/pages/public/     landing, about, join (6-step onboarding), login, verify, plant QR, public profile
src/pages/app/        dashboard and modules (radar, projects, seminars, …, admin)
src/pages/modules/    news, opportunities, community, clubs
supabase/             migrations + generated seed.sql
public/               manifest, service worker, icons
```
