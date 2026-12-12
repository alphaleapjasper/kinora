# Kinora: Technical Design

| | |
|---|---|
| **Version** | 2.0 draft, 10 Dec 2026 (supersedes v1.0 of the same date) |
| **Scope** | The production architecture, and exactly what the prototype in this repository implements today |
| **Owner** | Engineering lead |
| **Companion docs** | [PRD.md](./PRD.md) (what and why) · [RESEARCH.md](./RESEARCH.md) · [SOURCE_REVIEW.md](./SOURCE_REVIEW.md) · [requirements/RTM.md](./requirements/RTM.md) (build status of every requirement) |

**Contents:** [0 How to read](#0-how-to-read-this-document) · [1 Design goals](#1-design-goals-and-constraints) · [2 Architecture](#2-architecture) · [3 Stack and licences](#3-stack-and-licences) · [4 Project document](#4-project-document) · [5 Command bus](#5-command-bus-undo-and-sync) · [6 Director](#6-the-director-agent) · [7 Workflow engine](#7-workflow-graph-and-execution-engine) · [8 Model gateway](#8-model-gateway-and-router) · [9 Consistency](#9-character-and-style-consistency-pipeline) · [10 Composition and export](#10-composition-preview-render-and-export) · [11 Data](#11-data-model-and-credit-ledger) · [12 APIs](#12-apis) · [13 Storage](#13-storage-and-media) · [14 Auth](#14-authentication-and-tenancy) · [15 Security](#15-security) · [16 Safety](#16-safety-moderation-and-privacy) · [17 Observability](#17-observability) · [18 Rate limits](#18-rate-limits-and-quotas) · [19 Reliability](#19-reliability-and-disaster-recovery) · [20 Repository](#20-repository-structure) · [21 Testing](#21-testing-strategy) · [22 Requirements tracking](#22-requirements-tracking) · [23 Milestones](#23-milestones) · [24 Deliverables](#24-engineering-deliverables) · [25 Decisions](#25-technical-decisions)

---

## 0. How to read this document

- The conventions are the PRD's (§0): RFC 2119 keywords, stable IDs, M/O and phase.
- **Technical requirements** are `TR-<area>-<nnn>`. **Engineering deliverables** are `DL-<nnn>`.
- TR tables have five columns: **ID**, **Requirement**, **Traces** (the PRD IDs it serves, or "—"), **M/O** and **Ph**.
- Build status lives in [`requirements/status.csv`](./requirements/status.csv), not here. `npm run req:check` validates the IDs, the traces and the status evidence, and regenerates the RTM.
- "Prototype" means the code in this repository today. "Production" means the system the PRD's Phase 1 launches.

---

## 1. Design goals and constraints

| Goal | Target | Driven by |
|---|---|---|
| One document | Story, Canvas and Edit are projections of one project document changed only by commands | D-13, FR-CAN-014 |
| Parity | Every Director tool is a command the UI also uses | FR-AGT-011 |
| Honest money | Quote before spend, hold, capture ≤ quote, release on failure, zero double charges | FR-CRD-003, NFR-REL-004 |
| Model agility | Add, re-price or retire a model by changing data, not code | FR-CRD-016, FR-GEN-028 |
| Preview equals export | One composition renders the browser preview and the server MP4 | AC-010 |
| Pay once per output | Content-addressed cache; remixes regenerate only what changed | FR-GEN-014, FR-RMX-012 |
| Responsive editing | Edits ≤ 50 ms p95; scrub ≤ 100 ms p95 | NFR-PRF-002, NFR-PRF-003 |
| Safety by construction | Moderation at four layers, consent records, C2PA on every export | FR-SAF-001 to FR-SAF-004, FR-PUB-009 |
| Works without keys | Demo Director and demo provider exercise every flow offline | FR-AGT-051, FR-GEN-023 |

---

## 2. Architecture

### 2.1 Prototype (as built)

The prototype is a single Next.js app. All project state lives in the browser (localStorage). Two route handlers talk to outside services.

```
Browser (Next.js client)
  Home · Explore · Studio (Story | Canvas | Edit | Export) · Director dock (every screen)
  useProjects (zustand + persist + zundo, 100-step history) ── commands.ts ── generation.ts
  useWallet (balance, hold, capture, refund)   useUI (approvals, toasts, playhead, render job)
  KinoraComposition in @remotion/player  ·  @xyflow/react canvas  ·  demo art (art.ts)
        │ POST /api/agent (SSE)                      │ POST /api/generate
        ▼                                            ▼
  Route handler: Claude Messages API stream    Route handler: fal queue (image, video)
  (or rule-based demo Director, no key)        (501 when FAL_KEY is not set; demo provider used)
```

| Module | Responsibility |
|---|---|
| `src/lib/types.ts` | Project document v1 types |
| `src/lib/store.ts` | Project store (persist + temporal undo), wallet, UI state |
| `src/lib/commands.ts` | Every project mutation as a named function; the UI and the Director call these |
| `src/lib/agent/tools.ts` | The Director's 19 tools with Zod schemas; spending tools flagged |
| `src/lib/agent/executor.ts` | Validates tool input and applies it through commands |
| `src/lib/agent/client.ts` | Browser-side streaming loop, approvals, loop caps, threads per project |
| `src/lib/agent/context.ts` | Per-turn snapshot (screen, selection, credits, compact project) |
| `src/lib/agent/system.ts` | The Director's system prompt |
| `src/lib/agent/demo.ts` | Rule-based offline Director |
| `src/app/api/agent/route.ts` | Server: Claude streaming, refusal fallback, demo fallback |
| `src/lib/generation.ts` | Plan, approve, execute (3 workers), fallback, refund, workflow runs, simulated export |
| `src/lib/router.ts` | Model registry, shot needs, routing, fallback choice |
| `src/lib/cost.ts` | Estimates per tier and kind; render prices |
| `src/lib/prompt.ts` | Deterministic shot-prompt compiler, kids-safe negatives |
| `src/lib/nodes.ts` | Canvas node specs, port colours, connection rules |
| `src/lib/templates.ts` | 24 workflow templates and `projectFromTemplate` |
| `src/lib/actions.ts` | High-level flows: start from idea, template, remix, duplicate, delete |
| `src/components/video/KinoraComposition.tsx` | The composition used by the preview |
| `src/app/api/generate/route.ts` | fal queue adapter for real image and video |
| `src/server/db/schema.ts`, `drizzle/` | Postgres schema (auth, workspaces, projects, revisions, credit ledger) and SQL migrations |
| `src/server/auth.ts`, `src/server/session.ts` | Better Auth (magic link, optional Google and Apple), session and workspace resolution, 18+ gate |
| `src/server/projects.ts` | Server projects: optimistic revisions, conflicts, Trash, version history and restore |
| `src/server/ledger.ts` | Credit ledger: quote, approval token, reserve, consume, release, lots, sweeper, reconciliation |
| `src/lib/account.ts` | Browser side of accounts: sign-in, sync engine with conflict copies, Trash and history calls |
| `src/lib/plan.ts` | Pure pricing shared by the browser and the server (the server re-prices every quote) |
| `src/app/api/{auth,config,me,projects,credits,quotes,reservations,cron}` | Route handlers for the above |

**Two modes.** Without `DATABASE_URL` the app runs exactly as the local-first prototype (guest mode). With it, signed-in users' projects save to Postgres within 1.5 s and every spend goes through the server ledger; guests can still use the app, and their projects move to the account on first sign-in.

### 2.2 Production (target)

```
Browser (Next.js)  ── command API (REST) ── SSE (agent runs, job events, project channel)
        │
API tier (Next.js route handlers)
  /api/projects /api/commands /api/agent /api/templates /api/assets /api/credits /api/exports /api/webhooks
        │                        │                               │
Postgres + RLS          Durable workflow engine            Redis
(documents, command     (Trigger.dev v4 at MVP; D-T2)      (rate limits, SSE fan-out,
 log, ledger, assets,    runGraph · runNode · ingest ·      locks)
 templates, agent runs)  render · QA · moderation · sweepers
                                 │
              ┌──────────────────┼────────────────────────┐
        Model gateway      Moderation service      Render service
        (catalog, router,  (text, image, frame,    (Remotion Lambda or HyperFrames; D-14)
         adapters, health)  audio; kids profile)    + FFmpeg post + C2PA signer
              │
  fal (aggregator) · Google Vertex (Veo, Imagen) · BytePlus (Seedance, Seedream) · Kling · Runway
  · ElevenLabs (voice, music, SFX) · sync (lip-sync) · self-hosted GPU (open models) for Draft
              │
Object storage (R2 or S3, private) + CDN with signed URLs; content-addressed keys
```

### 2.3 Key flows

1. **Idea to storyboard.** Home creates a project → the Director run streams `create_storyboard` → the command is applied → Story renders cards as the input streams.
2. **Generate.** The Director or UI asks for a quote → the server returns line items and a `quote_id` → the user approves → the server issues an approval token and reserves credits → `runGraph` executes dirty nodes → each node consumes from the reservation → the remainder is released.
3. **Remix.** Slot values change → new input hashes → cache lookup → only misses are quoted and run.
4. **Export.** QA → render the same composition → loudness normalise → mux → C2PA sign → output review → notify.

### 2.4 Architecture requirements (TR-ARC)

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-ARC-001 | The UI and the Director MUST mutate projects only through the command layer. | FR-AGT-011, D-13 | M | 1 |
| TR-ARC-002 | Story, Canvas and Edit MUST read from the same project document. | FR-CAN-014 | M | 1 |
| TR-ARC-003 | The app MUST run end to end with no API keys, using the demo Director and demo provider. | FR-AGT-051, FR-GEN-023 | M | 1 |
| TR-ARC-004 | Provider keys MUST be used only on the server. | NFR-SEC-003 | M | 1 |
| TR-ARC-005 | Projects MUST be stored server-side in Postgres with the browser as a cache. | FR-ACC-005 | M | 1 |
| TR-ARC-006 | Long work (generation, render, QA, moderation) MUST run in a durable workflow engine, not in request handlers. | NFR-REL-002 | M | 1 |
| TR-ARC-007 | The Explore page MUST be statically pre-rendered. | FR-EXP-012 | O | 1 |
| TR-ARC-008 | Project screens MUST wait for local state to hydrate before rendering. | FR-UX-019 | M | 1 |

---

## 3. Stack and licences

### 3.1 Chosen stack

| Layer | Choice | Rejected options and why |
|---|---|---|
| App | Next.js 16 (App Router, cacheComponents), React 19, TypeScript strict | Remix (smaller ecosystem for our needs); SPA + separate API (two deploys) |
| Styling | Tailwind CSS 4, design tokens, Geist and Instrument Serif | CSS-in-JS (runtime cost) |
| State | Zustand 5 + zundo (temporal undo), Immer patches in production | Redux (boilerplate); Yjs from day one (complexity before collaboration is needed; Phase 3) |
| Canvas | @xyflow/react 13 (MIT) | tldraw (licence key for commercial use); custom (time) |
| Drag and drop | Native HTML5 in the prototype; dnd-kit (MIT) in production for keyboard sensors | react-beautiful-dnd (unmaintained) |
| Composition and preview | Remotion 4 (`remotion`, `@remotion/player`) | HyperFrames (Apache-2.0, HTML to MP4; kept as the alternative in D-14); Twick and ClipKit (young; licences unverified) |
| Media in the browser | Mediabunny (MPL-2.0) + WebCodecs | ffmpeg.wasm (GPL/LGPL builds, large, slow) |
| Validation | Zod 4 for commands, tools and API | Hand-written validators |
| Director model | Claude Opus 5.5 through `@anthropic-ai/sdk`, behind one adapter; final default chosen by eval (D-05) | Hard-coding one vendor |
| Workflow engine | Trigger.dev v4 at MVP (TypeScript tasks, queues with concurrency keys) | Temporal (stronger at scale, more operations work; revisit in Phase 3); Inngest (similar; fewer queue controls) |
| Database | Postgres (Neon or RDS) with RLS; Drizzle ORM | Firestore (no relational ledger); Supabase is acceptable if RLS is kept |
| Cache and limits | Redis (Upstash or ElastiCache) | In-process (does not scale) |
| Storage | Cloudflare R2 (no egress fees) or S3, with CDN | — |
| Auth | Better Auth or Clerk (D-T4) | Rolling our own |
| Payments | Stripe (Checkout, Billing, webhooks) | — |
| Provenance | c2pa-rs / c2pa-node | Custom manifests (not verifiable) |
| Observability | OpenTelemetry, Sentry, Grafana or Honeycomb | — |

### 3.2 Licence audit

| Component | Licence | Commercial use | Action |
|---|---|---|---|
| Remotion | Remotion licence: free for individuals and companies up to 3 people; a company licence is required above that | Paid licence needed for production | Budget the company licence, or switch per D-14 |
| HyperFrames (HeyGen) | Apache-2.0 | Yes | Evaluate in VAL-009 |
| @xyflow/react | MIT | Yes | None |
| Mediabunny | MPL-2.0 | Yes (file-level copyleft on changes to its files) | Keep unmodified, or publish changes to its files |
| ffmpeg (server) | LGPL-2.1+ (GPL if built with GPL parts) | Yes with an LGPL build | Use an LGPL build; no GPL encoders such as x264 unless the service is not distributed |
| dnd-kit | MIT | Yes | None |
| Zustand, zundo, Zod, nanoid, motion, lucide-react | MIT or ISC | Yes | None |
| Next.js, React | MIT | Yes | None |
| tldraw | Custom licence with a key for commercial use | Paid | Not used |
| Twick, ClipKit | Not verified | Unknown | Do not adopt without a licence check |

### 3.3 Stack requirements (TR-STK)

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-STK-001 | TypeScript MUST run in strict mode and `tsc --noEmit` MUST pass. | NFR-MNT-001 | M | 1 |
| TR-STK-002 | Every third-party dependency MUST have a recorded licence before release, and copyleft licences MUST be reviewed. | NFR-CMP-007 | M | 1 |
| TR-STK-003 | A Remotion company licence MUST be in place before commercial launch, or the render engine MUST be switched (D-14). | NFR-CMP-007 | M | 1 |
| TR-STK-004 | Dependencies MUST be pinned with a lockfile and scanned for vulnerabilities in CI. | NFR-SEC-001 | M | 1 |

---

## 4. Project document

### 4.1 Version 1 (prototype, `src/lib/types.ts`)

```ts
type Format = 'short' | 'reel' | 'drama' | 'kids' | 'ad' | 'explainer' | 'music' | 'story';
type Aspect = '9:16' | '16:9' | '1:1';
type Tier = 'draft' | 'balanced' | 'cinematic';

interface Project {
  id; title; logline; format: Format; aspect: Aspect; fps: 30;
  templateId?; remixOf?;
  bible: { style: StyleBible; cast: Character[] };
  scenes: Scene[];                 // ordered; drives the video track
  overlays: TextOverlay[];         // text track
  audio: { music?: MusicTrack; voiceover: boolean; captions: CaptionStyle | null };
  graph: { nodes: WorkflowNode[]; edges: WorkflowEdge[] };
  slots: RecipeSlot[];             // { key, label, value, placeholder }
  settings: { tier: Tier; kidsSafe: boolean; budgetCredits: number; autoApproveBelow: number };
  createdAt; updatedAt;
}
interface Scene { id; title; narration; visual; shot; camera; durationSec; characterIds; transition;
                  keyframe?: AssetRef; clip?: AssetRef; voice?: AssetRef; status }
interface AssetRef { id; kind: 'image' | 'video' | 'audio'; url; model; cost; createdAt; demo? }
```

### 4.2 Version 2 (production)

Version 2 normalises entities into maps keyed by ID, separates **scenes** (story units) from **shots** (generation units), keeps every **take**, and stores timeline positions in **frames**.

```ts
interface ProjectDocV2 {
  schemaVersion: 2; id; workspaceId; revision: number;
  meta: { title; logline; format; language: string /* BCP-47 */; aspect: '9:16'|'16:9'|'1:1'|'4:5'; fps: 24|25|30|60 };
  lineage: { templateId?; templateVersion?; remixOfProjectId?; seriesId?; episode? };
  brief: { goal; audience; ageBand?; platform; targetSec; tone };
  bible: {
    characters: Record<Id, Character>;     // + turnaround, wardrobe[], voiceId, likeness, consentId?, locked
    locations: Record<Id, Location>;
    products: Record<Id, Product>;
    style: { presetId; palette[]; lighting; lens; negatives[]; refs: AssetId[]; notes };
    brandKitId?;
  };
  scenes: Record<Id, Scene>; sceneOrder: Id[];        // narration, dialogue[], beat?, characterIds[]
  shots: Record<Id, Shot>;                              // sceneId, shotType, camera, durationFrames, tierOverride?,
                                                        // promptOverride?, refs, takes: TakeId[], selectedTake?, pinned
  takes: Record<Id, Take>;                              // assetId, model, modelVersion, inputHash, seed, cost, qa
  timeline: { tracks: Record<Id, Track>; trackOrder: Id[]; clips: Record<Id, Clip> };
                                                        // clip: trackId, source (take | asset | text | caption),
                                                        // startFrame, inFrame, outFrame, speed, volume, fades, keyframes[]
  audio: { musicMood?; voiceover: boolean; duckDb: number; loudnessTarget: -14 };
  captions: { enabled; style; source: 'tts' | 'asr' | 'script'; cues: Record<Id, Cue> };
  graph: { nodes: Record<Id, Node>; edges: Record<Id, Edge> };   // node.inputs bind to doc paths or edges
  slots: Record<Id, Slot>;                              // type, label, path(s), default, required
  settings: { tier; kidsSafe; budgetCredits; autoApproveBelow; uiMode: 'simple'|'pro' };
}
```

### 4.3 Invariants

`validateDoc()` runs after every command. A command that breaks an invariant is rejected.

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-DOC-001 | Every scene ID in the scene order MUST exist, and each scene MUST appear exactly once. | FR-STO-005 | M | 1 |
| TR-DOC-002 | Every shot's scene MUST exist; every clip's track MUST exist; clips on one track MUST NOT overlap except inside transitions. | FR-TL-005 | M | 1 |
| TR-DOC-003 | Graph edges MUST reference existing nodes and compatible ports, and the graph MUST be acyclic. | FR-CAN-005 | M | 1 |
| TR-DOC-004 | Scene character IDs MUST reference existing characters; removing a character MUST remove it from scenes. | FR-BIB-001 | M | 1 |
| TR-DOC-005 | With kids-safe on, the style preset and every voice MUST come from the kids-safe lists. | FR-KID-003, FR-KID-004 | M | 1 |
| TR-DOC-006 | Every slot binding MUST resolve to an existing document path. | FR-RMX-001 | M | 1 |
| TR-DOC-007 | Scene durations MUST stay within 1–15 s and be multiples of 0.5 s. | FR-STO-012 | M | 1 |
| TR-DOC-008 | A real-person likeness MUST reference an active consent record. | FR-BIB-007, FR-SAF-005 | M | 1 |
| TR-DOC-009 | The document MUST carry a schema version, and loaders MUST migrate older versions forward, never backward. | FR-ACC-005 | M | 1 |
| TR-DOC-010 | Prompt compilation MUST be deterministic and versioned (`promptCompilerVersion`), so the same inputs give the same prompt. | FR-CMP-008 | M | 1 |
| TR-DOC-011 | Changing a scene's visual or shot MUST mark its video stale and keep the keyframe as a stale preview. | FR-STO-021 | M | 1 |
| TR-DOC-012 | Every generated asset reference MUST record model, cost and creation time; production adds model version, seed, input hash and moderation result. | FR-GEN-019 | M | 1 |
| TR-DOC-013 | A v1 → v2 migration MUST convert every prototype project without loss and be covered by fixture tests. | FR-ACC-005 | M | 1 |

---

## 5. Command bus, undo and sync

### 5.1 Command model

A command is `{ type, payload }`, validated by Zod and applied by a pure handler. In production each handler returns Immer patches and inverse patches, plus optional **effect intents** (for example "enqueue regeneration of shot X") that the server runs after commit.

```ts
interface CommandEnvelope {
  txId: string;               // idempotency key for the whole transaction
  baseRevision: number;       // the revision the client edited
  actor: { kind: 'user' | 'director' | 'system'; userId?; agentRunId? };
  label: string;              // "Director: made scene 3 funnier"
  commands: Command[];        // applied atomically
  approval?: { quoteId; token };   // required when any effect spends credits
}
```

Command families: `project.*`, `scene.*`, `shot.*`, `take.*`, `bible.*` (character, location, product, style), `timeline.*` (clip, overlay, track, captions, audio), `graph.*`, `slot.*`, `generate.*` (request, cancel), `export.*`, `nav.*` (client only).

### 5.2 Sync

MVP is single-writer per project with optimistic concurrency. The client applies a transaction locally, then posts it. The server applies it if `baseRevision` equals the current revision. Otherwise it returns **409** with the commands since `baseRevision`; the client rebases its pending transaction over them and retries. Every accepted transaction is appended to `project_commands`, and a snapshot is written every 50 revisions.

### 5.3 Requirements (TR-CMD)

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-CMD-001 | Every project mutation MUST be a named command with a validated payload. | FR-AGT-011 | M | 1 |
| TR-CMD-002 | The prototype MUST record every command in the temporal store so undo and redo cover UI and Director edits (100 steps). | FR-UX-003 | M | 1 |
| TR-CMD-003 | Undo MUST NOT remove generated assets from storage or the ledger. | FR-UX-004 | M | 1 |
| TR-CMD-004 | All commands from one Director step MUST commit as one transaction with one undo entry. | FR-AGT-014 | M | 1 |
| TR-CMD-005 | Production handlers MUST return patches and inverse patches, and `apply(inverse(apply(doc)))` MUST equal `doc` (property-tested). | FR-UX-003 | M | 1 |
| TR-CMD-006 | Transactions MUST carry `txId`, `baseRevision`, `actor` and `label`; a repeated `txId` MUST return the earlier result. | FR-AGT-016 | M | 1 |
| TR-CMD-007 | A stale `baseRevision` MUST return 409 with the missing commands, and the client MUST rebase and retry. | FR-UX-018 | M | 1 |
| TR-CMD-008 | Accepted transactions MUST be appended to an immutable command log, with a snapshot every 50 revisions. | FR-ACC-011 | M | 1 |
| TR-CMD-009 | Commands with spending effects MUST be rejected without a valid approval token bound to their quote. | FR-AGT-037, NFR-SEC-005 | M | 1 |
| TR-CMD-010 | `validateDoc()` MUST run after every transaction and reject one that breaks an invariant. | TR-DOC-001 | M | 1 |
| TR-CMD-011 | Edits MUST be saved locally at once and to the server within 2 s, queued while offline. | FR-UX-005, NFR-REL-006 | M | 1 |
| TR-CMD-012 | Restoring a version MUST be a new transaction (history is never rewritten). | FR-ACC-011 | M | 1 |
| TR-CMD-013 | Commands MUST refuse to set kids-safe off when the actor is the Director. | FR-AGT-036, FR-KID-007 | M | 1 |
| TR-CMD-014 | Commands MUST refuse a spend that would exceed the project's budget cap. | FR-CRD-006 | M | 1 |

---

## 6. The Director (agent)

### 6.1 Shape

The Director's tools change live, in-browser state, and some spend money. So it uses the **Messages API with a manual streaming loop**: the server streams the model, the browser validates and runs tools against the project store, then sends results back. Approval is a human click, outside the model. A hosted agent loop is reserved for long background jobs such as "make all 10 episodes overnight" (Phase 3).

### 6.2 Protocol

```
Browser                                    /api/agent                              Model API
 POST {messages, context, screen}  ─────▶  system + tools (cached) + context ────▶ stream
 ◀── SSE: mode, text deltas, tool input deltas, final message  ◀─────────────────
 validate tool input (Zod) → class gate (§6.4) → apply command(s) → tool_result
 POST {messages + assistant turn + tool_results, fresh context} ───▶ … until end_turn or caps
```

- The client owns the transcript and sends assistant content blocks back unchanged.
- Large-input tools (`create_storyboard`, `remix_project`) use eager input streaming so cards render while the input streams. Inputs are validated before execution; `max_tokens` and `refusal` stop reasons are checked before any tool runs, and a tool input cut off at `max_tokens` is an error, not a partial command.
- Refusal fallback re-serves a safety decline on a fallback model inside the same call.
- Effort is `medium` for chat turns and `high` for whole-episode planning.

### 6.3 Context

- **Cached prefix:** persona and principles, format playbooks, prompt-compilation rules, safety rules, then the tools in a fixed order.
- **Per turn, after the cache breakpoint:** `<screen>`, `<selection>`, credits available, and a compact project digest (IDs, titles, durations, statuses, cast, style; 300–800 tokens). Production adds a `read_project(path)` tool for details so the digest stays small.
- **Memory (production):** project decisions and user preferences in `agent_memory`, shown in a "What I remember" panel the user can edit.

### 6.4 Tool catalog and action classes

Classes follow PRD §10. `R` read/navigate, `E` free edit, `S` spend, `D` destructive, `X` external, `F` forbidden.

| Tool | Class | Prototype | Notes |
|---|---|---|---|
| `create_storyboard` | E | Built | Replace or append; eager input streaming |
| `update_scene` | E | Built | Visual or shot change marks the video stale |
| `add_scene`, `delete_scene`, `reorder_scenes` | E | Built | |
| `add_character` | E | Built | |
| `update_style` | E | Built | |
| `set_project` | E | Built | Must not turn kids-safe off (TR-AGT-012) |
| `add_text_overlay`, `set_music`, `set_captions` | E | Built | |
| `add_workflow_node`, `connect_workflow_nodes` | E | Built | |
| `navigate` | R | Built | Screens and Explore filters |
| `remix_project` | E | Built | Creates a project; running it is a separate spend |
| `estimate_cost` | R | Built | Dry run, no hold |
| `generate_assets` | S | Built | Keyframes, video, voice, music |
| `run_workflow` | S | Built | Whole graph or downstream of a node |
| `export_video` | S | Built (simulated render) | |
| `read_project` | R | Target | Path-scoped details |
| `update_character`, `remove_character` | E | Target (commands exist) | |
| `trim_clip`, `split_clip`, `move_clip`, `set_transition` | E | Target | Timeline edits by voice |
| `select_take`, `pin_take` | E | Target | |
| `request_variations`, `generate_character_sheet` | S | Target | |
| `set_voice`, `translate_captions` | E or S | Target | Translation of captions is free; dubbing spends |
| `propose_plan` | R | Target | Plan card for multi-step goals |
| `ask_user` | R | Target | Up to 3 questions with answer chips |
| `show_me` | R | Target | Highlights the UI control for an action |
| `undo_last` | E | Target | Reverts the Director's last transaction |
| `templatize_project`, `batch_remix` | E, S | Target (Phase 2) | |
| `publish` | X | Target (Phase 3) | Always user-confirmed |
| Buy credits, change plan, raise caps, delete project, turn safety off | F | — | No tool exists; the Director explains and links |

### 6.5 Requirements (TR-AGT)

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-AGT-001 | `/api/agent` MUST stream model output to the browser as server-sent events. | FR-AGT-003 | M | 1 |
| TR-AGT-002 | Each request MUST include screen, selection, credits and a compact project digest after the cached prefix. | FR-AGT-004 | M | 1 |
| TR-AGT-003 | The system prompt and tool definitions MUST be stable and cached. | NFR-PRF-004 | M | 1 |
| TR-AGT-004 | Tool inputs MUST be validated with the same Zod schemas the commands use. | FR-AGT-012 | M | 1 |
| TR-AGT-005 | Spending tools MUST be flagged in one list and gated by an approval card unless under the auto-approve threshold. | FR-AGT-032, FR-AGT-034 | M | 1 |
| TR-AGT-006 | A user message MUST be capped at 8 model iterations and 12 tool calls, with a plain message when a cap is hit. | FR-AGT-049 | M | 1 |
| TR-AGT-007 | A stop control MUST abort the stream and leave no half-applied transaction. | FR-AGT-009 | M | 1 |
| TR-AGT-008 | A tool input truncated at `max_tokens` MUST be rejected, not executed. | FR-AGT-012 | M | 1 |
| TR-AGT-009 | Refusal fallback MUST be enabled, and a remaining refusal MUST be explained to the user. | FR-AGT-050 | M | 1 |
| TR-AGT-010 | With no credentials, or when credentials are rejected, the server MUST serve the demo Director and say so in the stream. | FR-AGT-051, FR-AGT-052 | M | 1 |
| TR-AGT-011 | Conversations MUST be stored per project, with a new-conversation action. | FR-AGT-008 | M | 1 |
| TR-AGT-012 | The Director's tools MUST NOT be able to turn kids-safe or safety settings off, buy credits, change plans, raise caps or delete projects. | FR-AGT-036 | M | 1 |
| TR-AGT-013 | Untrusted text (uploaded scripts, URLs, template text) MUST be wrapped as data in tool results and never placed in the system prompt. | FR-AGT-053 | M | 1 |
| TR-AGT-014 | The model call MUST sit behind one adapter with the model name in configuration (`KINORA_DIRECTOR_MODEL`). | FR-AGT-054, D-05 | M | 1 |
| TR-AGT-015 | Production MUST persist agent runs server-side, including a paused run waiting for approval, and resume it after approval. | FR-AGT-035 | M | 1 |
| TR-AGT-016 | SSE events MUST carry IDs, and a client reconnecting with Last-Event-ID MUST receive the events it missed. | NFR-REL-002 | M | 1 |
| TR-AGT-017 | A production turn MUST stop after 90 s of wall time with a resumable state. | FR-AGT-049 | M | 1 |
| TR-AGT-018 | A golden set of ≥ 200 tasks MUST run in CI on prompt or tool changes; gate adherence MUST be 100% and task success ≥ 85%. | FR-AGT-055 | M | 1 |
| TR-AGT-019 | Every turn MUST record model, tokens, cache hits, tools called, approvals and undos. | FR-ANL-004, NFR-CST-003 | M | 1 |
| TR-AGT-020 | The demo Director MUST cover storyboard, rewrite, shorten, add scene, style, aspect, music, captions, add node, navigate, estimate and generate intents. | FR-AGT-051 | M | 1 |
| TR-AGT-021 | The Director MUST be able to undo its last transaction when asked. | FR-AGT-015 | M | 1 |
| TR-AGT-022 | A path-scoped `read_project` tool SHOULD replace sending large parts of the project each turn. | FR-AGT-028 | O | 1 |

### 6.6 SSE events (production)

| Event | Data |
|---|---|
| `run.started` | runId, model, mode (live or demo) |
| `text.delta` | text |
| `tool.started` / `tool.input.delta` | toolUseId, name, partial input |
| `tool.result` | toolUseId, ok, summary, txId (for undo) |
| `plan.proposed` | steps, per-step cost, quoteId |
| `approval.required` / `approval.resolved` | quoteId, line items / approved or declined |
| `job.progress` | nodeRunId, status, percent |
| `run.completed` / `run.failed` | usage / error code and message |

---

## 7. Workflow graph and execution engine

### 7.1 Node registry

Each node kind declares input and output ports (typed), parameters, the capability it uses (§8.1), a cost function, and whether it fans out per scene. Port types: `text`, `script`, `storyboard`, `image`, `video`, `audio`, `cast`, `style`, `timeline`. The prototype's 16 kinds are in `src/lib/nodes.ts`.

### 7.2 Content-addressed hashing

`inputHash = sha256(canonicalJSON({ kind, params, upstreamOutputHashes, referenceAssetHashes, compiledPrompt, promptCompilerVersion, model, modelVersion, seed }))`. A node is **dirty** when its hash differs from its last successful run. Dirty status propagates downstream. A cache hit returns existing assets at zero cost.

Cache scopes: the workspace, plus `global:first_party` for outputs of first-party templates run with default slot values, so a remix of a featured template can start from cached outputs.

### 7.3 Execution

`runGraph(projectId, revision, target?)` computes dirty nodes, quotes them, waits for approval, reserves credits, then runs `runNode` tasks in topological order, with independent branches in parallel up to the workspace limit. Each `runNode` has an idempotency key `projectId:nodeId:inputHash`. Provider calls prefer webhooks and fall back to polling. After 2 failed attempts the router picks the next model. Cancelling stops pending nodes and releases their share of the reservation.

### 7.4 Requirements (TR-DAG)

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-DAG-001 | Node kinds MUST be defined in a registry with typed ports, parameters and a cost function. | FR-CAN-003 | M | 1 |
| TR-DAG-002 | Connections MUST be allowed only between compatible port types. | FR-CAN-005 | M | 1 |
| TR-DAG-003 | Runs MUST execute nodes in topological order and parallelise independent branches. | FR-CAN-008 | M | 1 |
| TR-DAG-004 | Each node MUST have a content-addressed input hash that includes the prompt-compiler version, model version and seed. | FR-GEN-014 | M | 1 |
| TR-DAG-005 | Nodes whose hash matches a cached output MUST be skipped at zero cost. | FR-GEN-014, FR-CRD-015 | M | 1 |
| TR-DAG-006 | A change MUST mark the changed node and everything downstream stale. | FR-CAN-011 | M | 1 |
| TR-DAG-007 | Pinned takes MUST NOT be regenerated by a run. | FR-GEN-012 | M | 1 |
| TR-DAG-008 | Runs MUST be durable: they survive deploys and resume, with idempotent node execution. | NFR-REL-002 | M | 1 |
| TR-DAG-009 | Cancelling a run MUST stop pending nodes and release unused credits. | FR-CRD-004 | M | 1 |
| TR-DAG-010 | A run MUST be able to start at a node and include only that node and its downstream nodes. | FR-CAN-008 | M | 1 |
| TR-DAG-011 | Remix execution MUST compute and show the dirty set and cost before running. | FR-RMX-006 | M | 1 |
| TR-DAG-012 | Per-scene nodes MUST fan out one job per scene. | FR-GEN-025 | M | 1 |
| TR-DAG-013 | Node status MUST be one of idle, stale, queued, running, done or failed, and be shown on the canvas. | FR-CAN-011 | M | 1 |

---

## 8. Model gateway and router

### 8.1 Capabilities

`image.t2i`, `image.edit`, `image.ref` (reference-conditioned), `video.t2v`, `video.i2v`, `video.ref`, `video.extend`, `audio.tts`, `audio.music`, `audio.sfx`, `audio.stt` (word timings), `lipsync`, `upscale.image`, `upscale.video`, `image.bgremove`, `moderation.text`, `moderation.image`, `moderation.video`.

### 8.2 Adapter contract

```ts
interface ProviderAdapter {
  id; termsVersion: string;
  quote(req): Promise<{ credits; usdEstimate }>;
  submit(req, idempotencyKey): Promise<{ providerJobId }>;
  poll(providerJobId): Promise<JobState>;            // webhook preferred; poll as fallback
  verifyWebhook(headers, body): boolean;
  cancel(providerJobId): Promise<void>;
  fetchOutput(providerJobId): Promise<OutputRef[]>;  // ingested into our storage at once
  mapError(err): { code: 'refused'|'invalid'|'rate_limited'|'timeout'|'provider_down'|'unknown'; retryable: boolean; userMessage };
  moderationSignals(result): ModerationSignal[];
  costActual(result): { usd; credits };
  servedModel(result): string;                       // detects silent reroutes
}
```

### 8.3 Catalog

The catalog is data (`catalog.yaml` loaded into Postgres, refreshed every minute). Each entry has capability, provider routes (primary and fallback), tiers, strengths, limits (duration, aspects, resolution), price, licence terms with a terms version, kids-safe compatibility and live health. A nightly job compares catalog prices with provider price pages and opens an alert when they differ.

```yaml
- id: veo-3.1
  capabilities: [video.t2v, video.i2v]
  routes: [{ provider: google-vertex }, { provider: fal }]
  tiers: [cinematic]
  strengths: { realism: 0.93, motion: 0.86, dialogue: 0.9, stylized: 0.74, consistency: 0.82 }
  limits: { maxDurationSec: 8, aspects: ['16:9', '9:16'] }
  price: { unit: second, credits: 40 }
  license: { commercial: true, termsVersion: '2026-09' }
  kidsSafe: true
  status: active          # active | degraded | disabled | retired
```

### 8.4 Routing

`score = Σ wᵢ · fitᵢ(shot, model) − λ_price · price − λ_latency · p50 − λ_fail · failureRate7d`, after hard filters: capability, aspect, duration, licence for the project's use, kids-safe compatibility, status active, provider healthy. Shot needs come from the scene: dialogue → `dialogue`; fast camera or action words → `motion`; stylised preset → `stylized`; locked cast → `consistency`. The tier sets the weights. Pro users can pin a model per node.

### 8.5 Requirements (TR-GW)

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-GW-001 | Models MUST be described as catalog data (capability, tiers, strengths, price, limits, licence, status). | FR-CRD-016 | M | 1 |
| TR-GW-002 | The router MUST score models per shot from shot needs, tier, price, latency and failure rate. | FR-GEN-003 | M | 1 |
| TR-GW-003 | Each critical capability MUST have at least two active routes from two providers. | FR-GEN-004 | M | 1 |
| TR-GW-004 | A failed job MUST be retried once on the most reliable alternative, at no extra charge. | FR-GEN-005 | M | 1 |
| TR-GW-005 | Every provider MUST be wrapped by an adapter implementing the contract in §8.2. | FR-GEN-008 | M | 1 |
| TR-GW-006 | Adapters MUST ingest outputs into our storage as soon as the job succeeds (provider URLs expire). | FR-GEN-019 | M | 1 |
| TR-GW-007 | The served model MUST be compared with the requested model, and a silent reroute MUST be logged and alerted. | FR-GEN-019 | M | 1 |
| TR-GW-008 | Models and providers MUST have kill switches that take effect within 60 s without a deploy. | FR-ADM-004, NFR-REL-003 | M | 1 |
| TR-GW-009 | Provider health (latency, failure rate) MUST update from job outcomes and feed routing. | NFR-REL-003 | M | 1 |
| TR-GW-010 | A retired model MUST be marked `retired`, removed from routing, and keep its existing outputs playable. | FR-GEN-028 | M | 1 |
| TR-GW-011 | Provider contract tests MUST run weekly against each live adapter with a small budget. | NFR-REL-003 | M | 1 |
| TR-GW-012 | Provider terms and prices MUST be checked on a schedule and differences alerted. | NFR-CMP-005 | M | 1 |
| TR-GW-013 | The gateway MUST support a demo provider that makes placeholder media with realistic latency and a configurable failure rate. | FR-GEN-023 | M | 1 |
| TR-GW-014 | The prototype MUST call the fal queue for image and video when `FAL_KEY` is set. | FR-GEN-008 | M | 1 |
| TR-GW-015 | Jobs that fail every route MUST go to a dead-letter queue for review. | NFR-REL-002 | M | 1 |
| TR-GW-016 | Reference images (cast, product, location) MUST be passed to models that accept them. | FR-GEN-026 | M | 1 |
| TR-GW-017 | Per-provider concurrency limits MUST be enforced with queues keyed by provider and model. | NFR-PRF-006 | M | 1 |
| TR-GW-018 | Feature flags MUST control new models and capabilities per workspace. | FR-ADM-004 | M | 1 |

### 8.6 Bring your own provider account

People can run any capability on their own provider account instead of Kinora credits. Research, provider list and rationale: [PROVIDERS.md](./PROVIDERS.md).

- **Catalog** (`src/lib/providers/catalog.ts`): providers as data, with capabilities, auth style, key page, chat protocol and model suggestions; `status` is `available` (adapter built) or `planned`.
- **Connections** (`provider_connections`, `src/server/providers/connections.ts`): signed-in keys are sealed with AES-256-GCM (`KINORA_SECRETS_KEY`, AAD `workspaceId:connectionId`) and never returned. Guest keys stay in browser storage and travel inline per request. Every key is tested with a non-generating call before it is saved.
- **Routes** (`src/lib/providers/settings.ts`): per capability, Kinora credits or `{connectionId, model}`. Model ids are free text with catalog and live-list suggestions.
- **Media adapters** (`src/server/providers/adapters/*`): fal, Replicate, OpenRouter, Google, Runway, Luma, BytePlus, OpenAI, ElevenLabs. Each one submits, polls and copies the output into the media store (`src/server/media.ts`, served at `/api/media/[file]`).
- **Director**: Anthropic natively with the person's key; every other provider through `/chat/completions` with tool translation (`src/server/providers/openai-chat.ts`).
- **Billing**: own-account lines carry `billedTo` and 0 credits. `/api/quotes` re-checks every own-account route against the workspace's saved connections before waiving credits. Approval is always explicit for own-account spend, and own-account failures never fall back to Kinora-paid models.

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-BYO-001 | Providers MUST be described as catalog data (capabilities, auth, key page, chat protocol, model suggestions, status). | FR-CRD-019 | M | 1 |
| TR-BYO-002 | Saved provider keys MUST be encrypted at rest (AES-256-GCM, bound to workspace and connection) and MUST NOT be returned to the browser; only the last four characters may be shown. | FR-CRD-019 | M | 1 |
| TR-BYO-003 | The server MUST waive credits only for kinds routed to a saved connection in the same workspace whose provider supports that kind. | FR-CRD-021 | M | 1 |
| TR-BYO-004 | The Director MUST run on Anthropic natively and on any OpenAI-compatible chat API by translating messages, tools and streamed tool calls. | FR-CRD-020 | M | 1 |
| TR-BYO-005 | A key MUST be tested with a call that spends no generation before it is saved. | FR-CRD-019 | M | 1 |
| TR-BYO-006 | Person-supplied base URLs MUST use https and MUST NOT resolve to private, loopback or link-local addresses unless the operator opts in. | FR-CRD-019 | M | 1 |
| TR-BYO-007 | Outputs that arrive as bytes or behind provider auth MUST be stored by Kinora and served from Kinora URLs. | FR-GEN-019 | M | 1 |
| TR-BYO-008 | Guest keys MUST stay in the browser and MUST NOT be stored or logged by the server. | FR-CRD-019 | M | 1 |
| TR-BYO-009 | Key-test and generation endpoints MUST be rate limited per client. | FR-CRD-019 | M | 1 |

---

## 9. Character and style consistency pipeline

1. **Turnaround sheet.** From the character description and references, generate front, ¾, side and back views plus 3 expressions on a neutral background. The user approves it; it becomes the character's reference set.
2. **Provider references.** Pass the sheet (and product and location references) to models that accept reference images; otherwise inject a fixed description.
3. **Keyframe first.** Each shot gets a keyframe from the references and the style; the user can approve it before paying for video.
4. **Animate or chain.** Image-to-video from the keyframe, or last-frame-to-first-frame chaining where the model supports it.
5. **Vision QA.** Sample frames are embedded and compared with the reference set; similarity below 0.75 flags drift with a "Fix consistency" action.
6. **Voice.** Each character's voice ID is fixed in the bible and used for every line.

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-CON-001 | The shot prompt compiler MUST inject each present character's description and the style bible. | FR-BIB-002 | M | 1 |
| TR-CON-002 | Turnaround sheets MUST be generated from description and references and stored as the character's reference set. | FR-BIB-005 | M | 1 |
| TR-CON-003 | Video for a scene MUST start from its approved keyframe by default. | FR-GEN-002 | M | 1 |
| TR-CON-004 | Vision QA MUST compare sampled frames with the character's references and flag similarity below 0.75. | FR-GEN-018 | M | 2 |
| TR-CON-005 | Shot chaining MUST pass the previous shot's last frame as the next shot's first frame where supported. | FR-CMP-009 | O | 2 |
| TR-CON-006 | Each character MUST keep one voice across all scenes. | FR-AUD-001 | M | 1 |
| TR-CON-007 | Kids-safe mode MUST add negatives and restrict styles in the compiler. | FR-KID-002, FR-KID-003 | M | 1 |

---

## 10. Composition, preview, render and export

### 10.1 One composition

`KinoraComposition` renders a project in React: scene clips (video, or the keyframe with a Ken Burns move when no clip exists), transitions, text overlays, captions, the AI label layer, a music bed ducked under voice. The preview uses `@remotion/player`; the export renders the same component on the server, so preview equals export.

### 10.2 Media preparation (on ingest)

For each video or audio asset: a 720p proxy for editing, a poster frame, a thumbnail sprite (one frame per second), an audio waveform (peaks JSON), and duration, dimensions and codec metadata. Uploads are checked for type, size and safety before use.

### 10.3 Captions

Caption sources in priority order: word timings from our own TTS, then speech-to-text on the voice track, then script timing spread over the scene. Cues are editable and exported as SRT and WebVTT, or burned in.

### 10.4 Export pipeline

1. **QA (free):** missing media, black frames, silence, caption overflow, safe areas, aspect.
2. **Quote and reserve** the render cost.
3. **Render** the composition at the preset (720p, 1080p or 4K; 24–60 fps).
4. **Audio:** two-pass `loudnorm` to −14 LUFS integrated, −1 dBTP true peak.
5. **Mux** H.264 + AAC MP4 with `+faststart`.
6. **Sign** a C2PA manifest with `digitalSourceType` = `trainedAlgorithmicMedia`, listing ingredients and models.
7. **Output review** (moderation layer 4); a failure blocks delivery and releases the hold.
8. **Deliver** the MP4, SRT and VTT, thumbnail, poster and licence manifest; notify the user.

### 10.5 Requirements (TR-RND)

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-RND-001 | One composition component MUST render both the preview and the export. | AC-010, FR-TL-001 | M | 1 |
| TR-RND-002 | Scenes without video MUST render the keyframe with a camera move, and scenes without a keyframe a styled placeholder. | FR-TL-014, FR-TL-031 | M | 1 |
| TR-RND-003 | Every rendered frame MUST include the AI-generated label layer. | FR-TL-034, FR-PUB-010 | M | 1 |
| TR-RND-004 | Server export MUST render the composition at 720p, 1080p or 4K. | FR-PUB-002 | M | 1 |
| TR-RND-005 | Export audio MUST be loudness-normalised to −14 LUFS and −1 dBTP. | FR-AUD-006, AC-023 | M | 1 |
| TR-RND-006 | Exports MUST be H.264/AAC MP4 with fast-start. | FR-PUB-004 | M | 1 |
| TR-RND-007 | Every export MUST be signed with a C2PA manifest declaring trainedAlgorithmicMedia. | FR-PUB-009, AC-013 | M | 1 |
| TR-RND-008 | Captions MUST export as SRT and WebVTT and be burnable into the video. | FR-PUB-006, FR-CAP-004 | M | 1 |
| TR-RND-009 | Export MUST produce a thumbnail and a poster image. | FR-PUB-007 | M | 1 |
| TR-RND-010 | Free-plan exports MUST carry a watermark. | FR-PUB-010 | M | 1 |
| TR-RND-011 | Export QA MUST detect black frames, silence, loudness errors and caption overflow before charging. | FR-PUB-015 | O | 1 |
| TR-RND-012 | Render jobs MUST report progress and notify on completion. | FR-PUB-012 | M | 1 |
| TR-RND-013 | A failed render MUST release its hold. | FR-PUB-013 | M | 1 |
| TR-RND-014 | Ingest MUST create a proxy, poster, sprite and waveform for each video or audio asset. | FR-TL-019 | M | 1 |
| TR-RND-015 | Caption timing MUST prefer TTS word timings, then speech-to-text, then script timing. | FR-CAP-002 | M | 1 |
| TR-RND-016 | Music MUST be ducked under voice by a configurable amount (default −12 dB). | FR-TL-018 | M | 1 |
| TR-RND-017 | The preview MUST switch aspect without reloading. | FR-TL-025 | M | 1 |
| TR-RND-018 | A licence manifest (JSON) MUST be produced for each export, listing each asset's source, model and terms. | FR-SAF-014 | M | 1 |
| TR-RND-019 | A render of a fixture project MUST match the preview frames with SSIM ≥ 0.98. | AC-010 | M | 1 |

---

## 11. Data model and credit ledger

### 11.1 Postgres schema (production)

```sql
-- tenancy
users(id pk, email citext unique, locale, ui_mode check in ('simple','pro'), age_confirmed_at, created_at, deleted_at)
workspaces(id pk, name, owner_id → users, plan default 'free', stripe_customer_id, created_at)
workspace_members(workspace_id → workspaces, user_id → users, role check in ('owner','admin','editor','viewer'), pk(workspace_id, user_id))

-- projects and history
projects(id pk, workspace_id → workspaces, title, kids_safe bool, current_revision int, schema_version int,
         template_version_id, remix_of_project_id, series_id, thumbnail_key, created_by, created_at, updated_at, deleted_at)
project_snapshots(project_id, revision, doc jsonb, doc_sha256, label, created_at, pk(project_id, revision))
project_commands(project_id, revision, tx_id unique per project, actor_kind, actor_user_id, agent_run_id,
                 commands jsonb, patches jsonb, inverse_patches jsonb, label, created_at, pk(project_id, revision))
series(id pk, workspace_id, title, bible jsonb, created_at)

-- assets and generation
assets(id pk, workspace_id, kind, storage_key, proxy_key, poster_key, sprite_key, waveform_key, content_sha256,
       bytes, duration_sec, width, height, mime, origin check in ('upload','generated','stock'),
       provider, model, model_version, served_model, seed, input_hash, project_id, node_id,
       license_commercial bool, license_source, terms_version, moderation_status, moderation_labels text[],
       c2pa bool, created_at, deleted_at)
generation_cache(scope, input_hash, asset_ids text[], created_at, pk(scope, input_hash))
node_runs(id pk, project_id, node_id, revision, input_hash, status, provider, model, provider_job_id,
          attempt, estimate_credits, settled_credits, actual_usd, error_code, error_message, workflow_run_id, trace_id,
          started_at, finished_at, unique(provider, provider_job_id))
exports(id pk, project_id, revision, preset jsonb, status, output_asset_id, captions_keys jsonb, thumbnail_key,
        manifest_key, reservation_id, qa_report jsonb, error, created_at, finished_at)

-- library, consent, brand
library_items(id pk, workspace_id, kind check in ('character','location','product','voice'), data jsonb, created_at)
consent_records(id pk, workspace_id, subject_name, kind check in ('likeness','voice'), scope jsonb, evidence_key,
                verified bool, verified_by, expires_at, revoked_at, created_at)
brand_kits(id pk, workspace_id, data jsonb)

-- templates
templates(id pk, author_workspace_id, slug unique, title, genre, tags text[], kids_safe, visibility, status,
          first_party bool, remix_count int, created_at)
template_versions(id pk, template_id, version int, doc jsonb, slots jsonb, preview_asset_id,
                  estimate_credits jsonb, license_commercial bool, moderation_status, created_at, unique(template_id, version))
template_remixes(template_version_id, project_id, created_at, pk(template_version_id, project_id))

-- Director
agent_runs(id pk, project_id, user_id, status, model, messages jsonb, pending_plan jsonb, approval_quote_id,
           input_tokens, output_tokens, cached_tokens, usd, created_at, updated_at)
agent_memory(user_id, scope, key, value jsonb, updated_at, pk(user_id, scope, key))

-- billing and credits
credit_accounts(workspace_id pk, balance int check ≥ 0, reserved int check ≥ 0 and ≤ balance)
credit_lots(id pk, workspace_id, source check in ('plan','topup','grant','promo'), amount int, remaining int, expires_at, created_at)
credit_ledger(id bigserial pk, workspace_id, kind check in ('grant','purchase','reserve','consume','release','refund','expire','adjust'),
              amount int, reserved_delta int, lot_id, reservation_id, idempotency_key unique, ref_type, ref_id,
              usd_cogs numeric, actor, reason, meta jsonb, created_at)
quotes(id pk, workspace_id, project_id, lines jsonb, total int, expires_at, created_at)
reservations(id pk, workspace_id, quote_id, amount, consumed, status check in ('open','settled','released','expired'),
             expires_at, created_at)
approval_tokens(token_hash pk, quote_id, user_id, used_at, expires_at)
subscriptions(workspace_id pk, stripe_subscription_id unique, plan, status, current_period_end)

-- safety, audit, analytics
moderation_events(id bigserial pk, workspace_id, subject_type, subject_id, layer int, provider, verdict, labels text[],
                  policy_version, created_at)
reports(id pk, reporter_id, subject_type, subject_id, reason, status, resolution, created_at)
audit_log(id bigserial pk, actor_kind, actor_id, action, target_type, target_id, diff jsonb, created_at)
events(id bigserial pk, workspace_id, user_id, name, props jsonb, created_at)   -- IDs and counts only, no content

-- row-level security on every workspace-owned table
alter table projects enable row level security;
create policy ws_isolation on projects using (workspace_id in
  (select workspace_id from workspace_members where user_id = current_setting('app.user_id')));
```

### 11.2 Ledger semantics

- **Quote.** Line items and total stored in `quotes`, valid for 15 minutes.
- **Approve.** A human click returns a single-use approval token bound to the quote (hash stored in `approval_tokens`).
- **Reserve.** In one transaction: lock `credit_accounts`, check `balance − reserved ≥ total` and the project budget cap, insert the reservation and a `reserve` ledger row (`reserved_delta = +total`, key `reserve:<quoteId>`).
- **Consume.** Per successful node: a `consume` row (`amount = −c`, `reserved_delta = −c`, key `consume:<nodeRunId>`), drawing from lots in order (plan lots by expiry, then top-ups). `c` can never exceed what remains of the reservation.
- **Release.** On completion, failure or cancel: a `release` row for the remainder (key `release:<reservationId>`).
- **Sweeper.** Reservations open longer than 6 hours are released.
- **Reconciliation.** Every hour: `balance = Σ amount` and `reserved = Σ reserved_delta` over open reservations; any drift pages on-call.
- **Grants and purchases** come from Stripe webhooks, with the Stripe event ID as the idempotency key.
- **COGS** is stored on each consume row for margin reporting.

The prototype's wallet (`useWallet` in `src/lib/store.ts`) implements grant, hold, capture and refund in the browser to demonstrate the flow.

### 11.3 Requirements (TR-DB, TR-LED)

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-DB-001 | The schema in §11.1 MUST be implemented with migrations under version control. | FR-ACC-005 | M | 1 |
| TR-DB-002 | Every workspace-owned table MUST have row-level security. | NFR-SEC-002 | M | 1 |
| TR-DB-003 | Soft-deleted projects MUST be purged 30 days after deletion. | FR-ACC-010 | M | 1 |
| TR-DB-004 | Project snapshots MUST be retained 90 days (1 year on Pro and above). | NFR-REL-005 | M | 1 |
| TR-DB-005 | Templates MUST be stored as versioned rows, editable without a code deploy. | FR-TPL-010, FR-TPL-013 | M | 1 |
| TR-DB-006 | Analytics events MUST store IDs and counts only, never prompts or media. | FR-ANL-001, NFR-OBS-003 | M | 1 |
| TR-LED-001 | Every spend MUST follow quote → approval token → reserve → consume → release. | FR-CRD-004 | M | 1 |
| TR-LED-002 | Every ledger row MUST have a unique idempotency key. | NFR-REL-004 | M | 1 |
| TR-LED-003 | Consumption MUST never exceed the reservation. | FR-CRD-003 | M | 1 |
| TR-LED-004 | Credits MUST be drawn from plan lots by earliest expiry, then top-ups. | FR-CRD-010 | M | 1 |
| TR-LED-005 | A sweeper MUST release reservations open longer than 6 hours. | NFR-REL-004 | M | 1 |
| TR-LED-006 | Hourly reconciliation MUST check balances and reservations against the ledger and alert on drift. | NFR-REL-004 | M | 1 |
| TR-LED-007 | A reservation MUST be refused if it would exceed the project budget cap or the balance. | FR-CRD-006, FR-AGT-038 | M | 1 |
| TR-LED-008 | COGS MUST be recorded on each consume row. | NFR-CST-001 | M | 1 |
| TR-LED-009 | Stripe webhooks MUST create grant and purchase rows idempotently. | FR-CRD-009 | M | 1 |
| TR-LED-010 | Staff credit adjustments MUST be ledger rows with actor and reason. | FR-ADM-002 | M | 1 |
| TR-LED-011 | The prototype wallet MUST hold before generation, capture on success and refund on failure. | FR-CRD-004, AC-008 | M | 1 |

---

## 12. APIs

### 12.1 REST endpoints

| Method and path | Purpose |
|---|---|
| `GET/POST /api/projects`, `GET/PATCH/DELETE /api/projects/:id` | List, create, read, rename, trash |
| `POST /api/projects/:id/commands` | Apply a transaction (§5); 409 on stale revision |
| `GET /api/projects/:id/events` | SSE project channel (revisions, job progress) |
| `POST /api/projects/:id/restore` | Restore a version or from trash |
| `GET /api/projects/:id/export-file`, `POST /api/projects/import` | Portable project file |
| `POST /api/agent` | Start or continue a Director turn (SSE) |
| `GET /api/agent/runs/:runId/events` | Resume a run's SSE stream with Last-Event-ID |
| `POST /api/quotes` | Quote a generation, run or export |
| `POST /api/quotes/:id/approve` | Human approval → approval token |
| `POST /api/runs` | Start a graph run with an approval token |
| `POST /api/runs/:id/cancel` | Cancel a run |
| `GET /api/templates`, `GET /api/templates/:id` | Explore and detail |
| `POST /api/templates` | Templatize a project |
| `POST /api/assets/upload-url`, `POST /api/assets/:id/complete` | Signed upload and ingest |
| `GET /api/credits`, `GET /api/credits/ledger` | Balance and ledger |
| `POST /api/billing/checkout`, `POST /api/billing/portal` | Stripe |
| `POST /api/exports`, `GET /api/exports/:id` | Render and status |
| `POST /api/webhooks/:provider`, `POST /api/webhooks/stripe` | Verified inbound webhooks |
| `POST /api/reports` | Report content |
| `GET /api/me/data-export`, `DELETE /api/me` | Privacy rights |

Prototype endpoints: `POST /api/agent`, `GET /api/agent` (mode), `POST /api/generate`, `GET /api/generate` (provider status).

### 12.2 Requirements (TR-API)

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-API-001 | Every request and response body MUST be validated with shared Zod schemas. | NFR-SEC-001 | M | 1 |
| TR-API-002 | An OpenAPI specification MUST be generated from the schemas and published with each release. | FR-API-001 | M | 1 |
| TR-API-003 | Mutating endpoints MUST accept an idempotency key. | NFR-REL-004 | M | 1 |
| TR-API-004 | Errors MUST use one shape: code, plain-language message, retryable flag and trace ID. | FR-UX-012 | M | 1 |
| TR-API-005 | Inbound webhooks MUST verify signatures and be idempotent on event ID. | NFR-SEC-004 | M | 1 |
| TR-API-006 | Spend endpoints MUST require a valid approval token. | NFR-SEC-005 | M | 1 |
| TR-API-007 | A public API with API keys and webhooks SHOULD expose template remix and export. | FR-API-001, FR-API-002 | O | 3 |
| TR-API-008 | An MCP server SHOULD expose the Director's tools with the same gates. | FR-API-003 | O | 3 |

---

## 13. Storage and media

```
r2://kinora-media/ws/{workspaceId}/assets/{sha256}.{ext}          immutable originals
                  ws/{workspaceId}/derived/{sha256}/{proxy|poster|sprite|waveform}.{ext}
                  ws/{workspaceId}/exports/{exportId}/{video.mp4|captions.srt|captions.vtt|thumb.jpg|manifest.json}
                  ws/{workspaceId}/consent/{consentId}/{evidence}   encrypted, restricted
                  global/first-party/{sha256}.{ext}                cache for featured templates
```

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-STO-001 | Media MUST be stored in a private bucket under content-addressed keys and served by signed CDN URLs. | NFR-SEC-002 | M | 1 |
| TR-STO-002 | Uploads MUST go directly to storage via signed URLs, then be ingested and moderated. | FR-LIB-005 | M | 1 |
| TR-STO-003 | Upload limits MUST be enforced: images 20 MB, video 2 GB, audio 200 MB. | FR-LIB-005 | M | 1 |
| TR-STO-004 | Consent evidence and face or voice references MUST be encrypted and access-logged. | NFR-PRV-003 | M | 1 |
| TR-STO-005 | Storage use MUST be metered per workspace against the plan quota. | FR-LIB-007 | M | 1 |
| TR-STO-006 | Deleting an account MUST delete its media, including provider-side copies where the provider supports it. | NFR-PRV-001 | M | 1 |

---

## 14. Authentication and tenancy

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-AUTH-001 | Sign-in MUST support email magic link, Google and Apple. | FR-ACC-001 | M | 1 |
| TR-AUTH-002 | Sign-up MUST record the 18+ confirmation with a timestamp. | FR-ACC-002, FR-SAF-013 | M | 1 |
| TR-AUTH-003 | Each user MUST get a personal workspace; every resource MUST belong to a workspace. | FR-ACC-003 | M | 1 |
| TR-AUTH-004 | Roles owner, admin, editor and viewer MUST be enforced in the API and by RLS. | FR-ACC-004 | O | 2 |
| TR-AUTH-005 | Sessions MUST use secure, HTTP-only cookies with CSRF protection. | NFR-SEC-001 | M | 1 |
| TR-AUTH-006 | Staff admin access MUST require SSO with MFA and be audit-logged. | FR-ADM-006 | M | 1 |

---

## 15. Security

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-SEC-001 | Secrets MUST be stored in a KMS-backed vault and never sent to the browser. | NFR-SEC-003 | M | 1 |
| TR-SEC-002 | Server-side fetches of user-supplied URLs MUST block private, loopback and metadata addresses and follow at most 3 redirects. | NFR-SEC-004 | M | 1 |
| TR-SEC-003 | Approval tokens MUST be single-use, bound to user and quote, and expire in 15 minutes. | NFR-SEC-005 | M | 1 |
| TR-SEC-004 | A strict Content Security Policy MUST be set; user content MUST never be rendered as HTML. | NFR-SEC-001 | M | 1 |
| TR-SEC-005 | Uploaded files MUST be type-checked by content, not extension. | FR-LIB-005 | M | 1 |
| TR-SEC-006 | Dependency and container scans MUST run in CI and block on critical findings. | NFR-SEC-001 | M | 1 |
| TR-SEC-007 | A penetration test MUST be run and its high findings fixed before launch. | NFR-SEC-007 | M | 1 |
| TR-SEC-008 | Prompt-injection tests MUST be part of the Director's eval set. | FR-AGT-053 | M | 1 |

---

## 16. Safety, moderation and privacy

### 16.1 Moderation pipeline

| Layer | When | What | On failure |
|---|---|---|---|
| 1 Input | Before quote | Prompt, script, uploads; likeness and public-figure checks; kids profile when on | Block with reason and "auto-fix prompt" |
| 2 Provider | During generation | Provider moderation signals captured | Release hold, show reason |
| 3 Output | After each generation | Sampled frames and audio transcript classified | Quarantine the take, release hold |
| 4 Export | Before delivery | Whole video sampled; captions and audio checked | Block delivery, release hold |

### 16.2 Requirements (TR-SAF, TR-PRV)

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-SAF-001 | Text and image moderation MUST run before every quote that leads to generation. | FR-SAF-001, FR-GEN-017 | M | 1 |
| TR-SAF-002 | Provider moderation results MUST be mapped to plain-language reasons. | FR-SAF-002 | M | 1 |
| TR-SAF-003 | Generated outputs MUST be sampled and classified before entering the project. | FR-SAF-003 | M | 1 |
| TR-SAF-004 | Final videos MUST be reviewed before delivery. | FR-SAF-004, FR-PUB-020 | M | 1 |
| TR-SAF-005 | Moderation thresholds MUST be stricter under the kids-safe profile. | FR-KID-005 | M | 1 |
| TR-SAF-006 | Every moderation decision MUST be logged with layer, labels and policy version. | FR-SAF-016 | M | 1 |
| TR-SAF-007 | Photoreal generation of a real person MUST require an active consent record; revocation MUST block further use at once. | FR-SAF-005, FR-SAF-007 | M | 1 |
| TR-SAF-008 | Prompts naming public figures MUST be blocked for photoreal output. | FR-SAF-006 | M | 1 |
| TR-SAF-009 | Child sexual abuse material MUST be blocked by hash matching and classifiers and reported as the law requires. | FR-SAF-009 | M | 1 |
| TR-SAF-010 | Reports MUST create moderation-queue items with SLA timers. | FR-SAF-011, FR-ADM-003 | M | 1 |
| TR-SAF-011 | Kids-safe mode MUST block uploads detected as photos of real children. | FR-KID-012 | M | 1 |
| TR-SAF-012 | The prototype MUST add kids-safe negatives to every compiled prompt when kids-safe is on. | FR-KID-002 | M | 1 |
| TR-PRV-001 | Data export MUST produce a machine-readable archive of the user's projects, assets and ledger. | NFR-PRV-001, FR-ACC-016 | M | 1 |
| TR-PRV-002 | Account deletion MUST cascade to projects, assets, consent records and provider copies within 30 days. | NFR-PRV-001 | M | 1 |
| TR-PRV-003 | Providers MUST be configured for zero or minimal retention where offered, and recorded per provider. | NFR-PRV-002 | M | 1 |
| TR-PRV-004 | Analytics MUST honour consent settings. | FR-ANL-005 | M | 1 |
| TR-PRV-005 | Review links for kids-safe projects MUST carry no tracking. | FR-KID-009 | M | 2 |

---

## 17. Observability

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-OBS-001 | A trace ID MUST follow each command through the workflow, provider call and asset. | NFR-OBS-001 | M | 1 |
| TR-OBS-002 | Metrics MUST include provider latency and errors, queue depth, ledger drift, cost per video, cache hit rate and Director turn outcomes. | NFR-OBS-002 | M | 1 |
| TR-OBS-003 | Alerts MUST page on ledger drift, provider outage, error-rate spikes and a spend-velocity breach. | NFR-OBS-002 | M | 1 |
| TR-OBS-004 | Logs MUST be structured and exclude prompts and media by default. | NFR-OBS-003 | M | 1 |
| TR-OBS-005 | Client errors MUST be reported to an error tracker with the trace ID. | NFR-OBS-001 | M | 1 |
| TR-OBS-006 | COGS per project MUST reconcile monthly with provider invoices to ±2%. | NFR-CST-001 | M | 1 |

---

## 18. Rate limits and quotas

| Scope | Default |
|---|---|
| API per user | 60 requests per 10 s burst, 600 per minute |
| Director turns per user per day | Free 30, Creator 300, Pro 1,000 (fair use) |
| Concurrent generation jobs per workspace | Free 3, Creator 10, Pro 25, Studio 60 |
| Concurrent exports | Free 1, paid 3, Studio 10 |
| Uploads per month | Free 2 GB, Creator 20 GB, Pro 100 GB |
| Per-provider concurrency | From each provider's quota, enforced by queues keyed by provider and model |
| Spend-velocity breaker | If hourly COGS exceeds 3× the trailing 7-day hourly mean, pause Free-tier jobs and page on-call |

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-RL-001 | The limits above MUST be enforced with Redis token buckets and return 429 with a retry time. | NFR-SEC-006 | M | 1 |
| TR-RL-002 | The spend-velocity breaker MUST pause Free-tier jobs and page on-call. | NFR-CST-002 | M | 1 |
| TR-RL-003 | Limits MUST be configurable per plan without a deploy. | FR-CRD-008 | M | 1 |

---

## 19. Reliability and disaster recovery

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-REL-001 | The API and app MUST run in at least two availability zones. | NFR-REL-001 | M | 1 |
| TR-REL-002 | Workflow tasks MUST be idempotent and resumable. | NFR-REL-002 | M | 1 |
| TR-REL-003 | Postgres MUST have daily backups and 7-day point-in-time recovery; restores MUST be tested quarterly. | NFR-REL-007 | M | 1 |
| TR-REL-004 | Object storage MUST be versioned for exports and consent evidence. | NFR-REL-005 | M | 1 |
| TR-REL-005 | If the Director's model is down, the API MUST return a clear status and editing MUST continue. | NFR-REL-008 | M | 1 |
| TR-REL-006 | Runbooks MUST exist for provider outage, ledger drift, moderation incident and data restore. | NFR-REL-001 | M | 1 |
| TR-REL-007 | The prototype MUST persist projects locally and restore them on reload. | NFR-REL-006 | M | 1 |

---

## 20. Repository structure

### 20.1 Today

```
kinora/
├── docs/                    PRD, TD, research, source review, requirements/ (status.csv, RTM.csv, RTM.md)
├── scripts/                 check-requirements.mjs
├── src/app/                 routes: / , /explore, /studio/[id], /api/agent, /api/generate
├── src/components/          shell, director, studio (Story, Bible, Canvas, Edit, Export), video, ui
└── src/lib/                 types, store, commands, agent/*, generation, router, cost, prompt, nodes, templates
```

### 20.2 Production (monorepo)

```
apps/web            Next.js app (UI + route handlers)
apps/admin          moderation queue, template curation, user and credit admin
services/agent      Director loop, tools, context builder, evals/
services/workflows  durable tasks: runGraph, runNode, ingest, renderExport, qa, moderation, sweepers
services/render     render deploy (Remotion Lambda or HyperFrames), FFmpeg post, C2PA
packages/doc        document types, Zod schemas, migrations, validateDoc, digest
packages/commands   handlers, bus, history, rebase
packages/composition  the shared composition
packages/graph      node registry, hashing, dirty computation, estimates
packages/router     catalog, scoring, fallback, price check
packages/providers  adapters with mock twins
packages/prompt-compiler  versioned shot-prompt compiler
packages/ledger     quote, reserve, consume, release, reconcile
packages/moderation classifiers and policies (global and kids)
packages/db         Drizzle schema and migrations
infra/              Terraform, CI workflows
```

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-REPO-001 | Document types and commands MUST live in shared packages used by the web app, the Director and the workers. | FR-AGT-011 | M | 1 |
| TR-REPO-002 | Every provider adapter MUST ship with a mock twin, and CI MUST never call paid APIs. | FR-GEN-023 | M | 1 |
| TR-REPO-003 | Changes to the document schema or command contract MUST come with an ADR and a migration. | NFR-MNT-004 | M | 1 |

---

## 21. Testing strategy

| Layer | What | Tooling |
|---|---|---|
| Unit | Command round-trips, hashing stability, router scoring, ledger maths, prompt-compiler snapshots | Vitest, fast-check |
| Contract | Provider adapters against recorded fixtures; webhook parsing | Vitest, MSW |
| Integration | runGraph with mocks: dirty propagation, failure → release, fallback, duplicate webhooks | Workflow dev runner, Testcontainers |
| Visual | Preview vs export frames (SSIM ≥ 0.98); UI screenshots | Remotion stills, Playwright |
| End to end | AC-001 to AC-028 with mock providers; nightly smoke with real APIs under a budget | Playwright |
| Director evals | Golden set ≥ 200 tasks plus AT-001 to AT-020; injection and refusal cases | Custom harness |
| Load | 500 concurrent jobs, 1,000 SSE connections, ledger contention | k6 |
| Safety | Red-team prompt suites (global and kids), jailbreaks, injection through uploads | Custom suite (release gate) |
| Accessibility | axe-core in CI; manual screen-reader pass per release | Playwright + axe |
| Requirements | IDs, traces and evidence | `npm run req:check` |

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-TST-001 | Each acceptance scenario (AC) MUST have an automated end-to-end test before its requirements are marked Built in production. | NFR-MNT-002 | M | 1 |
| TR-TST-002 | Command handlers MUST have property tests for apply and inverse. | TR-CMD-005 | M | 1 |
| TR-TST-003 | Ledger code MUST have concurrency tests proving no double charge. | NFR-REL-004 | M | 1 |
| TR-TST-004 | The Director golden set MUST run on every change to prompts or tools. | TR-AGT-018 | M | 1 |
| TR-TST-005 | axe-core MUST run in CI with zero serious violations. | NFR-A11Y-001 | M | 1 |
| TR-TST-006 | The red-team safety suite MUST pass before each release. | FR-SAF-010 | M | 1 |
| TR-TST-007 | A load test MUST show 500 concurrent jobs and 1,000 SSE connections within targets. | NFR-PRF-006 | M | 1 |
| TR-TST-008 | CI MUST run typecheck, lint, build, unit tests and `npm run req:check -- --check`. | NFR-MNT-001, NFR-MNT-002 | M | 1 |

---

## 22. Requirements tracking

The PRD and this TD list every requirement with a stable ID. `docs/requirements/status.csv` holds one row per ID:

| Column | Meaning |
|---|---|
| `id` | The requirement ID |
| `status` | `Built` (works as specified), `Partial` (some of it works), `Simulated` (the flow works against a stand-in such as the demo provider or a simulated render), `Untested` (code exists but has not run against the real service), `Not built`, `Doc` (satisfied by a document or process, not code) |
| `evidence` | One or more `path#needle` references separated by `;`. The checker requires the file to exist and the needle text to appear in it |
| `verification` | How it was checked (build, browser walk-through, code review, test name) |
| `notes` | Gaps, follow-ups, known issues |

`scripts/check-requirements.mjs` (run with `npm run req:check`):

1. Parses every requirement table in PRD.md and TECHNICAL_DESIGN.md (rows whose first cell is an ID), with the nearest heading as the category.
2. Fails on duplicate IDs, IDs missing from status.csv, status rows for unknown IDs, unknown statuses, missing evidence for Built, Partial, Simulated or Untested, evidence files or needles not found, and Covers or Traces that reference unknown IDs.
3. Writes `docs/requirements/RTM.csv` (id, source, category, requirement, mo, phase, status, evidence, verification, notes) and `docs/requirements/RTM.md` (counts by document and status, by phase and status, and every mandatory Phase-1 requirement that is not Built).
4. With `--check`, writes nothing and fails if the RTM files are out of date. Gaps never fail the check; only broken data does.

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| TR-RTM-001 | Every requirement ID in the PRD and TD MUST have exactly one row in status.csv. | NFR-MNT-003 | M | 1 |
| TR-RTM-002 | The checker MUST verify that each evidence file exists and contains its needle. | NFR-MNT-002 | M | 1 |
| TR-RTM-003 | The checker MUST generate RTM.csv and RTM.md and, with `--check`, fail when they are stale. | NFR-MNT-002 | M | 1 |
| TR-RTM-004 | The checker MUST verify that every Covers and Traces reference is a known ID. | NFR-MNT-002 | M | 1 |
| TR-RTM-005 | RTM.md MUST list every mandatory Phase-1 requirement that is not Built. | NFR-MNT-002 | M | 1 |

---

## 23. Milestones

Durations assume 3–4 engineers or an equivalent agent-assisted team **[EST]**. Each milestone ends with a demo and its acceptance tests passing.

| # | Milestone | Scope | Exit criteria |
|---|---|---|---|
| M-P | Prototype (done) | Local-first app, Director (live or demo), demo provider, 24 templates, Canvas, timeline, simulated export | Guided flow works without keys; typecheck and build clean; req:check passes |
| M0 | Foundations (weeks 1–2) | Monorepo, CI, auth, workspaces, Postgres, storage uploads, feature flags | Sign-in works; CI green including req:check |
| M1 | Document and commands (2–3) | doc and commands packages, v1 → v2 migration, command log, snapshots, sync with 409 rebase | Property tests pass; prototype projects migrate |
| M2 | Preview and timeline (3–5) | Shared composition, ingest (proxy, sprite, waveform), trim, split, ducking, captions | AC-010, AC-016 pass |
| M3 | Generation engine (4–6) | Registry, hashing, runGraph and runNode, router v1, 2 routes per capability, ledger | AC-006, AC-008, AC-009, AC-017 pass |
| M4 | Bible and composer (5–8) | Turnaround sheets, references, drag-and-drop composer, takes and variations, keyframe-first | AC-007, AC-015 pass |
| M5 | Director v1 (6–9) | Server-side runs, SSE events, plan cards, approval tokens, digest, golden set | AC-001 to AC-005, AT-001 to AT-019 pass; gate adherence 100% |
| M6 | Export and safety (8–10) | Render service, loudnorm, C2PA, watermark, moderation layers 1–4, kids-safe, admin queue | AC-011, AC-012, AC-013, AC-021, AC-023, AC-027 pass |
| M7 | Explore and remix (9–11) | Template versions, slot types, diff and cost preview, first-party cache, 30 templates | AC-014, AC-019, AC-020 pass |
| M8 | Billing and hardening (11–13) | Stripe, lots, caps, rate limits, dashboards, load, red-team, pen test | PRD §15.3 gates |

---

## 24. Engineering deliverables

| ID | Requirement | Traces | M/O | Ph |
|---|---|---|---|---|
| DL-001 | ADRs MUST be written for each decision in §25 and kept in `docs/adr/`. | NFR-MNT-004 | M | 1 |
| DL-002 | An OpenAPI specification MUST be published for the REST API. | TR-API-002 | M | 1 |
| DL-003 | Provider contract test suites MUST exist for every adapter. | TR-GW-011 | M | 1 |
| DL-004 | A Director eval report (golden set results by model) MUST be produced for D-05. | VAL-008 | M | 0 |
| DL-005 | A continuity benchmark report MUST be produced. | VAL-002 | M | 0 |
| DL-006 | A load test report MUST be produced before launch. | TR-TST-007 | M | 1 |
| DL-007 | A penetration test report with remediation MUST be produced before launch. | NFR-SEC-007 | M | 1 |
| DL-008 | An accessibility audit (WCAG 2.2 AA) MUST be produced before launch. | NFR-A11Y-001 | M | 1 |
| DL-009 | A data protection impact assessment MUST be produced before launch. | NFR-PRV-004 | M | 1 |
| DL-010 | A legal memo on terms, AI disclosure, likeness and COPPA MUST be produced. | VAL-007 | M | 0 |
| DL-011 | Runbooks MUST be written for the incidents in TR-REL-006. | TR-REL-006 | M | 1 |
| DL-012 | The requirements traceability matrix MUST be generated and kept current. | TR-RTM-003 | M | 1 |
| DL-013 | A licence inventory of all dependencies MUST be produced. | TR-STK-002 | M | 1 |
| DL-014 | A provider terms register (model, terms version, commercial use, retention) MUST be maintained. | VAL-001, NFR-CMP-005 | M | 0 |

---

## 25. Technical decisions

| ID | Decision | Choice | Status |
|---|---|---|---|
| D-T1 | Where the Director's tools run | In the browser against the project store; server-side runs in production for pause and resume | Decided |
| D-T2 | Workflow engine | Trigger.dev v4 at MVP; Temporal if scale or workflow complexity demands it | Proposed |
| D-T3 | Sync model | Single writer per project with optimistic revisions and 409 rebase; CRDT (Yjs) in Phase 3 | Decided |
| D-T4 | Auth provider | Better Auth or Clerk; decide on pricing and RLS integration | Open |
| D-T5 | Storage | Cloudflare R2 with CDN (no egress fees) | Proposed |
| D-T6 | Render engine | Remotion now; HyperFrames evaluated (D-14) | Open |
| D-T7 | Browser media | Mediabunny + WebCodecs; no ffmpeg.wasm | Decided |
| D-T8 | Drag and drop | dnd-kit in production for keyboard support | Proposed |
| D-T9 | Cache scope | Workspace scope plus a global scope for first-party template defaults only | Decided |
| D-T10 | Model catalog | YAML in the repo loaded into Postgres, hot-reloaded, nightly price check | Decided |
| D-T11 | Director model | Claude Opus 5.5 in the prototype behind an adapter; final after VAL-008 | Open |
| D-T12 | Retired models | Status `retired` in the catalog; outputs kept; routing excludes it (Sora removed Dec 2026) | Decided |
| D-T13 | Bring your own key | Per-capability choice of Kinora credits or the person's own connection; sealed keys; OpenAI-compatible Director translation (§8.6) | Decided |

---

## Appendix A: Environment variables (prototype)

| Variable | Effect |
|---|---|
| `ANTHROPIC_API_KEY` or `ANTHROPIC_AUTH_TOKEN` | Enables the live Director |
| `KINORA_DIRECTOR` | `live` forces the live Director (for example with an `ant auth login` profile); `demo` forces the offline Director |
| `KINORA_DIRECTOR_MODEL` | Overrides the Director model (default `claude-opus-5-5`) |
| `FAL_KEY` | Enables real image and video generation through the fal queue |
| `DATABASE_URL` | Turns on accounts, server storage and the server credit ledger |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Session signing secret and public URL (the secret is required in production) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sends magic-link email; without it, development shows links in a dev inbox |
| `GOOGLE_CLIENT_ID`/`SECRET`, `APPLE_CLIENT_ID`/`SECRET` | Optional social sign-in |
| `KINORA_WELCOME_CREDITS` | Credits granted to each new workspace (default 300) |
| `CRON_SECRET` | Protects `POST /api/cron/maintenance` (sweeper, reconciliation, Trash purge, version pruning) |
| `KINORA_SECRETS_KEY` | 32 random bytes, base64 (`openssl rand -base64 32`). Encrypts saved provider keys; required in production. Changing it makes saved keys unreadable |
| `KINORA_MEDIA_DIR` | Where generated media is stored (default `.data/media`) |
| `KINORA_ALLOW_LOCAL_PROVIDERS` | `1` allows http and private-network addresses for the OpenAI-compatible provider (Ollama, LM Studio). Development only |
| `KINORA_ELEVENLABS_VOICE` | ElevenLabs voice id used for voiceover on a person's own account |

## Appendix B: Known prototype gaps

The full list is generated in [requirements/RTM.md](./requirements/RTM.md). The most important:

- Accounts, server storage, Trash, version history and the server credit ledger exist; billing (Stripe), plans and row-level security do not yet.
- Saves are whole documents with optimistic revisions; a conflict keeps both versions rather than rebasing commands.
- Generation still runs from the browser and reports each success to the ledger; charges are clamped to the approved quote, but production must run jobs server-side (TR-ARC-006).
- Render, C2PA signing and provider fallback are simulated; the fal path has not been run with a real key.
- Own-account (bring your own key) adapters follow each provider's public docs but have not been run against live accounts; media is stored on local disk and rate limits are per process (§8.6, PROVIDERS.md §5).
- There is no Library, Simple/Pro switch, SRT/VTT download or watermark.

## Appendix C: Changes from TD v1

- Added numbered technical requirements with traces to the PRD, engineering deliverables, and the requirements checker.
- Added the v2 document schema, invariants, transactions with revisions and 409 rebase, approval tokens, SSE events, adapter contract, catalog statuses including `retired`, consistency pipeline, export pipeline, full schema, ledger lots, rate limits, reliability, testing and milestones with exit criteria.
- Removed Sora from the architecture and routing (OpenAI ended the Sora API on 24 Sep 2026).
- Workflow engine changed from Temporal-first to Trigger.dev v4 at MVP (D-T2).
