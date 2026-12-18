# EDMO 360 Campaign Planner — Connected University

An enterprise, human-in-the-loop enrollment campaign planner built for the fictional institution **Connected University** (`@connected.example.edu`). Higher-education marketing teams turn an enrollment event brief into contextual channel recommendations, compliant ad copy, a shared landing page, and a registration form—with server-enforced approvals, deterministic compliance checks, simulated launch, and an append-only audit log.

---

## Problem Statement & Solution

University enrollment teams run multi-channel event campaigns (open houses, program webinars, info sessions) across Meta, LinkedIn, Google Search, retargeting, organic, and email. Doing this ad hoc risks budget misallocation, inconsistent messaging, missing email consent fields, and non-compliant claims (such as guaranteed admission or salary outcomes).

**EDMO 360 Campaign Planner** solves this with a structured five-stage workflow (**Brief → Plan → Assets → Review → Launch**) backed by PostgreSQL:
- **Deterministic planning math** (`floor(budget / assumed CPR)`) clearly labeled as fictional planning assumptions.
- **Gemini AI + Offline Template Fallback:** Uses **Gemini AI** (`gemini-3.1-flash-lite` via `TEXT_GENERATOR_PROVIDER=llm`) for channel recommendations, ad copy, landing pages, registration forms, and conversational planning—with automatic offline `TemplateGenerationProvider` fallback and clear source badges (`Gemini AI` vs. `Template Fallback`).
- **Server-side compliance & approval gates** that block non-compliant assets, invalidate stale approvals after edits, and enforce role-based access control (`MARKETING` vs. `ADMISSIONS`).

---

## Features

- **Role-Based Access Control (Auth.js + PostgreSQL):** `MARKETING` users have full planner access; `ADMISSIONS` users are blocked across UI, direct URLs (`/access-denied`), and `/api/**` endpoints (`401`/`403`).
- **Event Brief & Deterministic Recommendations:** Capture event type, program, title, date/time/timezone, target audience, registration goal, and paid USD budget; generate 4–6 channel recommendations with editable budgets and real-time goal coverage.
- **Creative Asset Studio:** Generates channel-specific ad copy for every approved channel, exactly one shared landing page, and exactly one shared registration form—complete with live channel previews, character counters, clear `Gemini AI` vs. `Template Fallback` source badges, and immutable `AssetVersion` history.
- **Centralized Compliance & Review Engine:** Validates Google Search character limits (headline ≤ 30, description ≤ 90), channel limits, prohibited admission/employment/salary guarantees, and explicit email consent on registration forms.
- **Idempotent Simulated Launch & Audit Log:** Pre-launch readiness checklist, explicit confirmation modal, transactional `SIMULATED_LIVE` launch record (without claiming external ad platform publishing), and searchable chronological `AuditLog`.
- **Gemini-Powered Campaign Chat Assistant:** Understands natural-language campaign creation, budget adjustments, recommendation explanations, and asset generation/regeneration with prompt-injection defenses, deterministic fallback, and explicit confirmation gates before every approval or launch.

---

## Local Setup (5 Commands)

```bash
pnpm install
cp .env.example .env          # Set DATABASE_URL, DIRECT_URL, AUTH_SECRET, and optional GEMINI_API_KEY
pnpm prisma migrate deploy
pnpm db:seed
pnpm dev
```

Open `http://localhost:3000`.

### Fictional Demo Credentials (`@connected.example.edu`)

| Role | Email | Password | Access |
| :--- | :--- | :--- | :--- |
| `MARKETING` | `maya.chen@connected.example.edu` | `Marketing@2026!` | Full campaign planner, assets, compliance, launch, and activity log |
| `ADMISSIONS` | `alex.rivera@connected.example.edu` | `Admissions@2026!` | Blocked from planner UI, direct URLs, and planner APIs (`403 Forbidden`) |

---

## Architecture Diagram

```mermaid
flowchart TD
    Browser["Browser UI (Light-Mode Next.js App Router)"] --> Proxy["src/proxy.ts (Auth.js JWT Check + no-store Headers)"]
    Proxy --> Pages["Workspace Pages (Overview, Planner, Activity, Profile)"]
    Proxy --> API["API Route Handlers (src/app/api/**)"]
    API --> AuthGuard["requireMarketingUser() (PostgreSQL Role Lookup)"]
    AuthGuard --> Services["Domain Services Layer"]
    Services --> PlannerSvc["CampaignPlannerService & RecommendationEngine"]
    Services --> AssetSvc["AssetService"]
    Services --> ComplianceSvc["ComplianceService"]
    Services --> LaunchSvc["LaunchService"]
    Services --> ChatSvc["ChatPlannerService"]
    AssetSvc --> Provider["GenerationProvider Interface"]
    Provider --> Template["TemplateGenerationProvider (Offline Default)"]
    Provider --> Gemini["GeminiGenerationProvider (Optional Server Key)"]
    Services --> Prisma["Prisma ORM (src/lib/db/prisma.ts)"]
    Prisma --> Postgres["PostgreSQL (Supabase)"]
```

---

## Database ER Diagram

```mermaid
erDiagram
    User ||--o{ EventBrief : creates
    User ||--o{ ApprovalRecord : signs
    User ||--o{ LaunchRecord : triggers
    User ||--o{ AuditLog : records
    EventBrief ||--o{ CampaignRecommendation : has
    EventBrief ||--o| CampaignPlan : approves
    EventBrief ||--o{ CampaignAsset : owns
    EventBrief ||--o{ LaunchRecord : launches
    CampaignPlan ||--o{ CampaignPlanSelection : contains
    CampaignRecommendation ||--o| CampaignPlanSelection : selected_in
    CampaignAsset ||--o{ AssetVersion : versions
    EventBrief ||--o{ ApprovalRecord : tracks

    User {
        string id PK
        string email UK
        string name
        enum role "MARKETING | ADMISSIONS"
        string passwordHash
    }
    EventBrief {
        string id PK
        string eventType
        string program
        string eventTitle
        datetime eventDateTime
        string timezone
        string targetAudience
        int registrationGoal
        int paidBudgetUsd
        enum workflowState
    }
    CampaignRecommendation {
        string id PK
        enum channel
        int recommendedBudgetUsd
        int assumedCprUsd
        int estimatedRegistrations
    }
    CampaignPlan {
        string id PK
        int totalSelectedBudgetUsd
        int totalEstimatedRegistrations
        datetime approvedAt
    }
    CampaignAsset {
        string id PK
        enum assetType
        enum channel
        enum approvalStatus
        int currentVersion
    }
    AssetVersion {
        string id PK
        int versionNumber
        json content
        json complianceIssues
    }
    LaunchRecord {
        string id PK
        enum status "SIMULATED_LIVE"
        datetime launchedAt
    }
    AuditLog {
        string id PK
        string action
        string entityType
        string entityId
        json metadata
        datetime createdAt
    }
```

---

## API & Workflow Overview

Workflow states on `EventBrief`:
`BRIEF_DRAFT` → `RECOMMENDATIONS_READY` → `PLAN_APPROVED` → `DRAFTS_IN_REVIEW` → `READY_TO_LAUNCH` → `LAUNCHED`

| Endpoint | Method(s) | Purpose |
| :--- | :--- | :--- |
| `/api/health` | `GET` | Verifies PostgreSQL connectivity (`200` connected, `503` degraded without raw DB error leakage) |
| `/api/auth/[...nextauth]` | `GET`, `POST` | Auth.js credentials login, session, and sign-out |
| `/api/campaigns` | `GET`, `POST` | List briefs or create a new `EventBrief` |
| `/api/campaigns/[id]` | `GET`, `PATCH` | Read or update brief (material edits invalidate downstream approvals) |
| `/api/campaigns/[id]/recommendations` | `POST`, `PATCH` | Generate 4–6 recommendations or update channel selections/budgets |
| `/api/campaigns/[id]/plan/approve` | `POST` | Server-side budget validation & `CampaignPlan` approval |
| `/api/campaigns/[id]/assets/generate` | `POST` | Generate channel ads, landing page, and registration form (requires `PLAN_APPROVED`) |
| `/api/campaigns/[id]/assets/[assetId]` | `PATCH` | Edit asset content, create new `AssetVersion`, invalidate prior approval |
| `/api/campaigns/[id]/assets/[assetId]/regenerate` | `POST` | Regenerate single asset & invalidate prior approval |
| `/api/campaigns/[id]/assets/[assetId]/approve` | `POST` | Re-run compliance checks and approve single asset |
| `/api/campaigns/[id]/launch` | `POST` | Idempotent `SIMULATED_LIVE` launch inside a DB transaction |
| `/api/activity` | `GET` | Chronological `AuditLog` with search and action filters |
| `/api/chat` | `POST` | Optional plain-language campaign assistant with confirmation gates |

---

## Security & Compliance Decisions

- **Authoritative Role Lookup:** `requireMarketingUser()` re-queries PostgreSQL by session user ID on every protected request rather than trusting client headers or stale JWT role claims.
- **Next.js 16 `src/proxy.ts`:** Enforces session checks, safe callback URL validation (`src/lib/auth/redirects.ts`), and `Cache-Control: no-store` on authenticated routes to block stale back-button caches after sign-out.
- **Deterministic Compliance Rules (`src/lib/services/compliance.service.ts`):**
  - Google Search headline ≤ 30 chars, description ≤ 90 chars (plus channel limits for Meta and LinkedIn).
  - Blocks prohibited outcome/guarantee phrasing (`guaranteed admission`, `guaranteed employment`, `guaranteed salary`, `guaranteed career outcomes`, etc.).
  - Blocks registration forms missing an explicit email-consent field.
  - Limitations: Deterministic regex/keyword rules catch known phrases and common variations deterministically, but cannot substitute for human legal review of novel creative phrasing.
- **Optimistic Concurrency & Idempotency:** Brief updates use `updateMany` with `updatedAt` checks, and `launchCampaign` prevents duplicate `LaunchRecord` creation on repeated requests.

---

## Generation Provider Architecture

`GenerationProvider` (`src/lib/providers/text-generator/types.ts`) defines a unified structured interface for ad copy, landing page content, and registration forms:
- **`GeminiGenerationProvider`** (`gemini-provider.ts`): Primary AI provider when `TEXT_GENERATOR_PROVIDER=llm` and `GEMINI_API_KEY` are configured (defaulting to low-latency `gemini-3.1-flash-lite` with `thinkingLevel: "minimal"`, configurable via `GEMINI_MODEL`). Shares a 52-second generation budget across chat and follow-up generation calls. Enforces `45s` request timeouts (`GEMINI_TIMEOUT_MS`), bounded exponential-backoff retries within Vercel's `60s` `maxDuration`, and strict Zod schema validation across ad copy, landing pages, registration forms, recommendation reasoning, and natural-language chat.
- **`TemplateGenerationProvider`** (`template-provider.ts`): Offline deterministic fallback provider. Activates automatically when `TEXT_GENERATOR_PROVIDER=template` or when Gemini times out, fails schema validation, or is unavailable. Generated versions show **Gemini AI** or **Template Fallback**. The studio labels manually saved versions **Manual edit** using the asset ID and version number from the audit log.
- **AI Rate Limiting (`src/lib/rate-limit.ts`):** Sliding-window per-user rate limits (`429 RATE_LIMITED`) protect `/api/chat`, `/api/campaigns/[id]/recommendations`, `/api/campaigns/[id]/assets/generate`, and `/api/campaigns/[id]/assets/[assetId]/regenerate`.

---

## Test Commands & Actual Results

Local verification results and remaining checks

| Check | Command | Actual Result |
| :--- | :--- | :--- |
| Prisma Schema | `pnpm prisma validate` | Passed (`schema.prisma is valid`) |
| DB Migrations | `pnpm prisma migrate status` | Applied all three SQL migrations to an isolated test database. Live Supabase migration status remains unverified. |
| ESLint | `pnpm lint` | Passed (0 errors) |
| TypeScript | `pnpm typecheck` | Passed (`tsc --noEmit`, 0 errors) |
| Unit & Integration | `pnpm test` | Passed (**14 test files, 84 tests passed** in Vitest) |
| Production Build | `pnpm build` | Passed (`prisma generate && next build --webpack`) |
| End-to-end | `pnpm test:e2e` | 16 passed in installed Chrome against a local production build with an isolated PGlite database and template generation. Includes desktop, tablet and mobile checks. |

---

The local browser smoke check verified login redirects with no horizontal overflow at 390, 768 and 1440 pixels. Anonymous activity and chat requests returned 401. Gemini tests use simulated responses. A successful live Gemini request still needs verification.

For the full browser suite, use a dedicated test database with fictional seed data and export `TEXT_GENERATOR_PROVIDER=template` in the test shell. The offline chat test skips other providers. Live Gemini responses are outside this suite. Run `pnpm exec playwright install chromium`, build the application and run `pnpm test:e2e`. The tests create campaigns and simulated launch records. The showcase writes to `test-results/showcase`. Set `UPDATE_DOCS_SCREENSHOTS=1` to refresh `docs/screenshots` or `PLAYWRIGHT_CHANNEL=chrome` to use installed Chrome.

## Screenshots

| Overview (Desktop) | Planner & Recommendations |
| :---: | :---: |
| ![Overview Desktop](docs/screenshots/overview-desktop.png) | ![Planner Desktop](docs/screenshots/planner-plan-desktop.png) |

| Asset Studio | Compliance Blocked |
| :---: | :---: |
| ![Asset Studio](docs/screenshots/asset-studio-desktop.png) | ![Compliance Blocked](docs/screenshots/compliance-blocked-desktop.png) |

| Review Ready | Simulated Launch Live |
| :---: | :---: |
| ![Review Ready](docs/screenshots/review-ready-desktop.png) | ![Launch Live](docs/screenshots/launch-live-desktop.png) |

| Activity Log | Tablet (`768×1024`) | Mobile (`390×844`) |
| :---: | :---: | :---: |
| ![Activity Log](docs/screenshots/activity-log-desktop.png) | ![Overview Tablet](docs/screenshots/overview-tablet.png) | ![Overview Mobile](docs/screenshots/overview-mobile.png) |

---

## Deployment Status & Vercel Instructions

- **Live Deployment URL:** https://edmo-360-campaign-planner-two.vercel.app
- **Production Readiness:** `package.json` includes `"postinstall": "prisma generate"` and `"build": "prisma generate && next build --webpack"` for Vercel + Supabase PostgreSQL compatibility.

### Required Vercel Environment Variables

Set these in **Vercel Project → Settings → Environment Variables** (Production & Preview) and redeploy:
- `DATABASE_URL` — Supabase transaction pooler URL (port `6543`, `?pgbouncer=true`)
- `DIRECT_URL` — Supabase session/direct URL (port `5432`)
- `AUTH_SECRET` — 32+ byte random secret
- `AUTH_TRUST_HOST` — `true`
- `TEXT_GENERATOR_PROVIDER` — `llm`
- `GEMINI_API_KEY` — Your server-side Google AI Studio API key
- `GEMINI_MODEL` — `gemini-3.1-flash-lite`
- `GEMINI_TIMEOUT_MS` — `45000`

To redeploy:
1. Trigger **Redeploy** from the Vercel Deployments tab (or push to `main` for automatic GitHub deployment).
2. If deploying to a fresh Supabase database, run:
   ```bash
   pnpm prisma migrate deploy
   pnpm db:seed
   ```

---

## Demo data and session handling

The dashboard excludes recognized QA fixtures from campaign totals by default when regular campaigns exist. Use **Show test campaigns** to include them. The planner and audit log retain the complete history.

The proxy reads signed session cookies without renewing them on background requests. Sign-out verifies that the session has cleared before replacing the current page with the login screen.

## Known Limitations & Future Improvements

- **Simulated Launch Only:** Campaigns transition to `SIMULATED_LIVE` locally in PostgreSQL; no external Meta, LinkedIn, or Google Ads APIs are called.
- **Deterministic Compliance Scope:** Regex/keyword rules catch prohibited guarantee phrasing and length limits deterministically, but cannot understand novel semantic implications without human review.
- **Future Improvements:** Real ad platform OAuth connectors, multi-stage legal/brand sign-off chains, automated contrast/axe CI checks, and webhook-based CRM lead sync.

---

## Honest Disclosure on AI Coding Tools

Antigravity and AI coding assistance were used to accelerate Next.js App Router scaffolding, Prisma schema and migration drafting, UI layout refinement, and the creation of Vitest and Playwright test suites. Codex assisted with workflow fixes, validation, regression tests and documentation. The verification table distinguishes local tests from checks requiring external services.
