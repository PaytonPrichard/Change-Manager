# Shift — AI-Powered Change Management Platform

## What This Project Is

Shift is an AI-native platform that automates the analytical and communication deliverables change management practitioners build by hand. It takes structured inputs about a transformation (what's changing, who's affected, current vs. future state) and uses chained Claude API calls to generate persona-level impact assessments, stakeholder heat maps, resistance predictions, and cascade-ready communications. Target users are CM consultants and internal transformation leads. The full spec lives in PLANNING.md.

## Code Quality Standards

When implementing any feature:
- Create every file mentioned in the prompt. Do not skip files or leave them as "TODO" or "implement later."
- Include all fields from the data model. Do not omit optional fields or simplify types.
- Handle error states in every component: loading, error, and empty states.
- Every API route must validate input with Zod, check auth, and return proper HTTP status codes.
- Every UI component must handle: loading state, error state, empty state, and populated state.
- Do not use "any" type anywhere. All types must be explicit.
- When a prompt references existing components or files, import from them rather than recreating or duplicating logic.
- After completing any task, list every file created or modified, any assumptions made, and confirm the build passes.

## Prompt Execution Rules

- If a prompt has multiple numbered items, implement ALL of them. Do not stop early or summarize remaining items.
- If a prompt references the data model in PLANNING.md, use the exact fields defined there. Do not simplify or omit fields.
- If a prompt asks you to create a component that displays data, include all fields from the relevant type, not just the ones that seem most important.

## Tech Stack

| Layer | Choice | Why |
|-------|--------|-----|
| Framework | Next.js 14+ (App Router, TypeScript) | Server components, API routes, file-based routing in one package. Deploys to Vercel with zero config. |
| Database | Supabase (Postgres + Auth + Storage) | Managed Postgres with built-in auth, RLS for multi-tenancy, real-time subscriptions, and file storage for exports. |
| AI | Anthropic Claude API (`claude-sonnet-4-20250514`) via `@anthropic-ai/sdk` | Primary generation model. All calls go through API routes, never client-side. |
| Styling | Tailwind CSS | Utility-first, no component library overhead. Dark theme with warm amber accents. |
| State | Zustand | Lightweight, TypeScript-friendly. Used for wizard state persistence across steps. |
| Charts | Recharts | Stakeholder heat map scatter plots. Simple API, React-native. |
| Export | `docx` lib for Word, `react-pdf` for PDF | Generate downloadable deliverables (persona impacts, comms). |
| Deployment | Vercel | Native Next.js support, edge functions, preview deploys. |

## Key Architectural Patterns

### Prompt Chaining (not monolithic prompts)
AI generation follows a 4-step chain where each step feeds the next:
1. **Analyze Change** — project + dimensions → structured change impact JSON
2. **Map Roles** — org roles + analysis → impact severity + resistance per role
3. **Generate Impact** — single role + analysis + mapping → detailed persona assessment
4. **Generate Comms** — project context + audience + tone → communication draft

Intermediate outputs are stored in the DB so users can inspect and edit at each stage.

### Zustand for Wizard State
The project creation wizard (5 steps) uses a Zustand store to persist form state across steps. This avoids prop drilling and survives client-side navigation between wizard pages.

### Supabase RLS for Multi-Tenancy
Row Level Security policies ensure users only see their own data. Every table with user data chains back to `projects.user_id`. No application-level access control needed beyond what RLS provides.

### API Routes as AI Gateway
All Claude API calls go through Next.js API routes (`/api/ai/*`). The client never holds the Anthropic API key. This also enables server-side rate limiting, error handling, and response caching.

## Data Model Overview

Six tables, all linked through `project_id`:

```
projects (root entity)
  └── org_roles (roles/personas within the org)
  └── change_dimensions (process/tech/structure current→future)
  └── persona_impacts (AI-generated per-role assessments, FK to org_roles)
  └── communications (AI-generated comms: leadership, manager, FAQ, timeline)
  └── exports (generated PDF/DOCX/PPTX files)
```

Key relationships:
- `projects.user_id` → `auth.users` (ownership, RLS anchor)
- `org_roles.project_id` → `projects` (roles belong to a project)
- `change_dimensions.affected_role_ids` → array of `org_roles` UUIDs
- `persona_impacts.role_id` → `org_roles` (one impact per role)
- All tables have `created_at` timestamps. `projects` also has `updated_at`.
- `persona_impacts` and `communications` track `ai_generated` and `user_edited` flags.

## File Structure Conventions

```
src/
  app/              — Next.js App Router pages and API routes
    (auth)/         — Auth route group (login, signup)
    (dashboard)/    — Protected route group (projects, impacts, comms)
    api/ai/         — AI generation endpoints
    api/projects/   — CRUD endpoints
  components/
    ui/             — Shared primitives (buttons, inputs, badges)
    project/        — Project-specific components
    org/            — Org chart components
    impact/         — Impact assessment components
    heatmap/        — Stakeholder heat map
    comms/          — Communication editor
  lib/
    supabase/       — Client/server helpers and generated types
    ai/             — Prompt templates, chaining logic, response parsers
    export/         — PDF, DOCX, PPTX generation
    utils.ts        — Shared utilities
  stores/           — Zustand stores
  types/            — Shared TypeScript type definitions
supabase/
  migrations/       — SQL migration files
```

## Naming Conventions

| Thing | Convention | Example |
|-------|-----------|---------|
| Files and folders | kebab-case | `project-store.ts`, `analyze-change/` |
| React components | PascalCase | `StakeholderHeatMap`, `WizardStep` |
| Functions and variables | camelCase | `generateImpact`, `projectStore` |
| TypeScript types/interfaces | PascalCase | `PersonaImpact`, `OrgRole` |
| Database tables | snake_case | `persona_impacts`, `org_roles` |
| Database columns | snake_case | `change_type`, `timeline_start` |
| Enums (DB) | lowercase snake_case values | `manager_talking_points`, `high` |
| API routes | kebab-case path segments | `/api/ai/analyze-change` |
| CSS classes | Tailwind utilities only | No custom class names |

## Constraints

- **No ORMs.** Use the Supabase client (`@supabase/supabase-js`) directly for all database operations. No Prisma, Drizzle, or Knex.
- **All AI calls go through API routes.** Never call the Anthropic API from client-side code. The API key must never be exposed to the browser.
- **AI responses must be JSON.** Prompts instruct Claude to return only valid JSON, no markdown wrapping. Responses are parsed with `JSON.parse`, not regex.
- **Prompts use XML-tagged inputs.** All prompt templates wrap input variables in XML tags for clarity and reliable extraction.
- **Store intermediate AI outputs.** Every step of the prompt chain writes its output to the database before the next step runs. Users can inspect and edit at each stage.
- **RLS is the access control layer.** Do not duplicate authorization logic in application code. If RLS policies are correct, the app trusts Supabase to enforce access.
- **No file overwrites without confirmation.** Exports should not silently overwrite existing files.
- **Streaming for long outputs.** Persona impact generation (the longest AI output) uses streaming responses.

## Design System

- Dark theme: charcoal background, warm amber/gold accents
- Minimal and editorial. No gradients, no rounded cards with heavy shadows
- Linear, structured, professional aesthetic
- Clean sans-serif typography with strong hierarchy
- Think professional services meets modern SaaS

## Build Sequence

1. Scaffolding + types + design system
2. Auth + database schema + RLS
3. Project creation wizard
4. AI analysis engine (core)
5. Persona impact dashboard (the "wow" feature)
6. Communications generator
7. Landing page
