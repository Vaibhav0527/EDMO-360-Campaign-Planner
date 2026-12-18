# EDMO 360 Campaign Planner — Project Plan & Architecture

> **Institution:** Connected University (fictional, `@connected.example.edu` addresses only)  
> **Stack:** Next.js App Router · TypeScript (strict) · Tailwind CSS · Prisma · PostgreSQL (Supabase) · Zod · Vitest · pnpm

---

## 1. Assignment Requirements Checklist

1. **Event Brief Form:** Capture `eventType`, `program`, `title`, `dateTime`, `audience`, `registrationGoal`, and `paidBudget`.
2. **Campaign Recommendations:** Generate 4–6 channel options (Meta, LinkedIn, Google Search, Retargeting, Organic, Email) showing audience, rationale, editable budget, channel cost-per-registration (CPR), and estimated registrations (`budget ÷ CPR`). Display selected total against registration goal; allow picking options and approving the plan.
3. **Drafts & Regeneration:** For approved plan options, generate ad copy per channel, one landing page, and one registration form. Each asset supports approve, edit, and regenerate (with version history).
4. **Compliance Checks (Server-Enforced):**
   - Block approval when copy exceeds channel limits (Google Search: headline ≤ 30 chars, description ≤ 90 chars).
   - Block approval when text promises admission or employment/salary outcomes.
   - Block approval when the registration form lacks an email-consent field.
5. **Launch Gate:** Only when every required asset is approved, allow a confirmation step to launch campaigns (simulated) and display what went live.
6. **Roles & Audit Trail:**
   - `MARKETING` has full access.
   - `ADMISSIONS` is blocked from the planner in both UI and API (`403 Forbidden`).
   - Every approval, edit, regeneration, and launch is persisted in `AuditLog` with user, timestamp, and action.
7. **Text Generation Abstraction:** One `TextGeneratorProvider` interface with two implementations:
   - `TemplateTextGenerator` (offline, deterministic, default).
   - `LLMTextGenerator` (optional, reads API key from env; never committed).
8. **Testing & Documentation:** ≥ 8 meaningful tests covering checks, approval gates, and role access; concise `README.md` (≤ 5 setup commands, architecture sketch, data model, key decisions, next steps, AI tool usage).
9. **Stretch (Optional):** Plain-language chat panel driving the same workflow with explicit confirmation before every approval or launch.

---

## 2. Architecture Decisions

- **Modular Monolith in Next.js App Router:** Avoids unnecessary microservices while keeping strict separation of concerns:
  - `src/app/` — Light-mode UI pages and thin HTTP Route Handlers.
  - `src/lib/auth/` — Request identity resolution and server-side `MARKETING` role guard.
  - `src/lib/workflow/` — Explicit state machine (`VALID_WORKFLOW_TRANSITIONS`) and transition guards.
  - `src/lib/services/` — Business logic, compliance enforcement, and transactional orchestration.
  - `src/lib/repositories/` — Prisma data-access layer.
  - `src/lib/validation/` — Zod request/domain schemas.
  - `src/lib/providers/text-generator/` — Pluggable `TextGeneratorProvider` interface.
  - `src/lib/errors.ts` & `src/lib/env.ts` — Typed HTTP errors and Zod environment validation.
- **PostgreSQL (Supabase) + Prisma:** Uses `DATABASE_URL` (pooled) for runtime queries and `DIRECT_URL` for Prisma migrations. Transactional updates (`prisma.$transaction`) guarantee atomic state transitions + audit log writes.
- **Light-Mode Editorial UI:** Crisp off-white canvas (`#F6F7F8`), white bordered cards (`#FFFFFF` / `#E2E5E9`), Oxford navy accent (`#1B365D`), tabular numbers, and zero purple-blue gradients, glow effects, or glassmorphism.

---

## 3. Database Schema & Relationships

| Model | Purpose | Key Relationships & Constraints |
| --- | --- | --- |
| `User` | Actors with `MARKETING` or `ADMISSIONS` role | Unique `email`; referenced by briefs, plan approvals, asset versions, approvals, launches, audit logs |
| `EventBrief` | Core campaign brief and `WorkflowState` | `createdById -> User`; 1:N `CampaignRecommendation`, 1:1 `CampaignPlan`, 1:N `CampaignAsset`, 1:1 `LaunchRecord` |
| `CampaignRecommendation` | Channel option with budget, CPR, and estimate | `briefId -> EventBrief` (`onDelete: Cascade`); `@@unique([briefId, channel])` |
| `CampaignPlan` | Approved or draft plan summary | `briefId -> EventBrief` (1:1 unique); `approvedById -> User`; 1:N `CampaignPlanSelection` |
| `CampaignPlanSelection` | Snapshot of selected channels & budgets | `planId -> CampaignPlan`, `recommendationId -> CampaignRecommendation`; `@@unique([planId, recommendationId])` |
| `CampaignAsset` | Ad copy, landing page, or registration form | `briefId -> EventBrief`; `@@unique([briefId, assetType, channel])`; `currentVersionId -> AssetVersion` |
| `AssetVersion` | Immutable versioned content + compliance result | `assetId -> CampaignAsset`; `@@unique([assetId, versionNumber])`; `createdById -> User` |
| `ApprovalRecord` | Explicit approval/rejection/revocation history | `approvedById -> User`; indexed by `(entityType, entityId)` |
| `LaunchRecord` | Simulated live launch record and summary | `briefId -> EventBrief` (1:1), `planId -> CampaignPlan` (1:1), `launchedById -> User` |
| `AuditLog` | Immutable trail of user, role, action, entity, details | `userId -> User`, optional `briefId -> EventBrief` |

---

## 4. Workflow State Machine

```text
BRIEF_DRAFT
   └─▶ RECOMMENDATIONS_READY
          ├─▶ RECOMMENDATIONS_READY (regenerate / edit brief)
          └─▶ PLAN_APPROVED
                 ├─▶ RECOMMENDATIONS_READY (re-open brief/plan)
                 └─▶ DRAFTS_IN_REVIEW
                        ├─▶ DRAFTS_IN_REVIEW (edit / regenerate / partial approve)
                        ├─▶ RECOMMENDATIONS_READY (re-open brief/plan)
                        └─▶ READY_TO_LAUNCH (all required assets approved)
                               ├─▶ DRAFTS_IN_REVIEW (asset edited or regenerated)
                               ├─▶ RECOMMENDATIONS_READY (re-open brief/plan)
                               └─▶ LAUNCHED (terminal state)
```

---

## 5. Implementation Progress (8-Step Roadmap)

- **Step 1 — Project Setup, Database Schema, Migrations, Seed & Env Validation (Complete)**
  - [x] Next.js App Router, TypeScript strict mode, Tailwind CSS v4 (`@tailwindcss/postcss`), ESLint, `pnpm`
  - [x] Prisma PostgreSQL (Supabase) schema (`10` models, enums, unique constraints, cascades) & initial migration (`20261217194124_init`)
  - [x] Explicit workflow state machine (`src/lib/workflow/state-machine.ts`) & Zod validation (`src/lib/env.ts`, `src/lib/validation/`)
  - [x] Typed error hierarchy & API error normalizer (`src/lib/errors.ts`)
  - [x] Fictional seed script (`prisma/seed.ts`) & `/api/health` endpoint
- **Step 2 — Authentication, Authorization & Enterprise Design Foundation (Complete)**
  - [x] Auth.js v5 Credentials provider with `bcryptjs` password hashing (`20261217195608_add_user_password_hash`)
  - [x] Two fictional `@connected.example.edu` demo accounts (`MARKETING` & `ADMISSIONS`)
  - [x] Next.js 16 `src/proxy.ts` direct URL protection + `sanitizeCallbackUrl` open-redirect guard + `no-store` cache headers
  - [x] Server-side API role enforcement (`requireMarketingUser` returning `401`/`403`)
  - [x] Enterprise light-mode workspace (`#F7F8FA`, `#FFFFFF`, `#142B26` sidebar, `#176B50` accent, Inter, Lucide)
  - [x] Pages: `/login`, `/` (Overview), `/planner` (`Brief → Plan → Assets → Review → Launch`), `/activity`, `/profile`, `/access-denied`
  - [x] Unit tests (`tests/phase1-foundation.test.ts`, `tests/phase2-auth.test.ts`) & Playwright E2E suite (`e2e/auth-rbac-ui.spec.ts`)
- **Step 3 — Event Brief Form & Persistence (Complete)**
  - [x] Added `timezone` to `EventBrief` (`prisma/schema.prisma`, migration `20261217212011_add_brief_timezone`)
  - [x] Client & server Zod validation (`createBriefSchema`, `updateBriefSchema`)
  - [x] `POST /api/campaigns`, `GET /api/campaigns/[id]`, `PATCH /api/campaigns/[id]` with PostgreSQL persistence & URL `?briefId=` reload recovery
  - [x] Interactive `BriefForm` with draft saving & material-change stale-approval warning
- **Step 4 — Channel Recommendations Engine & Plan Approval Gate (Complete)**
  - [x] Deterministic recommendation engine (`src/lib/services/recommendation-engine.ts`) generating 4–6 contextual options (`META`, `LINKEDIN`, `GOOGLE_SEARCH`, `RETARGETING`, `ORGANIC`, `EMAIL`)
  - [x] `floor(budget / CPR)` calculation, zero-budget organic/email handling (`0` paid registrations), and explicit fictional CPR assumptions disclaimer
  - [x] Compact comparison table + real-time summary panel (`Selected Budget`, `Remaining Budget`, `Estimated Registrations`, `Registration Goal`, `Goal Coverage`)
  - [x] Server-side plan approval gate (`POST /api/campaigns/[id]/plan/approve`) enforcing ≥1 selected channel, `selectedBudget <= paidBudget`, and automatic revocation of stale approvals on brief/recommendation edits
  - [x] Unit tests (`tests/phase3-brief-plan.test.ts`) & Playwright E2E tests (`e2e/brief-recommendations-plan.spec.ts`)
- **Step 5 — Text Generation Provider Interface & Creative Editing Studio (Complete)**
  - [x] Shared `GenerationProvider` interface (`src/lib/providers/text-generator/types.ts`) with `TemplateGenerationProvider` (offline, default) and `LLMGenerationProvider` (optional env-key)
  - [x] Generates channel-specific ad copy for every approved channel, 1 shared landing page, and 1 shared registration form with explicit email consent
  - [x] Server-side asset service & endpoints (`/api/campaigns/[id]/assets/generate`, `/assets/[assetId]`, `/regenerate`, `/approve`) with full `AssetVersion` history & approval invalidation on edit/regenerate
  - [x] 3-pane Creative Studio (`AssetStudio.tsx`): asset navigation (left), structured editor + character counters + version history (center), realistic channel preview (right)
  - [x] Unit tests (`tests/phase4-assets.test.ts`) & Playwright E2E tests (`e2e/asset-studio.spec.ts`)
- **Step 6 — Server-Enforced Compliance Checks & Blocking Gates (Complete)**
  - [x] Centralized deterministic compliance validator (`src/lib/services/compliance.service.ts`) returning structured violations (`ruleId`, `assetId`, `field`, `severity`, `explanation`, `suggestedCorrection`)
  - [x] Enforced Google Search limits (headline ≤ 30, description ≤ 90), channel copy limits, prohibited admission/employment/salary guarantees, and explicit email-consent field checks
  - [x] Server-side blocking gates in `approveAsset` (`422 ComplianceBlockedError`), `launchCampaign` (`src/lib/services/launch.service.ts`), and `POST /api/campaigns/[id]/launch`
  - [x] Compliance Review screen (`src/components/planner/ReviewScreen.tsx`) with readiness checklist, field-level violations, and deterministic rule limitations notice
  - [x] Unit tests (`tests/phase5-compliance.test.ts`) & Playwright E2E tests (`e2e/compliance-review.spec.ts`)
- **Step 7 — Launch Gate, Simulated Live Summary & Audit Trail Integration (Complete)**
  - [x] Launch Readiness & Simulated Launch screen (`src/components/planner/LaunchScreen.tsx`) with explicit confirmation dialog (`role="dialog"`) and post-launch `SIMULATED_LIVE` summary (timestamps, channels, asset versions)
  - [x] Idempotent, transactional server-side launch (`src/lib/services/launch.service.ts`, `POST /api/campaigns/[id]/launch`) revalidating user auth, plan approval, required assets, current versions, and compliance
  - [x] Append-only `AuditLog` trail across all edits, approvals, regenerations, and launches + enterprise Activity Log (`src/components/activity/ActivityTable.tsx`) with search, action, and role filters
  - [x] Unit tests (`tests/phase6-launch-audit.test.ts`) & Playwright E2E tests (`e2e/launch-audit.spec.ts`)
- **Step 8 — Gemini Provider, Security Audit, Stretch Chat & Final Verification (Complete)**
  - [x] `GeminiGenerationProvider` (`src/lib/providers/text-generator/gemini-provider.ts`) reading `GEMINI_API_KEY` exclusively server-side with `AbortSignal.timeout(12000)`, Zod structured validation, and safe error handling; `TemplateGenerationProvider` remains fully functional offline
  - [x] Security & API audit: verified all planner routes enforce `requireMarketingUser()` (`401`/`403`), hardened `handleApiError` for malformed JSON (`400 INVALID_JSON`), confirmed zero `dangerouslySetInnerHTML`/`innerHTML`/`eval` XSS sinks, and confirmed optimistic concurrency (`updatedAt`) on mutations/launch
  - [x] Stretch plain-language `CampaignChatPanel` (`src/components/planner/CampaignChatPanel.tsx`, `POST /api/chat`) requiring explicit **Confirm** before every approval or launch
  - [x] Verification results: `prisma validate` (passed), `prisma migrate status` (3 migrations up to date), `pnpm lint` (0 errors), `pnpm typecheck` (0 errors), `pnpm test` (`10` files, `62/62` passed), `pnpm build` (passed)
