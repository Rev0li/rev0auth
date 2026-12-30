# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

rev0auth is an authentication platform with RBAC. The migration to SvelteKit is
complete: the **SvelteKit frontend serves the whole site** (portal, members,
admin, signup) with one BetterAuth session for everyone; the admin console
additionally requires a security key. The Rust backend (`crates/`) has been
removed (Phase 4). Services sit behind the portal gate (Caddy forward_auth), see `docs/connexion.md`.

- `frontend/` — SvelteKit (adapter-node, port 4173 in prod, 5173 in dev): all
  pages + API endpoints, Drizzle + PostgreSQL, BetterAuth (`ba_*` tables: the
  single user model and its sessions)

The old Rust crates (`crates/api`, `crates/web`) remain in git history for
reference; they are no longer in the working tree, build, or deployment.

Migration docs: `docs/migration-svelte-betterauth.md` (plan + reprise),
`docs/migration-tests-todo.md` (handoff tests, rewritten each task).

## Commands

```bash
# Frontend (the actual site)
cd frontend
npm run dev                            # Dev server (port 5173)
npm run check                          # svelte-check (expected: 0 errors)
npm test                               # vitest

# Database
export DATABASE_URL='postgres://postgres:postgres@localhost:5432/rev0auth'
# Schema = Drizzle migrations in frontend/drizzle/, applied at startup by
# migrateDb() (hooks.server.ts). PostgreSQL via `docker compose up -d postgres`.
npm run db:generate -- --name <change>  # new migration after editing db/*schema.ts
npx drizzle-kit generate --custom --name <x>  # hand-written data migration

# Admin console: admin role + one-time code to register a security key (15 min)
make admin-setup PSEUDO=<pseudo>       # docker compose exec frontend node scripts/admin-setup.mjs
node --env-file=.env scripts/admin-setup.mjs <pseudo>  # same, outside Docker
```

## Environment

Copy `.env.example` to `.env`. Required variables:
- `BETTER_AUTH_SECRET` — min 32-byte secret for BetterAuth sessions (signs the
  session cookie: changing it logs everyone out). Formerly `AUTH_JWT_SECRET`,
  renamed with the same value in prod (AUTH-09)
- `SONGSURF_URL` — public SongSurf address (https://songsurf.…), behind the portal gate
- `DATABASE_URL` — PostgreSQL connection string
- `PORT` — frontend port (4173 in prod compose, 5173 in dev)
- `ORIGIN` — public origin for the SvelteKit frontend (default https://rev0li.duckdns.org in compose);
  its hostname is the RP ID of the admin security keys
- `ADMIN_ORIGIN` — origin of the admin console (AUTH-11, e.g. https://admin.rev0li.duckdns.org),
  a subdomain of ORIGIN served by the same app, reachable through Tailscale only
  (Caddy); also the WebAuthn origin. Empty (dev) = console under ORIGIN's `/japprends`
- `JELLYFIN_API_KEY` — optional, created in Jellyfin: last use and errors on the console home (AUTH-40). Server side only
- `SONGSURF_EVENTS_SECRET` — shared secret authenticating activity events pushed by the NAS to `POST /japprends/api/songsurf-events` (SvelteKit frontend). Must be byte-identical to `SongSurf/SongSurf/.secrets`. Events land in the `songsurf_events` table, displayed on `/japprends/songsurf-journal` (downloads feed `/japprends/songsurf-activity`).

## Architecture

### SongSurf behind the gate (AUTH-09)

No more JWT handoff: SongSurf sits behind the portal gate (Caddy forward_auth →
`/auth/verify?service=songsurf`), so the member and admin buttons are plain links
to `SONGSURF_URL`. The history import that reads SongSurf's download log
(`/japprends/songsurf-activity/import`) calls it server-side
with the admin's own session cookie (`fetchSongsurfDlLogs` in `songsurf.ts`,
session cookie only, https on the portal domain only).
`/japprends/songsurf-activity` = per-member taste profiles (artists ranked,
albums, latest albums), built by the pure `lib/songsurf-taste.ts` from the
`download_success` rows **stored in the portal DB** (`lib/server/songsurf-history.ts`):
readable even when the NAS / Watcher / SongSurf are down, never a live pull.
History from before the NAS push existed is imported once by the admin button
(`POST /japprends/songsurf-activity/import` → SongSurf `dl-logs?limit=all`,
rows marked `source = 'songsurf-log'`, only before the first pushed event, no
duplicates on rerun: `lib/server/songsurf-import.ts`). Failures and
ZIP exports: `/japprends/songsurf-journal`, which also shows **who is online**:
`lib/server/presence.ts`, in memory only (reset on deploy), touched by
`hooks.server.ts` on every request of a member session (place = gated service
for `/auth/verify`, `console`, or `portail`) plus a 60 s heartbeat from
`AppNav` (`POST /auth/ping`, also served on the console host); online = active
in the last 5 min.
**Last activity** (AUTH-35) is something else: `ba_users.last_active_at`, kept in the
DB, written by `lib/server/activity.ts` (at most once a minute per member) for
real use of the portal or console only (never the gate, the heartbeat or
avatars), shown on the member cards of the console.

### Account menu and media requests

- **Account dialogs** (AUTH-36): `lib/AccountDialog.svelte`, opened by the menu of
  `AppNav` (portal and console): password, avatar, account deletion.
- **Media requests** (AUTH-38): members ask for films, series or help on `/home/friend`
  (`/members/requests`), everyone sees the list without names; the admin marks them
  done or removes them in the console tab Demandes (`/japprends/requests/[id]`).
  Table `media_requests`, `lib/server/requests.ts`.

### Frontend (`frontend/src/`)

```
hooks.server.ts            — resolves locals.memberSession (BetterAuth ba_sessions)
                             and locals.adminSession (admin role + security key
                             validated in that session)
lib/server/
  auth-v2.ts               — BetterAuth instance (ba_* tables, username plugin,
                             custom Argon2 password hash/verify)
  users.ts                 — the single user model (ba_users): lookups, create,
                             update, password, sessions, delete, avatars
  auth.ts                  — Argon2 helpers, random tokens
  admin-passkey.ts         — admin security keys (WebAuthn, @simplewebauthn),
                             setup codes, session elevation
  songsurf.ts              — SongSurf address + admin calls through the gate
  console-host.ts          — which host shows what: console only on ADMIN_ORIGIN
                             (404 on the public portal), absolute console/portal URLs
  forward-auth.ts          — service gate rules (access per service, safe
                             return URL) for /auth/verify
  audit.ts / ratelimit.ts / songsurf-events.ts
  db/                      — Drizzle schema (web_*, user_avatars, admin_passkeys)
                             + auth-schema (ba_*, incl. business fields),
                             migrateDb() applies frontend/drizzle/ at startup
routes/
  +page.svelte             — member login (POST /auth/password-check)
  signup/                  — invite-based signup
  home/friend/             — member space, one page: what is online, media
                             requests (AUTH-38) and useful links; the account lives in the bar menu
  members/*                — its endpoints (password, avatar, account, requests)
  japprends/*              — admin (home = are my projects up, login = security key, dashboard, audit,
                             songsurf pages, passkey/* endpoints); +layout =
                             console shell (shared bar AppNav, then the console
                             tabs under it), hidden on /japprends/login
  portal/+server.ts        — 301 → / (legacy watcher login URL)
scripts/
  admin-setup.mjs          — admin role + one-time setup code (creates the
                             account with a temporary password if missing)
```

**Sessions**: one BetterAuth session (`better-auth.session_token`, 24h) for
everyone. In https the cookie is set on the ORIGIN hostname as `Domain`, so it
reaches every subdomain (`songsurf.`, `jellyfin.`…) for forward_auth; Caddy
strips it (`sans_cookie_portail` in `infra/caddy/Caddyfile.template`) before
proxying to those services. In dev it stays host-only. Admin console = member with role `admin` + a security key (WebAuthn)
validated in that same session: `ba_sessions.admin_verified_at`, valid 12h, gone
with logout/expiry. Key-only sign-in on the console host (AUTH-21,
`/japprends/passkey/signin-*`): the key identifies the admin, user verification
(key PIN) required, then the server-only BetterAuth endpoint
`createAdminKeySession` opens an already validated session. First key (or lost key): one-time setup code from
`scripts/admin-setup.mjs`; extra keys from an already validated session
(dashboard › Sécurité). Not the BetterAuth passkey plugin: its own tables and
flows; here the same keys serve as second factor (password session) or as
sign-in with PIN (console host).

**Route groups**:
- Public: `/`, `/signup`, `/portal` (redirect)
- Service gate: `/auth/verify?service=songsurf|jellyfin`, called by Caddy
  `forward_auth` (snippet `porte_portail`) before each request to a service
  subdomain: 204 + `X-User-Id/Name/Role` for any member (invite-only, every
  member gets every service, AUTH-18), 302 to `/?redirect=<url>` for a
  navigation without session, 401 for API calls (`lib/server/forward-auth.ts`)
- Admin console host (AUTH-11): with `ADMIN_ORIGIN` set, every `/japprends/*`
  is 404 on the public portal (except `/japprends/api/songsurf-events`, the NAS
  push) and served only on the console host; there, `/` → `/japprends/login`,
  the member space (`/home/friend`, `/members/*`) is served too (AUTH-29: the
  admin switches spaces without leaving the site), other paths → the public
  portal (`hooks.server.ts` + `console-host.ts`; Caddy blocks the same on its
  side). Links to the console go through `consoleUrl()` / `consoleEntryUrl()`.
- Page transitions (AUTH-29): same-site navigations use the View Transitions
  API (`onNavigate` in `routes/+layout.svelte`; console hash tabs in
  `japprends/+layout.svelte`), the top bar keeps its own
  `view-transition-name`. To another address (console, SongSurf): the page
  fades out (`html.page-leaving`, `AppNav`) and fades in on load (`app.css`).
  All off with `prefers-reduced-motion`.
- Admin role, key not yet validated: `/japprends/login`, `/japprends/passkey/{auth,register}-*`
- Admin-protected (role + validated key): every other `/japprends/*`
- Member-protected: `/home/friend`, `/members/*`

## Shared bar with SongSurf (AUTH-33)

Two separate apps that must look like one site. The bar (`lib/AppNav.svelte`:
Mon espace | SongSurf, theme, account menu) is the MyCss showcase markup; SongSurf
has the same one (`shell/TopBar.svelte`): **change both together**, and change
its look in MyCss only.
- Theme: cookie `rv_theme` (`dark` / `light`) on the portal domain, readable by
  the subdomains (localStorage is not). Set by both apps, read before paint.
- SongSurf's account menu links back to `/home/friend`: `#compte` (opens the
  menu), `#mot-de-passe` / `#avatar` / `#supprimer` (open that dialog, AUTH-36),
  `#console` (admin → console address), `#deconnexion` (logs out). The session and
  the console address stay known by the portal only.

## Styles (AUTH-14, AUTH-33)

- Single source: MyCss, pinned in `frontend/src/app.html` (`@v1.9.0`: tokens, base,
  components; keep the same version as SongSurf). Use its `.rv-*` components
  (`rv-pill`, `rv-win`, `rv-field`, `rv-msg`, `rv-seg`…): no home-made button, card
  or field. A missing component is added to MyCss, not here. Page styles = layout
  only, with `--rv-*` tokens: no hex colors. Text in a color = the `-ink` variant,
  text on a fill = `--rv-on-accent`.
- Theme: cookie `rv_theme`, else the system preference; `data-theme` on `<html>` (set
  before paint by `app.html`, toggled by `ThemeToggle`). Not the `sobre` mode.
- Fonts: Schibsted Grotesk, Pixelify Sans, JetBrains Mono (Google Fonts, `app.html`).

## Key Design Notes

- One user model: `ba_users` = BetterAuth identity + business fields (active,
  approved), declared as
  `additionalFields` (`input: false`) so `getSession` returns them. Pseudo:
  `username` = LOWER(pseudo) (login, unique), `name`/`displayUsername` = exact
  pseudo. Password = credential row in `ba_accounts`. Avatars in `user_avatars`
  (kept out of `ba_users` so sessions don't load image bytes). Go through
  `lib/server/users.ts`. The former `web_users` table was merged by migrations
  0004–0006.
- Passwords are hashed with Argon2 (custom hash/verify wired into BetterAuth in
  `auth-v2.ts`; scrypt fallback for legacy hashes).
- BetterAuth is only called server-side (`auth.api.*`): there is no public
  `/api/auth/*` route and direct sign-up is disabled — accounts are created
  server-side only (invite signup, `scripts/admin-setup.mjs`); the console adds
  people by invitation only (Membres tab, AUTH-12: members and pending invites
  as cards, invite create/delete audited). Role change from the member sheet
  (AUTH-27): Membre / Modérateur / Admin via `PUT /japprends/users/[pseudo]`,
  audited; admin needs a confirmation (immediate in gated services, console
  only once a security key is registered). An admin can neither change their
  own role/active flag nor delete their own account (409, from the console and
  from `/members/account`), so one admin always remains. `mod` has no extra rights yet (future whiteboard).
- Member identity = BetterAuth `user.id` (`locals.memberSession.userId`); the
  pseudo shown is `user.name`, set server-side only (no route lets a client
  change it). Only an active account gets a member session.
- Password change (`/members/password`) goes through `auth.api.changePassword`
  and revokes the other sessions; an admin reset/removal revokes all of them.
- Role hierarchy: `guest < member < mod < admin`.
- `make test` runs `npm run check` + `vitest`.
- Access control is tested route × role in
  `lib/server/__tests__/routes-access.test.ts` (no DB: any DB/BetterAuth call
  means the guard was passed) and `hooks.test.ts` (session → locals). A new
  server route must be added to its `MATRIX`, or the coverage test fails.
- Migrations: never edit an applied migration; `0000_baseline` is idempotent so
  databases created by the former `initDb()` converge without data loss.
