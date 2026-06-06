# Worker Bee Module Registry

> Pre-debugged functional units. Copy in, wire env vars, ship.
> Every module has run in production on at least one project before entering this registry.

---

## How to Use

```bash
# List all modules
bash ~/worker-bee/wba-module.sh list

# Add a module to a project
bash ~/worker-bee/wba-module.sh add supabase-client-server-split /Users/drive/my-new-project

# Get wiring steps for a module
bash ~/worker-bee/wba-module.sh info auth-multitier
```

---

## Module Catalog

### Auth & Sessions

| Module | Description | Env Vars | Source Project |
|---|---|---|---|
| `supabase-client-server-split` | Three-tier Supabase init: service role (server-only, bypasses RLS), anon key (browser-safe), SSR session client. Never cross the streams. | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | jrs-auto-repair |
| `cookie-admin-auth` | Password-based admin login with httpOnly secure cookie. Timing-safe comparison. No Supabase required — standalone secret-based auth. | `ADMIN_SECRET` | jrs-auto-repair |
| `auth-multitier` | Admin / vendor / user / demo multi-role auth via Supabase. Separate login routes per role, middleware gating, session scoping. Demo mode = read-only preview without credentials. | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_SECRET` | salvorias-marketplace |

### AI & Agents

| Module | Description | Env Vars | Source Project |
|---|---|---|---|
| `claude-chat-api` | Streaming chat endpoint powered by Claude Haiku. History windowing (last 10 msgs), message length cap, system prompt caching, graceful error handling. | `ANTHROPIC_API_KEY` | jrs-auto-repair |
| `council-of-5` | 5 parallel AI reviewers (Strategist, Wordsmith, Client Advocate, Closer, Risk Officer) running Claude Haiku simultaneously. Returns consensus (pass/flag/block), avg score, and per-reviewer insights + suggestions. Pre-send gate for any outgoing content. | none (uses `claude` CLI) | maxwell |
| `demo-outreach-pipeline` | Full cold-outreach pipeline: Haiku drafts personalized email → Council of 5 reviews → preview sent to operator inbox → one-tap send via Resend. Saves pending drafts to JSON files. Idempotency on send (already-sent guard). | `RESEND_API_KEY`, `TOBY_EMAIL`, `MAXWELL_INTERNAL_SECRET` | maxwell |

### Email & Communication

| Module | Description | Env Vars | Source Project |
|---|---|---|---|
| `resend-email` | Resend wrapper with HTML templates for invoices, notifications, transactional email. HTML-escaped user content. Works from any server action or API route. | `RESEND_API_KEY`, `FROM_EMAIL` | jrs-auto-repair |

### Billing & Payments

| Module | Description | Env Vars | Source Project |
|---|---|---|---|
| `invoice-calc-engine` | Pure TS functions for invoice math: line totals, subtotal, tax, grand total. Cents rounding. Includes Vitest test suite. Zero dependencies. | none | jrs-auto-repair |
| `react-pdf-invoice` | PDF invoice generation via @react-pdf/renderer. Streams application/pdf. Dual auth: admin session cookie OR public_token query param for client-facing links. | `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | jrs-auto-repair |

### SEO & Content

| Module | Description | Env Vars | Source Project |
|---|---|---|---|
| `nextjs-seo-metadata` | Factory for Next.js Metadata objects with OpenGraph, Twitter cards, canonical URLs. One call per page.tsx. Zero config beyond title + description. | none | climb-france |

### Analytics & Monitoring

| Module | Description | Env Vars | Source Project |
|---|---|---|---|
| `ga4-service-account` | Fetch GA4 analytics (sessions, users, pageviews, top pages) via Google service account JWT. No OAuth flow. Returns structured data for dashboards. | `GOOGLE_SA_KEY`, `GA4_PROPERTY_ID` | manage-worker-bee |
| `site-monitor-cron` | 30-minute polling cron that checks for new pending site actions and iMessages the operator when new items arrive. Edge-triggered — only fires on new arrivals, not all pending. AppleScript argv-based to prevent injection. | none | maxwell |

### Database & Storage

| Module | Description | Env Vars | Source Project |
|---|---|---|---|
| `supabase-rls-starter` | Standard RLS policy templates for common patterns: user-owns-row, admin-bypass, public-read, vendor-scoped. SQL migration files ready to apply. | `SUPABASE_SERVICE_ROLE_KEY` | salvorias-marketplace |

### Security

| Module | Description | Env Vars | Source Project |
|---|---|---|---|
| `upstash-ratelimit` | Two-tier rate limiting via Upstash Redis: 30 req/60s reads (IP), 10 req/60s writes (user ID). Dev-safe no-op when env vars are placeholders. | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | salvorias-marketplace |

### PWA & Mobile

| Module | Description | Env Vars | Source Project |
|---|---|---|---|
| `pwa-manifest` | Complete PWA setup: manifest.json, service worker with offline fallback, iOS splash screens, and all icon sizes (192, 512, maskable). Add-to-homescreen ready. | none | silver-creek-logistics |

### i18n & Localization

| Module | Description | Env Vars | Source Project |
|---|---|---|---|
| `i18n-dot-notation` | Lightweight i18n: load locale JSON, resolve dot-notation keys (login.welcome), variable interpolation ({name}). Falls back to English, returns key if missing. | none | lms-vericore |

### Config

| Module | Description | Env Vars | Source Project |
|---|---|---|---|
| `shop-config` | Single source of truth for business metadata (name, phone, address, hours, services, colors). File-based override support. Prevents fs from leaking into client bundle. | none | jrs-auto-repair |

---

## Wiring Reference

Quick wiring steps for the most-used modules. Run `wba-module.sh info <slug>` for the full list.

### supabase-client-server-split
1. Copy `src/` → `lib/supabase/` in your project
2. Add 3 env vars to `.env.local`
3. Server Components → import from `lib/supabase/server.ts` only
4. Client Components → import from `lib/supabase/client.ts` only
5. API routes → import from `lib/supabase/admin.ts` only — NEVER in client bundle

### cookie-admin-auth
1. Copy `src/adminAuth.ts` → `lib/adminAuth.ts`
2. Copy `src/auth-route.ts` → `app/api/auth/route.ts`
3. Set `ADMIN_SECRET` in `.env.local`
4. Add middleware to protect `/admin/*` routes
5. Login page POSTs to `/api/auth` with `{ password }`

### auth-multitier
1. Copy `lib/supabase/` (3-tier split), `middleware.ts`, `app/(admin)/login`, `app/(vendor)/login`
2. Set all 4 env vars
3. Add role column to users table: `role IN ('admin','vendor','user','demo')`
4. Update `ADMIN_ROUTES` and `VENDOR_ROUTES` arrays in `middleware.ts`
5. Admin uses cookie session — portal uses Supabase JWT — never mix

### claude-chat-api
1. Copy `src/route.ts` → `app/api/chat/route.ts`
2. Set `ANTHROPIC_API_KEY` in `.env.local`
3. Edit `SYSTEM_PROMPT` constant to match your business context
4. Frontend: POST `{ messages: [] }` to `/api/chat`, stream with `ReadableStream`

### council-of-5
1. Requires `claude` CLI installed and authenticated (`claude -p` works)
2. Copy the `COUNCIL_MEMBERS` array, `parseCouncilResponse()`, and POST `/council/review` handler
3. POST `{content, type, context}` to `/council/review`
4. Returns `{consensus: pass|flag|block, avg_score, reviews:[{id,name,verdict,score,insight,suggestion}]}`

### demo-outreach-pipeline
1. Copy `OUTREACH_DIR` setup, `sendViaResend()`, `draftOutreachEmail()`, and the 3 endpoints
2. Set env vars in `.env`
3. Create outreach directory: `mkdir -p ~/maxwell/demo-outreach`
4. POST `/demo/compose {business, ownerEmail, demoUrl, ownerName?, notes?}`
5. GET `/demo/pending` to list drafts, POST `/demo/send/:id` to fire the email

### resend-email
1. Copy `src/email.ts` → `app/actions/email.ts` or `lib/email.ts`
2. Set `RESEND_API_KEY` and `FROM_EMAIL` in `.env.local`
3. Verify your sending domain in the Resend dashboard before go-live
4. Call `sendEmail({ to, subject, html, text })` from server actions

### invoice-calc-engine
1. Copy `src/calculate.ts` → `lib/invoices/calculate.ts`
2. Copy `src/calculate.test.ts` if you want tests
3. `npm install -D vitest` (tests only)
4. Import `calculateInvoice({ lineItems, taxRate })` — returns `{ subtotal, tax, total }`

### react-pdf-invoice
1. `npm install @react-pdf/renderer`
2. Copy `src/` → `app/api/invoice-pdf/[id]/route.ts`
3. Customize `InvoiceDocument` component with your branding/fields
4. Add `public_token` column (uuid) to invoices table in Supabase
5. Client link: `/api/invoice-pdf/{id}?token={public_token}`

### nextjs-seo-metadata
1. Copy `src/seo.ts` → `lib/seo.ts`
2. Update `BASE_URL` constant to your domain
3. In `page.tsx`: `export const metadata = generateMetadata({ title, description, path, image })`

### ga4-service-account
1. Create Google Cloud service account with GA4 Viewer role
2. Download JSON key — set `GOOGLE_SA_KEY=<full JSON as single-line string>`
3. Set `GA4_PROPERTY_ID=properties/XXXXXXXXX` (from GA4 admin)
4. Copy `src/ga4.ts` → `lib/ga4.ts`
5. Call `getGA4Stats({ startDate, endDate })` from any server action

### site-monitor-cron
1. Copy `_lastKnownPendingIds`, `pollSiteActions()`, and `setInterval` call
2. Replace `SITE_ACTION_REGISTRY` with your data sources
3. Update the osascript buddy handle to your iMessage address
4. Call `pollSiteActions()` once on startup to prime known-set (no message sent on first run)

### supabase-rls-starter
1. Apply `supabase/migrations/001_rls_policies.sql` to your project
2. Adjust table names in the policy SQL
3. Test with: `supabase db query --linked "SELECT * FROM <table>"` (anon key should be blocked)

### upstash-ratelimit
1. `npm install @upstash/ratelimit @upstash/redis`
2. Create Upstash Redis DB at upstash.com — free tier sufficient
3. Copy `src/rate-limit.ts` → `lib/rate-limit.ts`
4. In API routes: `const { success } = await ratelimit.read.limit(ip)`
5. Return 429 if `!success`

### pwa-manifest
1. Copy `public/manifest.json`, `public/sw.js`, and `public/icons/`
2. Update `manifest.json`: `name`, `short_name`, `theme_color`, `background_color`
3. In `layout.tsx`: `<link rel="manifest" href="/manifest.json">`
4. Generate icons: `node scripts/gen-icons.js` (or use realfavicongenerator.net)

### i18n-dot-notation
1. Copy `src/translations.ts` → `lib/i18n/translations.ts`
2. Create `lib/i18n/locales/en.json` and `es.json` with your strings
3. `const t = getTranslator(locale); t('login.welcome', { name: 'Toby' })`

### shop-config
1. Copy `lib/shopInfo.ts` and `lib/getShopConfig.ts`
2. Edit `shopInfo.ts` with your business details
3. Import `getShopConfig()` in Server Components for dynamic override support
4. Import `shopInfo` directly in Client Components (no fs dependency)

---

## Known Issues Fixed (per module)

| Module | Bugs Already Solved |
|---|---|
| `supabase-client-server-split` | Lazy proxy init prevents build-time crashes when env vars missing; service role key path convention keeps it out of client bundle |
| `cookie-admin-auth` | `crypto.timingSafeEqual` prevents timing-based user enumeration; httpOnly + SameSite=Strict + Secure flags on cookie |
| `auth-multitier` | Middleware prefix gating blocks vendor routes unless role=vendor; admin cookie and Supabase JWT kept separate (mixing caused silent 401s in prod); demo user gets read-only RLS policy |
| `claude-chat-api` | History window (last 10) prevents unbounded context growth; 2000-char message truncation prevents single-message token bombs; ephemeral cache on system prompt reduces cost on repeated calls |
| `council-of-5` | Strips markdown code fences before `JSON.parse`; each reviewer has `{verdict:flag, score:5}` fallback if Claude call fails — never breaks the pipeline; block wins consensus (any block = block) |
| `demo-outreach-pipeline` | Path traversal: id validated with `/^[a-z0-9]{4,32}$/` + `pathResolve` containment check; 409 already-sent guard prevents double-sending; HTML escaping on all user content before interpolation |
| `ga4-service-account` | Graceful zero-fallback on error — dashboard never crashes if GA4 unreachable; RS256 JWT signing via Node crypto (no google-auth-library dep needed) |
| `i18n-dot-notation` | Falls back to English on missing locale — never crashes; returns dot-notation key as string if not found (easy to spot untranslated strings) |
| `invoice-calc-engine` | `Math.round(x * 100) / 100` rounding prevents floating-point display errors; tax calculated on subtotal not individual lines (matches standard accounting) |
| `nextjs-seo-metadata` | Canonical URL trailing-slash normalization; og:image falls back to /og-default.png when no image provided |
| `pwa-manifest` | iOS requires apple-touch-icon meta tag separately from manifest; service worker scope must match manifest start_url |
| `react-pdf-invoice` | Dual auth prevents unauthorized access without breaking client-facing links; @react-pdf/renderer is server-only — must never be imported in Client Components |
| `resend-email` | HTML escaping on all user-supplied content before template interpolation; Resend domain must be verified — unverified domain silently fails delivery |
| `shop-config` | Dynamic import of fs in `getShopConfig` prevents fs entering client bundle; static `shopInfo` export is client-safe |
| `site-monitor-cron` | Edge-trigger pattern: primes known-set on startup so restarts don't spam operator; AppleScript argv pattern: message passed as `-- arg` not interpolated into script source |
| `supabase-rls-starter` | Admin bypass uses `service_role` check not a custom role — compatible with Supabase Auth; public read policy requires explicit column list to avoid accidental sensitive column exposure |
| `upstash-ratelimit` | Dev fallback detects placeholder URL and disables limiting — no Upstash account needed locally; sliding window algorithm (fairer than fixed window for bursty traffic) |

---

## Three Operations: Invoke vs Build vs Modify

### Invoke — add a module to a project

Use when starting a new project or adding a capability to an existing one.

```bash
wba-module add supabase-client-server-split /Users/drive/my-new-project
```

- Files are copied into the project. The project owns that copy.
- Wire the env vars listed in the output. Done.
- Version is recorded in `.wba-modules.json` in the project root.
- Running `add` again on the same module at the same version skips — idempotent.
- `wba-module check` shows when a newer registry version is available.
- `wba-module update <slug>` pulls the latest — optional, your call.

**The project copy can diverge freely.** Customize it. The registry version won't overwrite unless you explicitly run `update`.

---

### Build — create a new module from project code

Use when you've just solved something well in a project and want to preserve it for reuse.

```bash
# 1. Create the module directory
mkdir -p ~/worker-bee/modules/<slug>/src

# 2. Copy the source files
cp /Users/drive/<project>/lib/my-thing.ts ~/worker-bee/modules/<slug>/src/

# 3. Scrub project-specific hardcoded values → {PLACEHOLDER} comments or env vars

# 4. Write the manifest
cat > ~/worker-bee/modules/<slug>/module.json << 'EOF'
{
  "name": "Human Name",
  "version": "1.0.0",
  "description": "One sentence. What problem it solves.",
  "stack": ["nextjs"],
  "category": "auth|ai|email|infra|frontend|db|business",
  "env_required": ["ENV_VAR_NAME"],
  "wiring_steps": ["Step 1...", "Step 2..."],
  "known_issues_fixed": ["Bug that is already solved"],
  "source_project": "<project>"
}
EOF

# 5. Verify it appears
wba-module list
wba-module info <slug>
```

**Rule:** a module only enters the registry after it has run in production. No speculative modules.

**Before copying:** replace all project-specific hardcoded values (names, URLs, phone numbers, secrets) with `{PLACEHOLDER}` comments. Check `module.json` in other modules for the pattern.

---

### Modify — update an existing module

**Scenario A — bug found or improvement made in a project's copy:**

Propagate it back to the registry so all future projects get the fix.

```bash
# 1. Edit the registry source file
nano ~/worker-bee/modules/<slug>/src/<file>

# 2. Bump version in module.json (e.g. 1.0.0 → 1.0.1)
# 3. Add the fix to known_issues_fixed array in module.json

# Projects using the old version will now show as stale:
wba-module check /Users/drive/jrs-auto-repair
# → ↑ <slug>: v1.0.0 installed, v1.0.1 available
# →   Run: wba-module update <slug>
```

**Scenario B — you customized a project's copy intentionally:**

Don't run `wba-module update`. The project owns its copy. The registry version stays at its version. No conflict.

**Scenario C — wiring steps were wrong or incomplete:**

Edit `module.json` directly — update `wiring_steps` or `known_issues_fixed`. No version bump needed (no source files changed).

---

## Module Development Rules

1. A module enters the registry only after running in production for at least one project.
2. All project-specific values must be replaced with env vars or `PLACEHOLDER` comments.
3. `known_issues_fixed` in `module.json` must document every bug caught and resolved.
4. Wiring steps must be complete enough to add the module with zero follow-up questions.
5. `source_project` must be the real project the code was extracted from — not invented.

---

## Extraction Checklist (when adding a new module)

```
- [ ] Create modules/<slug>/ directory
- [ ] Write module.json with all required fields:
        name, version, description, stack, category,
        env_required, wiring_steps, known_issues_fixed, source_project
- [ ] Copy source files to src/ preserving relative paths
- [ ] Replace hardcoded project values with env vars or PLACEHOLDER comments
- [ ] Document known_issues_fixed — every real bug found and resolved
- [ ] Write wiring_steps — numbered, specific, no hand-waving
- [ ] Test: run wba-module.sh add <slug> /tmp/test-project and verify files land correctly
- [ ] Add row to REGISTRY.md in the correct section table
- [ ] Add entry to Known Issues Fixed table
```

---

*17 modules — last updated 2026-06-06*
