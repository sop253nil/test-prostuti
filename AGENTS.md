<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Brand artwork is the owner's cut-out PNGs in `public/brand` (paths in `BRAND`, `src/components/BrandMark.tsx`): wordmark on the landing page, icon via `BrandMark` at the top left of /auth and the dashboard; render both theme copies and let the `.brand-light`/`.brand-dark` CSS swap them. The favicon follows the page theme through `THEME_BOOT_SCRIPT`/`syncFavicon` in `theme.ts`.
- Owner artwork hosted on Lovable's asset path (`/__l5e/…`) renders through `ArtImage`, which falls back to a matching icon when the file cannot load.
- Preserve the supplied Bengali landing-page markup in `src/components/prostuti/page.html` and its styles in `src/styles.css`; the reference design must not drift.
- Keep browser enhancements in the lifecycle-managed `initialize.ts` module; disconnect observers, cancel frames, and remove listeners on teardown to prevent repeat initialization leaks.
- Render source content on the server and enhance it after hydration; no runtime HTML fetching or script evaluation is needed.
- Animate transforms and opacity, pause offscreen/hidden-page animations, and respect reduced motion; the page must stay lightweight on phones.
- The app-download control must not imply a working download until a real destination is supplied.
- Accounts sign in with a mobile number mapped to a synthetic email (`phoneToEmail` in `src/lib/account.ts`) or with Google or Apple (equal-width buttons, Apple logo only from the official files in `src/assets/apple`, per Apple's button guidelines); phone accounts are created server-side already confirmed because the number has no inbox.
- A profile without `level` and `institution` (`isProfileComplete`) is a new Google/Apple account: `/auth` and the `_authenticated` gate both send it to the password-less `SignupDialog`, saved by `completeProfile`, so no signed-in page ever sees a half-made profile.
- `profiles.phone`, `level` and `institution` are written only by server code (`account.server.ts`); browsers get SELECT-own only, so a number cannot be claimed or changed client-side.
- Auth, popup and dashboard styles are plain `au-`/`db-` classes in `src/styles.css` on the landing page's CSS variables, so both themes match the landing page.
- Every signed-in page renders inside `DashboardShell` from `_authenticated/route.tsx`; sidebar pages other than the home are one list in `src/lib/dashboard-nav.ts` served by `dashboard_.$section.tsx`, so the menu and the routes cannot drift.
- Inside `.db`, use `div role="main"`/`role="navigation"` instead of `<main>`/`<nav>`: the landing page styles those bare elements globally.
- Study time lives in `study_sessions` (browser reads/inserts/deletes own rows under RLS); totals come from the `study_summary()` SQL function, never from summing fetched rows, and the pure date/streak maths stays in `src/lib/study.ts` with tests.
- The AI tutor streams plain text from `POST /api/tutor`, which verifies the bearer session itself; the conversation is kept in the browser only and sent whole with each question.
- Light/dark is one saved choice (`prostuti-theme`) shared by every page; pages outside the landing page switch it only through `toggleTheme` in `src/components/prostuti/theme.ts`.
- Dashboard background graphics are CSS gradients and one inline SVG in `.db-bg`, animated with transforms only (no blur filters, no images) so phones stay smooth.
- Dashboard top-right actions show the real study streak, a zero-points state, an empty notification panel and the shared theme toggle; do not invent points or notification records.
- The bottom profile card uses the supplied boy/girl CDN avatars in `ProfileAvatar.tsx`: alternate every 5 seconds, offer visible pause/play, and never auto-start under reduced motion.
- Sidebar, phone-bar and tutor icons are the owner's artwork with the background removed, stored as transparent PNGs in `src/assets/nav` and imported by `nav-icons.ts`; dark theme adds a light `drop-shadow` so dark outlines stay visible.
- The AI tutor lives only in `TutorFab` (dashboard home), kept mounted and `inert` while closed so closing it does not lose the conversation.
- `html` and `body` use `overflow-x: clip`, never `hidden`: `hidden` turns `body` into a scroll container and breaks the sticky sidebar and top bar.
- Dashboard charts (week bars, subject donut, summary facts) are CSS drawn from `study_summary()` data only; no chart library and no invented figures.
- Below 960px the sidebar is hidden and `.db-tabs` (glass bottom bar, icons only, water-drop indicator positioned by `--tab`) is the navigation; pages it does not list plus sign-out are reached from the `.db-more` list on the profile page, so nothing is unreachable on phones.
- Menu artwork URLs live in `src/components/dashboard/nav-icons.ts` and sign-out in `useSignOut`, shared by the shell and the profile page so they cannot drift.
- More-page presentation lives in `MorePage.tsx`, separate from the sidebar navigation; unavailable option actions show an explicit notice rather than imply a completed action.
- Binding Google/Apple to an account is app-level (`account_links`, server-written): Cloud's own identity linking is off. The bound login stays an empty account; `/auth` swaps it for its owner (`resolveLinkedAccount`).
- Picking a login to bind calls the broker directly (`account-link.ts`), since the `lovable` wrapper replaces the session; the full-page flow returns to public `/link`, which restores the student first.
- More sub-pages live at `/dashboard/more/$page` (`MORE_PAGES`), from the owner's HTML: classes prefixed `mp-`, colour variables scoped to `.mp`, so nothing collides with landing-page classes; sheets and toasts portal to `body`.
- Personal info, photo, password change and account deletion go through server functions in `account.functions.ts`; a phone account's number is its login, so the auth email moves with it.
- Profile photos: private `avatars` bucket, `<uid>/avatar.jpg`, server-written; `profiles.photo_updated_at` marks that one exists.
- Theme, text size and page language are device choices (`theme.ts`, `src/lib/prefs.ts`); notification choices are per student in `user_settings` under RLS.
- `SUPPORT_WHATSAPP` (`src/lib/support.ts`) stays empty until the owner supplies it; the button then shows a notice.

