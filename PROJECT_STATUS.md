# TOGETHER — Project Status & Architecture Notes

**Tagline:** Study Together. Understand Better. Grow Together.
**Hackathon:** ANVESH (Web Development & Digital Innovation)

## 1. Completed Features
- [x] Phase 0: Next.js App Router + TypeScript strict + Tailwind CSS v4 + Firebase SSR/Session Cookie foundation
- [x] Phase 1: Firebase Auth + Squads (create & join via invite code) + FaultLine Private Assessment vertical slice
- [x] Phase 2: FaultLine deterministic classifier (24 unit tests), multi-round topic aggregation, and Collective Knowledge Heatmap
- [x] Phase 3: Private PDF upload (Firebase Storage), page-wise `unpdf` extraction, overlapping chunking, and Firestore RAG retrieval
- [x] Phase 4: Bloom AI Orchestrator (`@google/genai` + Zod + independent verifier without key access + question pool + manual fallback)
- [x] Phase 5: Resolution Notes (Bloom proposals + approval + version history + Firestore `onSnapshot` realtime), Twin Assessment, and Opt-In Peer Explainer Matching
- [x] Phase 6: Responsive SaaS UI, loading/empty states, toast notifications, security isolation, and production verification

## 2. Environment Configuration
Copy `.env.example` to `.env.local` and configure:
- Client Firebase config: `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`, `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID`
- Server Firebase Admin SDK: `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_STORAGE_BUCKET` (server-only, never exposed to client)
- Gemini AI: `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash`

## 3. Firebase Security Rules & Indexes
Deploy the Firebase rules and composite indexes in the project root:
1. `firestore.rules` — Enforces squad membership checks, blocks all client reads/writes on `question_keys`, restricts `submissions` reads to `user_id == request.auth.uid`, and allows live listeners on `quiz_rounds`, `resolution_notes`, and `squad_presence`.
2. `storage.rules` — Restricts `study-materials/<squadId>/*` reads to squad members; writes are handled by verified server APIs.
3. `firestore.indexes.json` — Composite indexes for squad-scoped queries.

## 4. Key Architecture Decisions
1. **Strict Answer-Key Isolation**: `question_keys/{questionId}` has `allow read, write: if false;` in `firestore.rules`. Only trusted server-side route handlers using `firebase-admin` (`src/lib/firebase/admin.ts`) read `question_keys`, and only after verifying squad membership and round state (`revealed`, `twin_revealed`, `closed`).
2. **FaultLine Pure Deterministic Engine**: `src/services/faultline/classifier.ts`, `src/services/faultline/state-machine.ts`, and `src/services/faultline/topic-status.ts` are pure, zero-I/O TypeScript modules.
3. **Bloom Modular Supervisor Architecture**: One server-side orchestrator (`src/ai/orchestrator/bloom.ts`) routes deterministically to four specialized workflow modules (`knowledge`, `assessment`, `verification`, `learning-coach`). Shared state mutations create pending `action_proposals` records requiring explicit squad member approval.
4. **Independent Verification**: Generated MCQs are verified by an independent Gemini call that receives ONLY the question, options, and cited source passage — never the generated correct answer key — plus deterministic checks (`deterministicCitationCheck`).

## 5. Verification Commands
```bash
npm run typecheck
npm run lint
npm test
npm run build
```

### Firestore rules tests

Use Node.js 24.12+ and Java 21+ on your PATH. Run these commands from the project root:

```bash
npm ci
npm run test:rules
```

The separate rules suite starts the Firestore emulator on 127.0.0.1:8085 using
`firebase.test.json` and the demo project `demo-together`. It loads `firestore.rules`,
seeds test data, runs the access checks, and stops the emulator. The first run
downloads the emulator. No Firebase login or production credentials are needed.
Expected permission denials can appear in the test output.
