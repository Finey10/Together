# TOGETHER — Intelligent Collaborative Learning Workspace

> **Study Together. Understand Better. Grow Together.**  
> Built for **ANVESH** (Domain: Web Development & Digital Innovation)

TOGETHER is an AI-powered collaborative study platform built for examination preparation. Instead of acting as another file dump or generic AI chatbot, TOGETHER helps study squads **measure what the entire group understands, surface shared misconceptions with confidence, resolve gaps using source-grounded AI, and verify mastery over time**.

![TOGETHER Architecture](./Together%20AI%20Orchestration%20Architecture.png)

---

## Core Systems

1. **TOGETHER — Collaborative Workspace**
   - Private study squads with invite codes (`TG-XXXXXX`), member rosters, and live online member presence.
   - Syllabus & topic tree extraction (from pasted text or text-based PDFs) with human review and editing before saving.
   - Private PDF material sharing with page-wise text extraction and topic tagging.

2. **FAULTLINE — Deterministic Collective-Understanding Engine**
   - Pure TypeScript classification engine (zero LLM involvement in scoring or classification).
   - Private submission workflow: members submit an answer (`A`/`B`/`C`/`D`) and confidence (`Low`/`Medium`/`High`) independently without seeing teammates' choices or answer keys.
   - Server-controlled round state machine: `open` → `locked` → `revealed` → `twin_open` → `twin_locked` → `twin_revealed` → `closed`.
   - Six deterministic classifications evaluated in strict priority order:
     1. **Insufficient Evidence** (`< 3` valid submissions)
     2. **Shared Blind Spot** (`≥ 2` members and `≥ 50%` choose the same wrong option with `≥ 2` high-confidence selections)
     3. **Solid** (all correct, zero `low` confidence)
     4. **Fragile** (all correct, at least one `low` confidence)
     5. **Split Understanding** (`≥ 3` distinct options selected, or no reliable confident correct member)
     6. **Knowledge Gap** (mixed results with at least one `medium`/`high` confidence correct member)
   - Multi-round topic status aggregation (`Unassessed`, `Insufficient Evidence`, `Weak`, `Fragile`, `Solid`), separate post-discussion twin improvement tracking, and opt-in peer explainer suggestions without public rankings.

3. **BLOOM — Modular AI Orchestrator & RAG Pipeline**
   - Server-side supervisor (`src/ai/orchestrator/bloom.ts`) with deterministic intent routing across four specialized workflow modules:
     - **Knowledge Research Module:** Retrieves page-numbered chunks from squad-scoped PDFs in Firestore.
     - **Assessment Generation Module:** Generates diagnostic MCQs with misconception-tagged distractors, citations, and isomorphic Twin Questions using Zod-validated structured outputs.
     - **Verification Module:** Runs deterministic citation checks (document ID, page bounds, verbatim/overlap quote check) plus an independent Gemini verification pass that **never receives the generated answer key**.
     - **Learning Coach Module:** Explains group misconceptions and proposes Resolution Notes for explicit student approval.

---

## Security & Privacy Architecture

- **Server-Side Authentication (`scrypt` + Signed `HttpOnly` Cookies):**
  - Passwords are salted and hashed with `crypto.scryptSync` and verified with `crypto.timingSafeEqual` (`src/lib/auth/password.ts`).
  - Sessions use HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax` `__session` cookies (`src/lib/auth/session.ts`) verified server-side on every protected page and API route—no client-side auth network calls required.
- **Strict Answer-Key Isolation:** `question_keys/{questionId}` and `users/{uid}` are locked down (`allow read, write: if false;` in `firestore.rules`). Only server-side API routes via `firebase-admin` read answer keys, and only after verifying squad membership and reveal state.
- **Private Submissions:** `submissions/{roundId}_{stage}_{uid}` uses deterministic composite IDs inside Firestore transactions to enforce one submission per member per stage. Group results are exposed exclusively via anonymous `round_aggregates`.
- **Private Storage & Untrusted Document Isolation:** PDFs are uploaded server-side to private Firebase Storage (`study-materials/<squadId>/...`), accessed via short-lived signed URLs after membership verification, and wrapped in `<UNTRUSTED_STUDY_SOURCE>` delimiters before reaching Gemini so uploaded text cannot act as prompt instructions.
- **Propose-Only AI Mutations:** Bloom never mutates shared squad knowledge directly; it creates pending `action_proposals` requiring explicit squad member approval.

---

## Technology Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript (strict mode)
- **Styling & Charts:** Tailwind CSS v4, Lucide Icons, Recharts
- **Authentication:** Native server-side `scrypt` + HMAC-SHA256 `__session` cookies
- **Database & Storage:** Cloud Firestore & Firebase Storage via server-side `firebase-admin`
- **AI & Validation:** Groq (`llama-3.3-70b-versatile`) with automatic Google Gemini (`@google/genai`) fallback, Zod (`zod`, `zod-to-json-schema`)
- **PDF Processing:** `unpdf` (page-wise text extraction, rejects scanned/image-only PDFs)
- **Testing:** Vitest (`vitest`)

---

## Folder Structure

```text
src/
  ai/
    orchestrator/       # Bloom supervisor & deterministic intent router
    providers/          # Swappable AIProvider interface + Gemini implementation
    schemas/            # Zod schemas for structured AI outputs
    workflows/          # knowledge, assessment, verification, learning-coach
  app/
    api/                # Server route handlers (auth, presence, squads, rounds, bloom, etc.)
    auth/               # Sign-in and Sign-up pages
    dashboard/          # Student dashboard (squads, invite join, exams, activity)
    squads/             # Squad creation & 8-tab collaborative workspace
  components/           # Modular client UI components & Recharts visualizations
  lib/
    api/                # Standardized HTTP error handling
    auth/               # Password hashing, signed session cookies & squad auth guards
    firebase/           # Server-only Firebase Admin SDK (Firestore + Storage)
    validation/         # Shared Zod request schemas
  services/
    assessments/        # Round state machine persistence & anonymous reveal
    documents/          # Page-wise PDF extraction & Firestore chunking
    faultline/          # Pure deterministic classifier, state machine & topic status
    proposals/          # Approval workflow for Bloom proposals
    rag/                # Squad-scoped keyword/topic passage retrieval
    squads/             # Squad creation, invite joining & activity logging
    topics/             # Syllabus topic extraction
  types/                # Shared domain TypeScript interfaces
tests/
  unit/                 # FaultLine classifier (24 edge cases), topic status & RAG/citation tests
firestore.rules         # Firestore access control & key isolation rules
firestore.indexes.json  # Composite Firestore indexes
storage.rules           # Firebase Storage access control rules
```

---

## Local Setup & Configuration

### 1. Prerequisites
- Node.js `20+` (tested on `v22.19.0`) and `npm`
- A Firebase project with **Cloud Firestore (`(default)` database)** and **Firebase Storage** enabled
- A Google Gemini API key

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your credentials (never commit `.env.local` or service account `.json` files):

```env
# Firebase Admin SDK (Server-Side Only)
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_STORAGE_BUCKET=

# Optional Session Signing Secret (recommended for production)
SESSION_SECRET=

# AI Configuration (Server-Side Only — Groq primary for speed, Gemini fallback)
GROQ_API_KEY=
GROQ_MODEL=llama-3.3-70b-versatile

GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash
GEMINI_VERIFIER_MODEL=gemini-3.5-flash

NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 4. Provision Firestore & Storage in Firebase Console
1. Open your project in the **Firebase Console** → **Firestore** → **Create database** (keep the database ID as **`(default)`**, choose **Standard edition** and **Production mode**).
2. Open **Databases and storage → Storage → Get started** to provision the storage bucket.
3. Publish `firestore.rules`, `storage.rules`, and `firestore.indexes.json` in the Firebase Console (or via `firebase deploy --only firestore,storage`).

### 5. Run Locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Verification & Testing

Run the full quality suite:

```bash
npm run typecheck   # TypeScript strict check (tsc --noEmit)
npm run lint        # ESLint
npm test            # 38 Vitest unit tests (FaultLine 24 edge cases, state machine, topic status, RAG/citations)
npm run build       # Production Next.js build
```

---

## 5-Minute Hackathon Demo Walkthrough

1. Sign up two or more student accounts in separate browser sessions (e.g., regular + incognito) at `/auth/sign-up`.
2. Student A creates an **Operating Systems** squad and shares the `TG-XXXXXX` invite code; teammates join from `/dashboard`.
3. Add or extract a **Deadlocks** topic in **Topics**, and upload a text-based PDF in **Materials**.
4. In **Assessments**, prepare a verified question pair with **Bloom** (or add a manual question + Twin Question fallback) and click **Start Round**.
5. Each member opens `/squads/[squadId]/rounds/[roundId]` and submits an answer + confidence level privately while watching live submission progress update.
6. Click **Lock Round** → **Reveal & Classify** to view the anonymous distribution chart, FaultLine classification, and source citation.
7. Open **Bloom** to inspect the retrieved source passage and approve the proposed **Resolution Note** in **Resolution Notes**.
8. Return to the round, launch the **Twin Question**, re-submit, reveal, and view updated mastery & peer explainer suggestions in **FaultLine** and **Heatmap**.

---

## Deploying to Vercel

1. Import the GitHub repository into Vercel.
2. Add all variables from `.env.example` under **Project Settings → Environment Variables** (including a strong `SESSION_SECRET`).
3. Deploy — `next.config.ts` marks `unpdf` and `firebase-admin` in `serverExternalPackages` for clean serverless bundling.
