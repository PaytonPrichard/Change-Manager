# Shift — AI-Powered Change Management Platform

## Product Vision

An AI-native platform that automates the analytical and communication
deliverables that eat 60% of a change management practitioner's time.

**V1 target user**: Change management consultants and internal transformation
leads who currently build stakeholder maps, persona impact assessments,
and change communications by hand in PowerPoint and Excel.

**Core value prop**: "I used to spend 40 hours building persona impact
assessments for a transformation. Now I spend 4."

---

## V1 Feature Set (MVP)

### 1. Project Setup
- Name the transformation (e.g., "Accelerate 2030 Implementation")
- Describe the change in plain language (structured prompts)
  - What's changing? (process, technology, structure, all three)
  - Why? (strategic rationale)
  - Who's affected? (org scope)
  - Timeline and phases

### 2. Organization Input
- Upload org chart (CSV/Excel with role, department, level, headcount)
- Or manually define roles/personas via guided form
- AI suggests persona groupings based on similarity of impact

### 3. Change Dimension Mapping
- For each change dimension (process, technology, structure):
  - Current state description
  - Future state description
  - AI identifies the delta and maps it to affected roles

### 4. AI-Generated Outputs

**Persona Impact Assessments** (the killer feature)
- For each persona/role group, generates:
  - What specifically changes for you
  - What stays the same
  - New tools/systems you'll use
  - Processes that go away
  - Processes that are new
  - Skills/training needed
  - Timeline of when changes hit
- Exportable as formatted docs

**Stakeholder Heat Map**
- Visual map of organizational risk
- Axes: level of impact × likely resistance
- Color-coded by severity
- Clickable to see reasoning

**Communication Drafts**
- Leadership announcement (strategic framing)
- Manager talking points (cascade-ready)
- Persona-specific FAQs
- Timeline communications
- All tone-adjustable (formal/conversational/urgent)

**Readiness Dashboard**
- Aggregated view across all personas
- Training needs matrix
- Risk register (auto-generated)
- Dependency map

### 5. Iterate and Export
- Edit any AI output inline
- Regenerate with adjusted context
- Export to PDF, PPTX, or DOCX
- Share via link (view-only)

---

## Technical Architecture

### Stack
- **Framework**: Next.js 14+ (App Router, TypeScript)
- **Database**: Supabase (Postgres + Auth + Storage)
- **AI**: Anthropic Claude API (claude-sonnet-4-20250514 for generation)
- **Deployment**: Vercel
- **Styling**: Tailwind CSS
- **Charts/Viz**: Recharts or D3 for heat maps
- **Export**: docx (officegen or docx lib), PDF (react-pdf)
- **State**: Zustand (lightweight, TS-friendly)

### Data Model (Supabase/Postgres)

```
projects
  id uuid PK
  user_id uuid FK → auth.users
  name text
  description text
  change_type enum (process, technology, structure, mixed)
  strategic_rationale text
  timeline_start date
  timeline_end date
  status enum (draft, active, complete)
  created_at timestamp
  updated_at timestamp

org_roles
  id uuid PK
  project_id uuid FK → projects
  title text
  department text
  level enum (executive, senior, middle, frontline)
  headcount int
  current_tools text[]
  current_processes text
  metadata jsonb
  created_at timestamp

change_dimensions
  id uuid PK
  project_id uuid FK → projects
  dimension_type enum (process, technology, structure)
  current_state text
  future_state text
  affected_role_ids uuid[]
  created_at timestamp

persona_impacts
  id uuid PK
  project_id uuid FK → projects
  role_id uuid FK → org_roles
  what_changes text
  what_stays text
  new_tools text[]
  removed_processes text[]
  new_processes text[]
  training_needs text[]
  impact_level enum (high, medium, low)
  resistance_likelihood enum (high, medium, low)
  timeline_notes text
  ai_generated boolean default true
  user_edited boolean default false
  created_at timestamp

communications
  id uuid PK
  project_id uuid FK → projects
  comm_type enum (leadership, manager_talking_points, persona_faq, timeline)
  target_audience text
  tone enum (formal, conversational, urgent)
  subject text
  body text
  ai_generated boolean default true
  created_at timestamp

exports
  id uuid PK
  project_id uuid FK → projects
  format enum (pdf, docx, pptx)
  file_url text
  created_at timestamp
```

### AI Prompt Architecture

The key insight: don't use one massive prompt. Chain smaller,
focused prompts that build on each other.

**Step 1: Change Analysis Prompt**
Input: project description + change dimensions
Output: structured JSON of change impacts by category

**Step 2: Role Mapping Prompt**
Input: org roles + change analysis output
Output: impact severity + resistance prediction per role

**Step 3: Persona Impact Generation Prompt**
Input: specific role + change analysis + severity mapping
Output: detailed persona impact assessment

**Step 4: Communication Generation Prompt**
Input: project context + target audience + tone
Output: formatted communication draft

Each step feeds the next. Store intermediate outputs in the DB
so users can inspect and edit the AI's reasoning at each stage.

---

## Project Structure

```
shift/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   └── signup/page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx              # project list
│   │   │   └── projects/
│   │   │       ├── new/page.tsx      # create project wizard
│   │   │       └── [id]/
│   │   │           ├── page.tsx      # project overview
│   │   │           ├── org/page.tsx  # org structure input
│   │   │           ├── changes/page.tsx  # change dimensions
│   │   │           ├── impacts/page.tsx  # persona impacts
│   │   │           ├── comms/page.tsx    # communications
│   │   │           └── export/page.tsx   # export center
│   │   ├── api/
│   │   │   ├── ai/
│   │   │   │   ├── analyze-change/route.ts
│   │   │   │   ├── map-roles/route.ts
│   │   │   │   ├── generate-impact/route.ts
│   │   │   │   └── generate-comms/route.ts
│   │   │   └── projects/
│   │   │       └── [...]/route.ts
│   │   ├── layout.tsx
│   │   └── page.tsx                  # landing page
│   ├── components/
│   │   ├── ui/                       # shared UI primitives
│   │   ├── project/                  # project-specific components
│   │   ├── org/                      # org chart components
│   │   ├── impact/                   # impact assessment components
│   │   ├── heatmap/                  # stakeholder heat map
│   │   └── comms/                    # communication editor
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts
│   │   │   ├── server.ts
│   │   │   └── types.ts
│   │   ├── ai/
│   │   │   ├── prompts.ts            # prompt templates
│   │   │   ├── chains.ts            # prompt chaining logic
│   │   │   └── parsers.ts           # response parsing
│   │   ├── export/
│   │   │   ├── pdf.ts
│   │   │   ├── docx.ts
│   │   │   └── pptx.ts
│   │   └── utils.ts
│   ├── stores/
│   │   └── project-store.ts          # Zustand store
│   └── types/
│       └── index.ts                  # shared TypeScript types
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql
├── public/
├── .env.local
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## Claude Code Prompts (Sequential Build Order)

### Prompt 1: Project Scaffolding

```
Create a new Next.js 14 project with the App Router using TypeScript.
Set up:
- Tailwind CSS with a professional, minimal design system
  (dark navy + warm amber accent, clean sans-serif typography)
- Supabase client configuration (server + client helpers)
- Environment variable setup for NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY, and ANTHROPIC_API_KEY
- A shared layout with sidebar navigation
- Zustand store skeleton
- TypeScript types for the core data model:
  Project, OrgRole, ChangeDimension, PersonaImpact, Communication

The app is called "Shift" — an AI-powered change management platform.
Keep the design minimal and editorial. No gradients, no rounded
cards with shadows. Think linear, structured, professional.

File structure should follow:
[paste the project structure above]
```

### Prompt 2: Auth + Database Schema

```
Set up Supabase authentication and database schema for Shift.

1. Create a Supabase migration file with the following tables:
   [paste the data model above]

2. Set up Row Level Security policies so users can only
   access their own projects and related data.

3. Create the auth pages:
   - /login with email/password + magic link
   - /signup with email/password
   - Use Supabase Auth helpers for Next.js App Router
   - Redirect to /projects after auth

4. Create a middleware.ts that protects all routes under
   /(dashboard) and redirects unauthenticated users to /login.

Keep the auth UI clean and minimal. Single column, centered,
no unnecessary decoration.
```

### Prompt 3: Project Creation Wizard

```
Build the project creation flow for Shift at /projects/new.

This should be a multi-step wizard (not a single form):

Step 1: "What's changing?"
- Project name (text input)
- Change type (radio: process, technology, structure, or mixed)
- One-paragraph description of the change (textarea)

Step 2: "Why is it happening?"
- Strategic rationale (textarea with placeholder examples)
- Timeline start and end dates (date pickers)

Step 3: "Who's affected?"
- Option A: Upload CSV of roles (columns: title, department,
  level, headcount)
- Option B: Add roles manually with a repeatable form row
  (title, department, level dropdown, headcount)
- Show a summary table of all roles added

Step 4: "What's the current vs. future state?"
- For each change dimension selected in Step 1, show a
  side-by-side input: current state (textarea) and
  future state (textarea)
- Allow adding multiple dimensions

Step 5: Review and create
- Summary of all inputs
- "Create Project" button that saves everything to Supabase
- Redirect to /projects/[id]

Use Zustand to persist wizard state across steps.
Each step should have back/next navigation.
Progress indicator at the top.
```

### Prompt 4: AI Analysis Engine (Core)

```
Build the AI analysis engine for Shift. This is the core
intelligence layer that powers all generated outputs.

Create these API routes under /api/ai/:

1. /api/ai/analyze-change (POST)
   Input: project description, change dimensions (current/future state)
   Prompt: Analyze the change and output a structured JSON with:
   - change_categories (what broad categories of change exist)
   - process_impacts (which processes are affected and how)
   - technology_impacts (which systems change)
   - structural_impacts (which reporting lines, teams, roles change)
   - key_risks (top 5 risks to successful adoption)

2. /api/ai/map-roles (POST)
   Input: org roles array + change analysis output from step 1
   Prompt: For each role, determine:
   - impact_level (high/medium/low) with reasoning
   - resistance_likelihood (high/medium/low) with reasoning
   - primary_change_drivers (which specific changes hit this role)
   Output as JSON array matching role IDs

3. /api/ai/generate-impact (POST)
   Input: single role + change analysis + role mapping
   Prompt: Generate a detailed persona impact assessment:
   - what_changes (specific, concrete, no jargon)
   - what_stays_same (reassurance, anchoring)
   - new_tools (list with brief description of each)
   - removed_processes (list of what goes away)
   - new_processes (list of what's new)
   - training_needs (specific skills/knowledge gaps)
   - timeline_notes (when each change hits this role)
   - day_in_the_life (before vs. after narrative, 3-4 sentences each)

4. /api/ai/generate-comms (POST)
   Input: project context + target audience + tone + comm_type
   Prompt: Generate communication appropriate to the type:
   - leadership: strategic framing, vision, rationale
   - manager_talking_points: bullet points for cascade meetings
   - persona_faq: Q&A format, specific to the role
   - timeline: phase-by-phase what to expect

Use the Anthropic SDK (@anthropic-ai/sdk).
Model: claude-sonnet-4-20250514.
All prompts should use XML-tagged inputs for clarity.
Parse all responses as JSON (instruct the model to return
only valid JSON, no markdown).
Store all generated outputs in Supabase with ai_generated=true.

Include error handling and rate limiting.
Use streaming for the persona impact generation since it's
the longest output.
```

### Prompt 5: Persona Impact Dashboard

```
Build the persona impact assessment page at
/projects/[id]/impacts.

This page should:

1. Show a "Generate Impacts" button that triggers the
   AI analysis chain:
   - First calls analyze-change
   - Then calls map-roles
   - Then calls generate-impact for each role (can parallelize
     up to 3 at a time)
   - Show progress: "Analyzing change... Mapping roles...
     Generating impact for [Role Name]..."

2. Once generated, display impacts as expandable cards:
   - Card header: Role title | Department | Impact level badge
     (high=red, medium=amber, low=green) | Resistance badge
   - Expanded view shows the full impact assessment in
     clean, readable sections
   - Each section has an "Edit" button that opens inline editing
   - "Regenerate" button per card to re-run AI for that role

3. Stakeholder heat map visualization:
   - Scatter plot with X axis = impact level, Y axis = resistance
   - Each dot = a role, sized by headcount
   - Color coded by department
   - Hovering shows role name and key details
   - Use Recharts for this

4. Summary stats at the top:
   - Total people affected
   - High/medium/low impact breakdown
   - Top 3 risk areas (from the AI analysis)

5. "Export All" button that generates a formatted PDF
   of all persona impacts.
```

### Prompt 6: Communications Generator

```
Build the communications page at /projects/[id]/comms.

Layout:
- Left sidebar: list of generated communications
- Right panel: selected communication in an editable view

Features:

1. "Generate Communications" button with options:
   - Type: leadership announcement, manager talking points,
     persona FAQ, timeline update
   - Audience: dropdown of roles from the project
     (or "All employees")
   - Tone: formal, conversational, urgent
   - Generate button

2. Communication editor:
   - Rich text editing (use a simple contenteditable div
     or tiptap if you want more structure)
   - "Adjust tone" button (rewrites in selected tone)
   - "Simplify" button (reduces jargon and reading level)
   - "Make more specific" button (adds role-specific detail)
   - Word count and reading time estimate

3. Communication library:
   - All generated comms listed by type and date
   - Duplicate, edit, delete
   - Export individual comm as PDF or copy to clipboard
```

### Prompt 7: Landing Page

```
Build a landing page for Shift at the root route (/).

Shift is an AI-powered change management platform.
The tagline is: "Turn strategy into adoption."

The page should communicate:
- The problem: 70% of transformations fail because change
  is managed with spreadsheets and slide decks
- The solution: AI that generates persona-level impact
  assessments, stakeholder heat maps, and cascade-ready
  communications in minutes, not weeks
- How it works: 3-step visual
  (Define the change → Map the organization → Generate everything)
- Social proof placeholder (quote blocks, empty for now)
- CTA: "Start your first project" → /signup

Design should be editorial and confident. Think professional
services meets modern SaaS. No playful illustrations.
Dark background sections alternating with light.
Strong typography hierarchy.
```

---

## Build Sequence (Recommended Order)

1. **Scaffolding + types + design system** (Prompt 1)
2. **Auth + database** (Prompt 2)
3. **Project creation wizard** (Prompt 3)
4. **AI engine** (Prompt 4) — this is the core, spend time here
5. **Persona impacts page** (Prompt 5) — the "wow" feature
6. **Communications** (Prompt 6)
7. **Landing page** (Prompt 7) — last, when you have something to show

---

## Naming Options

"Shift" is clean and available-ish, but check domains.
Other options to consider:
- **Cascade** (change cascades through orgs)
- **Turnpoint** (from the EY-Oxford research on "turning points")
- **Reframe** (reframing how change is managed)
- **Flightpath** (transformation trajectory)
- **Waypoint** (checkpoints through change)

---

## What Makes This Defensible

1. **Domain-specific AI prompts** are the moat. Generic AI can't
   generate good persona impact assessments without deeply
   structured prompts that encode change management expertise.
   Your EY experience IS the IP here.

2. **The data flywheel**: every project run through the platform
   generates training data on what good change management
   outputs look like, which roles resist which types of change,
   and which communication approaches work. Over time, the
   AI gets better at prediction and generation.

3. **Practitioner community**: if consultants and internal CM
   leads use this daily, you build a network effect around
   templates, frameworks, and shared best practices.
