# Worker Bee Module Registry

> Pre-debugged, production-tested functional units for Next.js projects.
> Copy in, wire env vars, ship. No reinventing auth, email, or invoicing from scratch.

Every module in this registry has run in production on at least one real project before being extracted here.

---

## Quick Start

```bash
# Install the CLI
chmod +x wba-module.sh
echo "alias wba-module='bash /path/to/worker-bee/wba-module.sh'" >> ~/.zshrc
source ~/.zshrc

# Browse available modules
wba-module list

# Add a module to your project
wba-module add supabase-client-server-split /path/to/your/project

# Check what's installed and what's stale
wba-module check /path/to/your/project
```

---

## What This Is

When you build enough projects, you notice you're solving the same problems repeatedly:
- Auth (cookie session vs Supabase JWT, multi-role gating)
- Email (Resend wrappers, HTML templates)
- Invoice math (line totals, tax, rounding)
- Rate limiting, PDF generation, PWA setup, i18n...

Each time you build these fresh, you rediscover the same bugs. This registry solves that.

**The pattern** (borrowed from shadcn/ui): modules are not packages. When you add a module, files are copied directly into your project. You own that copy. Customize it freely. The registry version stays separate. When the registry gets a bug fix, `wba-module check` tells you, and `wba-module update` pulls it in — your call whether to take it.

This is deliberately simpler than npm packages or git submodules. No version conflicts, no peer dependency hell, no lock-in. Just TypeScript files you own.

---

## CLI Reference

```
wba-module list                          browse all 17 modules
wba-module info <slug>                   details, wiring steps, env vars
wba-module add <slug> [/path/project]    copy module into project
wba-module check [/path/project]         compare installed vs registry versions
wba-module update <slug> [/path]         pull latest version from registry
```

Each project that uses modules gets a `.wba-modules.json` file tracking what's installed and at what version:
```json
{
  "installed": [
    { "module": "supabase-client-server-split", "version": "1.0.0", "installed": "2026-06-06T18:01:55Z" },
    { "module": "council-of-5", "version": "1.0.0", "installed": "2026-06-06T18:15:00Z" }
  ]
}
```

---

## Module Catalog (17 modules)

### Auth & Sessions

| Module | What it solves |
|---|---|
| `supabase-client-server-split` | Three-tier Supabase init: service role (server-only, bypasses RLS), anon key (browser), SSR session client. Never cross the streams. |
| `cookie-admin-auth` | Password-based admin login. httpOnly cookie, timing-safe compare. No Supabase needed. |
| `auth-multitier` | Admin / vendor / user / demo roles via Supabase. Separate login routes + middleware gating. Demo mode = read-only preview. |

### AI & Agents

| Module | What it solves |
|---|---|
| `claude-chat-api` | Streaming chat via Claude Haiku. History windowing (last 10), message truncation, system prompt caching. |
| `council-of-5` | 5 parallel AI reviewers (Haiku). Consensus pass/flag/block. Pre-send gate for any content going to customers. |
| `demo-outreach-pipeline` | Full cold-outreach: Haiku drafts → Council reviews → operator preview → one-tap Resend. Idempotency, path traversal protection. |

### Email & Comms

| Module | What it solves |
|---|---|
| `resend-email` | Resend wrapper + HTML templates. Invoices, notifications, transactional. HTML-escaped user content. |

### Billing

| Module | What it solves |
|---|---|
| `invoice-calc-engine` | Pure TS invoice math: line totals, tax, grand total. Cents rounding. Vitest suite included. |
| `react-pdf-invoice` | PDF invoices via @react-pdf/renderer. Streaming. Dual auth: cookie OR public_token link. |

### SEO

| Module | What it solves |
|---|---|
| `nextjs-seo-metadata` | Next.js Metadata factory: OG, Twitter cards, canonical URL. One call per page. |

### Analytics & Monitoring

| Module | What it solves |
|---|---|
| `ga4-service-account` | GA4 analytics via service account JWT. No OAuth flow. Returns sessions/users/pageviews. |
| `site-monitor-cron` | 30-min cron → iMessage alert on new pending actions. Edge-triggered. AppleScript argv pattern (injection-safe). |

### Database

| Module | What it solves |
|---|---|
| `supabase-rls-starter` | RLS policy SQL templates: user-owns-row, admin-bypass, public-read, vendor-scoped, multi-tenant. |

### Security

| Module | What it solves |
|---|---|
| `upstash-ratelimit` | Two-tier rate limiting via Upstash Redis: 30 reads/60s (IP), 10 writes/60s (user). Dev-safe no-op. |

### PWA & Mobile

| Module | What it solves |
|---|---|
| `pwa-manifest` | Complete PWA: manifest.json, service worker, offline fallback, push notifications, all icon sizes. |

### i18n

| Module | What it solves |
|---|---|
| `i18n-dot-notation` | Lightweight i18n: dot-notation keys, variable interpolation, English fallback. Zero dependencies. |

### Config

| Module | What it solves |
|---|---|
| `shop-config` | Single source of truth for business metadata. File-based overrides. Never leaks to client bundle. |

---

## Module Structure

Each module lives in `modules/<slug>/`:

```
modules/
  supabase-client-server-split/
    module.json         ← manifest (name, version, wiring steps, known bugs fixed)
    src/
      admin.ts          ← service role client (server-only)
      server.ts         ← SSR session client
      client.ts         ← browser-safe anon client
```

### module.json schema

```json
{
  "name": "Human-readable name",
  "version": "1.0.0",
  "description": "One sentence — what problem it solves.",
  "stack": ["nextjs"],
  "category": "auth",
  "env_required": ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"],
  "wiring_steps": [
    "Copy src/ → lib/supabase/ in your project",
    "Add 3 env vars to .env.local",
    "Server Components → import from lib/supabase/server.ts only"
  ],
  "known_issues_fixed": [
    "Service role key convention keeps it out of client bundle",
    "Lazy proxy init prevents build-time crashes when env vars missing"
  ],
  "source_project": "jrs-auto-repair"
}
```

---

## Three Operations

### Invoke — add a module to a project

```bash
wba-module add supabase-client-server-split /Users/drive/my-new-project
```

Copies all `src/` files into the project preserving subdirectory structure. Prints env vars needed and numbered wiring steps. Records the installed version in `.wba-modules.json`. Running the same command again at the same version is a no-op.

### Build — extract working code into the registry

Use when you've just built something in a project that would be useful again.

```bash
# 1. Create the module directory
mkdir -p ~/worker-bee/modules/<slug>/src

# 2. Copy source files from the project
cp /path/to/project/lib/my-thing.ts ~/worker-bee/modules/<slug>/src/

# 3. Scrub project-specific values
#    Replace hardcoded names, URLs, phone numbers, emails → {PLACEHOLDER} comments or env vars
#    Example: 'JRS Auto Repair' → '{BUSINESS_NAME}'

# 4. Write the manifest
cat > ~/worker-bee/modules/<slug>/module.json << 'EOF'
{
  "name": "My Module",
  "version": "1.0.0",
  "description": "One sentence on what it solves.",
  "stack": ["nextjs"],
  "category": "auth",
  "env_required": ["MY_ENV_VAR"],
  "wiring_steps": ["Step 1", "Step 2"],
  "known_issues_fixed": ["Bug already solved"],
  "source_project": "my-project"
}
EOF

# 5. Verify it appears and wires correctly
wba-module list
wba-module info <slug>
wba-module add <slug> /tmp/test-project
```

**Rule:** only extract after the code has run in production. Document every bug you found and fixed in `known_issues_fixed` — that's the registry's compounding value.

### Modify — update an existing module

**Found a bug or improvement in a project's copy?** Propagate it back:

```bash
# 1. Edit the registry source
nano ~/worker-bee/modules/<slug>/src/<file>

# 2. Bump version in module.json (1.0.0 → 1.0.1)
# 3. Add the fix to known_issues_fixed

# Any project on the old version now shows stale:
wba-module check /path/to/project
# → ↑ <slug>: v1.0.0 installed, v1.0.1 available

# Pull the fix:
wba-module update <slug> /path/to/project
```

**Customized a project's copy intentionally?** Don't run `update`. The project owns its copy.

---

## Recreating the Registry from Scratch

If you need to rebuild this from zero, here's what each module was extracted from:

| Module | Source Project | Source Path |
|---|---|---|
| `supabase-client-server-split` | jrs-auto-repair | `lib/supabase/{admin,server,client}.ts` |
| `cookie-admin-auth` | jrs-auto-repair | `lib/adminAuth.ts` + `app/api/auth/route.ts` |
| `auth-multitier` | salvorias-marketplace | `middleware.ts` + `app/auth/callback/route.ts` |
| `claude-chat-api` | jrs-auto-repair | `app/api/chat/route.ts` |
| `council-of-5` | maxwell | `server.mjs` lines ~2283-2375 (council endpoint + helpers) |
| `demo-outreach-pipeline` | maxwell | `server.mjs` lines ~2134-2280 (demo compose/send endpoints) |
| `resend-email` | jrs-auto-repair | `app/actions/email.ts` |
| `invoice-calc-engine` | jrs-auto-repair | `lib/invoices/calculate.ts` + `calculate.test.ts` |
| `react-pdf-invoice` | jrs-auto-repair | `app/api/invoice-pdf/[id]/route.ts` |
| `nextjs-seo-metadata` | climb-france | `src/lib/seo.ts` |
| `ga4-service-account` | manage-worker-bee | `lib/ga4.ts` |
| `site-monitor-cron` | maxwell | `server.mjs` `pollSiteActions()` + cron setup |
| `supabase-rls-starter` | salvorias-marketplace | Written as SQL templates (patterns from multiple projects) |
| `upstash-ratelimit` | salvorias-marketplace | `apps/web/lib/rate-limit.ts` |
| `pwa-manifest` | silver-creek-logistics | `app/manifest.ts` + `public/sw.js` |
| `i18n-dot-notation` | lms-vericore | `lib/i18n/translations.ts` + `messages/en.json` + `es.json` |
| `shop-config` | jrs-auto-repair | `lib/shopInfo.ts` |

**Projects that are the primary source banks:**
- `jrs-auto-repair` — most battle-tested Next.js + Supabase patterns
- `salvorias-marketplace` — multi-role auth, rate limiting, RLS policies
- `maxwell` — AI agents, outreach pipelines, cron monitors
- `silver-creek-logistics` — PWA, dispatch board patterns

**What to scrub before registering** (learned the hard way):
- Hardcoded business names, phone numbers, addresses → `{BUSINESS_NAME}` etc.
- Project-specific system prompts in AI modules → generic `{BUSINESS_CONTEXT}` block
- Hardcoded secret fallbacks (`"jrs-admin-secret-change-me"`) → require env var, no default
- Absolute import paths (`@/messages/en.json`) → relative (`./en.json`)
- Project-specific domain URLs → `{YOUR_DOMAIN}` placeholder

---

## CLI Implementation Notes

The CLI (`wba-module.sh`) is pure bash + Python 3 (for JSON parsing). No additional dependencies.

- Uses `python3 -c "import json..."` for all JSON reads/writes — avoids `jq` dependency
- `add` command uses `find src/ -type f | while read f` to preserve subdirectory structure
- `.wba-modules.json` is written with `json.dump(..., indent=2)` for readability
- Version comparison is string equality (not semver) — bump any field to signal "stale"
- `check` command: reads project `.wba-modules.json`, compares each installed version against registry `module.json`
- Colors via ANSI codes in `echo -e` — gracefully degrades in non-color terminals

**Known issue:** `declare -A` (associative arrays) requires bash 4+. macOS ships bash 3.2. The CLI avoids associative arrays for this reason.

---

## Adding the CLI Globally

```bash
# Option 1: alias (simplest)
echo "alias wba-module='bash /path/to/worker-bee/wba-module.sh'" >> ~/.zshrc

# Option 2: symlink to /usr/local/bin
chmod +x wba-module.sh
ln -sf /path/to/worker-bee/wba-module.sh /usr/local/bin/wba-module
```

---

## Philosophy

**Why not npm packages?**
Publishing 17 small packages creates 17 maintenance surfaces. Each needs a repo, CI, publish flow, and changelog. And every consuming project inherits `node_modules` bloat. The shadcn/ui insight: for code you'll customize per-project, ownership beats synchronization.

**Why not git submodules?**
Submodules require the consuming project to commit a `.gitmodules` pointer. Updates require explicit fetches. Customizing the submodule in-place creates merge conflicts on next pull. Submodules work well for code you'll never customize. These modules get customized every time.

**Why scaffold-copy?**
You own the code the moment it lands in your project. No dependency tree, no version conflicts, no breaking changes from upstream. The `.wba-modules.json` tracking gives you visibility into what's stale without taking away your freedom to diverge.

The registry improves over time: every real bug found in any project gets documented in `known_issues_fixed` and fixed in the registry source. The registry compounds. Fresh-written code doesn't.
