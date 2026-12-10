# Kinora: Technical Design

| | |
|---|---|
| **Status** | Draft v1.0, 10 Dec 2026 |
| **Scope** | Architecture for the production system, plus what the prototype in this repo implements |
| **Companion docs** | [PRD.md](./PRD.md) · [RESEARCH.md](./RESEARCH.md) |

---

## 1. Requirements that drive the architecture

| Requirement | Target |
|---|---|
| Agent responsiveness | First token < 1.5s p50; storyboard plan < 15s p50 |
| Editor interactivity | 60fps timeline scrubbing; edits reflect in preview < 50ms |
| Generation throughput | 50k concurrent jobs; each provider has separate concurrency limits |
| Preview = export | The same composition code renders the browser preview and the server MP4 |
| Cost integrity | Every provider call is metered; ledger reconciles to invoices ±1%; failures auto-refunded |
| Model agility | Add or swap a model through a registry change, not a deploy |
| Compliance | C2PA on every export; moderation before every generation; audit log of agent actions |

---

## 2. System architecture

```
                         ┌──────────────────────── Browser (Next.js client) ─────────────────────────┐
                         │  Home · Explore · Studio(Story | Canvas | Edit | Export) · Director dock   │
                         │  Project store (Zustand + temporal undo) ── Command bus ── Yjs doc (P2)    │
                         │  Remotion <Player> preview · Mediabunny/WebCodecs (thumbs, proxies)        │
                         └──────────┬──────────────────────┬──────────────────────┬──────────────────┘
                                    │ SSE (agent stream)   │ REST/tRPC            │ WebSocket (job events)
┌───────────────────────────────────▼──────────────────────▼──────────────────────▼──────────────────┐
│ Edge/API tier (Next.js route handlers on Vercel/Fly)                                                │
│  /api/agent   → Director service (Claude Messages API, streaming, tool schemas, prompt caching)     │
│  /api/projects, /api/templates, /api/assets (signed upload URLs), /api/credits                      │
│  /api/generate → Generation Gateway (enqueue)                                                       │
└───────────┬───────────────────────┬──────────────────────────┬──────────────────────────────────────┘
            │                       │                          │
   ┌────────▼────────┐    ┌─────────▼─────────┐      ┌─────────▼──────────┐
   │ Postgres (Neon/ │    │ Workflow engine   │      │ Realtime hub       │
   │ RDS) + RLS      │    │ (Temporal/Inngest)│      │ (Ably/Liveblocks/  │
   │ projects, ledger│    │ job DAG runs,     │      │  self-hosted WS)   │
   │ templates, audit│    │ retries, fallbacks│      └────────────────────┘
   └─────────────────┘    └───┬──────────┬────┘
                              │          │
            ┌─────────────────▼──┐   ┌───▼───────────────────────────────┐
            │ Model Router       │   │ Render service                    │
            │ registry + scoring │   │ Remotion Lambda / Cloud Run       │
            │ moderation preflight   │ + ffmpeg mux + C2PA signer        │
            └───┬────────────────┘   └───────────────────────────────────┘
                │ provider adapters
   ┌────────────┼──────────────┬────────────────┬──────────────────┬──────────────────┐
   ▼            ▼              ▼                ▼                  ▼                  ▼
 fal.ai     Google (Veo,   ByteDance        Kling / Runway     ElevenLabs        Self-hosted GPU
 (1000+     Nano Banana,   (Seedance,       / Sora (direct)    (TTS, music,      (LTX-2, Wan) for
 models)    Gemini TTS)    Seedream)                            dubbing)          Draft tier
                                         │
                                   Object storage (S3/R2) + CDN; content-addressed asset keys
```

---

## 3. Stack

| Layer | Choice | Notes |
|---|---|---|
| App | **Next.js 16 (App Router), React 19, TypeScript** | Route handlers stream the agent over SSE |
| Styling | **Tailwind CSS 4**, custom design tokens, Geist + Instrument Serif | Dark, cinematic UI |
| State | **Zustand 5** + **zundo** (temporal undo/redo); **Yjs** for multiplayer (P2) | One normalized project document |
| Canvas | **@xyflow/react 13** | Custom node types, typed handles, drop-from-palette |
| Composition / preview | **Remotion 4** (`remotion`, `@remotion/player`) | Same React composition for preview and server render |
| Media I/O | **Mediabunny** + WebCodecs | Thumbnails, waveform, proxy transcodes, local import |
| Motion | **motion** (Framer Motion successor) | Micro-interactions |
| Validation | **Zod 4** | Shared schemas for commands, agent tools and the API |
| Agent | **@anthropic-ai/sdk**, Claude **Opus 5.5** (Director), **Haiku 5.5** (cheap sub-tasks: titles, tags, safety copy) | Manual streaming loop; tools executed client-side |
| Jobs | **Temporal** (or Inngest) | Durable DAG runs, retries, fallbacks, compensation (refunds) |
| DB | **Postgres** (+ pgvector for template search and consistency embeddings) | Row-level security per workspace |
| Storage | **S3/R2** + CDN, content-addressed keys | Immutable assets; signed URLs |
| Provenance | **c2pa-rs / c2pa-node** | Sign manifests at export |
| Observability | OpenTelemetry → Grafana/Honeycomb; Sentry; Claude API usage analytics | Agent traces per turn |

---

## 4. Domain model

A **Project** is one JSON document, the single source of truth. Story, Canvas and Edit are projections of it.

```ts
type Format = 'short' | 'reel' | 'drama' | 'kids' | 'ad' | 'explainer' | 'music' | 'story';
type Aspect = '9:16' | '16:9' | '1:1';
type Tier = 'draft' | 'balanced' | 'cinematic';

interface Project {
  id: string; title: string; logline: string; format: Format; aspect: Aspect; fps: 30;
  templateId?: string; remixOf?: string;            // lineage for remix and attribution
  bible: { style: StyleBible; cast: Character[]; locations: Location[] };
  scenes: Scene[];                                  // ordered; drives the Video track
  overlays: TextOverlay[];                          // text and caption track items
  audio: { music?: MusicTrack; voiceover: boolean; captions: CaptionStyle | null };
  graph: { nodes: WorkflowNode[]; edges: WorkflowEdge[] };   // the recipe
  slots: RecipeSlot[];                              // fields exposed for remix/batch
  settings: { tier: Tier; kidsSafe: boolean; budgetCredits: number; autoApproveBelow: number };
  createdAt: number; updatedAt: number;
}

interface Scene {
  id: string; title: string;
  narration: string;              // voiceover or dialogue ("NAME: line")
  visual: string;                 // what we see (no style words; style comes from the bible)
  shot: 'wide' | 'medium' | 'close-up' | 'extreme close-up' | 'over-the-shoulder' | 'aerial' | 'pov';
  camera: 'static' | 'push-in' | 'pull-out' | 'pan' | 'tilt' | 'orbit' | 'handheld' | 'tracking';
  durationSec: number; characterIds: string[]; transition: 'cut' | 'fade' | 'slide' | 'zoom';
  keyframe?: AssetRef; clip?: AssetRef; voice?: AssetRef;
  status: 'draft' | 'queued' | 'generating' | 'ready' | 'failed';
}

interface Character { id: string; name: string; description: string; voice: string; refs: AssetRef[]; locked: boolean }
interface AssetRef  { id: string; kind: 'image'|'video'|'audio'; url: string; model: string; seed?: number; cost: number; c2pa?: string }
```

**Prompt compilation** is deterministic: `compileShotPrompt(scene, bible, tier)` composes the style bible, the locked cast descriptions, shot/camera vocabulary, and negatives into the provider-specific prompt, and attaches reference images. Users and the Director never write model-specific prompts, which is how consistency is enforced as a system rather than a habit.

### Postgres (production)
```
workspaces(id, name, plan) · members(workspace_id, user_id, role)
projects(id, workspace_id, title, doc jsonb, version int, remix_of, template_id, updated_at)
project_snapshots(project_id, version, doc jsonb, created_at)          -- history and restore
templates(id, author_id, doc jsonb, genre[], format, embedding vector, stats jsonb, published)
assets(id, workspace_id, sha256, kind, url, model, provider, cost_credits, c2pa_manifest, meta jsonb)
jobs(id, project_id, node_id, kind, tier, model, status, provider_job_id, est_cost, attempts, error)
ledger_entries(id, workspace_id, job_id, amount, kind[grant|hold|capture|refund|purchase], created_at)  -- double entry
agent_turns(id, project_id, user_id, model, input_tokens, output_tokens, tool_calls jsonb, created_at)
audit_log(id, actor[user|director], action, target, diff jsonb, created_at)
```

---

## 5. Command bus: one API for the UI and the Director

Every mutation is a typed **command** (`{ type, payload }`) validated by Zod and applied by a reducer on the project store. The UI calls commands; the Director's tools *are* commands. This gives:
- **Parity:** anything the UI can do, the Director can do, and the reverse.
- **Undo:** commands go through the temporal store, so agent actions share the editor's undo stack, and each action chip in the chat has an undo.
- **Audit and collaboration:** commands serialize to the audit log and to Yjs updates (P2).
- **Testing:** the agent is evaluated by replaying tool calls against golden project states.

Command families: `project.*` (title, aspect, format, tier), `scene.*` (add, update, delete, reorder, split), `bible.*` (character add/update, style set), `graph.*` (node add/update/connect/delete), `timeline.*` (overlay add/update/delete, music set, captions set), `generate.*` (request, cancel), `nav.*` (navigate), `project.remix`.

---

## 6. The Director (agent) design

### 6.1 Why this shape
The Director's tools mutate **live, in-browser state** (the open project) and some spend money. So:
- **Messages API with a manual streaming loop**, not a hosted sandbox. Tools run in the browser against the project store. The server never needs the project's mutable state beyond the snapshot sent with each turn.
- **Human-in-the-loop approval** for spending tools is a first-class requirement, and the manual loop is designed for it.
- Managed Agents (Anthropic-hosted loop and container) is reserved for **long background jobs** (P2), e.g. "make all 10 episodes overnight", where a durable server-side loop with a session budget fits better.

### 6.2 Protocol
```
Browser                                   /api/agent (route handler)                 Claude API
  │ POST {messages, snapshot, screen}  ──▶ build system + tools; stream ─────────▶  messages.stream
  │ ◀── SSE: text deltas, tool_use start/partial, final message ◀──────────────────  (opus-5-5)
  │ validate each tool_use input (Zod) ─▶ if spending tool → approval card
  │ apply command(s) to the store → tool_result (ok + diff summary | is_error)
  │ POST {messages + assistant turn + tool_results, fresh snapshot} ─▶ … loop until end_turn
```
- **The client owns the transcript** and sends it back verbatim each turn, including assistant content blocks such as thinking and fallback blocks, unchanged (required for preserved thinking).
- **Eager input streaming** is on for tools with large inputs (`create_storyboard`) so storyboard cards render as they stream. Inputs are validated client-side with Zod before execution; `max_tokens` and `refusal` stop reasons are checked before running any tool.
- **Refusal fallback** is on (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`), so a safety decline on Opus 5.5 can be re-served by the fallback model within the same call.
- **Effort** is set explicitly: `medium` for chat turns; `high` for "plan the whole episode" turns.

### 6.3 Context and caching
- **System prompt** (frozen, cached): persona, principles (ask ≤ 3 questions, never spend without approval, explain changes briefly), format playbooks (ad hook structures, kids pedagogy, micro-drama beats), prompt-compilation rules, safety rules.
- **Tools** (deterministic order, cached).
- **Per-turn context**, appended *after* the cache breakpoint in the user turn: `<screen>`, `<selection>`, and a compact `<project>` snapshot (titles, ids, durations, statuses; ~300–800 tokens). Large fields such as full asset metadata are omitted; the Director can call `get_scene` for details.
- **Long projects:** server-side compaction (beta) once a conversation passes the trigger, with the summary kept in the project.

### 6.4 Tool surface (v1)
| Tool | Spends credits | Purpose |
|---|---|---|
| `create_storyboard` | no | Title, logline, format, aspect, style, cast, scenes[], replacing or appending |
| `update_scene`, `add_scene`, `delete_scene`, `reorder_scenes` | no | Scene edits |
| `add_character`, `update_style` | no | Story Bible |
| `set_project` | no | Aspect, tier, format, kids-safe, title |
| `add_text_overlay`, `set_music`, `set_captions` | no | Timeline |
| `add_workflow_node`, `connect_workflow_nodes` | no | Canvas |
| `navigate` | no | Change screen / filter Explore |
| `remix_project` | no | Duplicate with keep/replace choices + new storyboard |
| `estimate_cost` | no | Dry run |
| `generate_assets` | **yes → approval** | Keyframes, clips, voice, music for scene ids at a tier |
| `run_workflow` | **yes → approval** | Execute the graph or downstream of a node |
| `export_video` | **yes → approval** | Render with preset |

### 6.5 Guardrails
- Spending tools never execute without an explicit approval click, unless the user set `autoApproveBelow` and the estimate is under it.
- Per-turn tool budget (max 12 tool calls per user message) and loop cap (8 iterations) prevent runaway loops.
- Tool inputs are untrusted: IDs are checked against the project, strings are length-capped, URLs allow-listed.
- Moderation preflight on any text that becomes a generation prompt.

### 6.6 Evaluation
A golden set of ~300 prompts across formats ("bakery reel", "water-cycle lesson for 6-year-olds", "episode 2 of my drama") scored for valid tool calls, storyboard structure (hook in ≤ 2s for ads, a learning objective for kids), consistency of cast references, cost-awareness (never calls spending tools without being asked), and turn count. Regression runs on every prompt change; production sampling with LLM-judge plus human review.

---

## 7. Generation gateway and model router

### 7.1 Registry (data, not code)
```yaml
- id: veo-3.1
  capability: [t2v, i2v]
  provider: { primary: google, fallback: fal }
  tiers: [cinematic]
  strengths: { realism: 0.9, motion: 0.8, dialogue_lipsync: 0.9, stylized: 0.6 }
  audio: native
  max_duration_s: 8
  aspects: ['16:9', '9:16']
  price: { unit: second, credits: 40, with_audio_credits: 60 }
  license: { commercial: true, ads: true }
  health: { p50_latency_s: 70, failure_rate_7d: 0.02 }
```
Entries are loaded from Postgres and refreshed every minute; health is updated by job outcomes.

### 7.2 Routing
`score(model, shot) = Σ w_i · fit_i(shot, model) − λ_price · price − λ_latency · latency − λ_fail · failure_rate`, filtered by hard constraints (capability, aspect, duration, license for the project's use, kids-safe compatibility, provider up). Shot features come from the scene: dialogue present → `dialogue_lipsync`; fast camera or action words → `motion`; style bible stylized → `stylized`. The tier sets the λ weights. Users can pin a model per scene or node.

### 7.3 Job lifecycle (Temporal workflow per request)
1. **Estimate** → place a ledger **hold**.
2. **Preflight**: moderation (text and reference images), likeness/IP checks, prompt compilation.
3. **Dedupe**: hash(compiled prompt + refs + model + seed + params) → cache hit returns the existing asset at zero cost.
4. **Submit** to the provider (webhook preferred, polling fallback); stream progress over WebSocket.
5. **On failure or refusal**: retry with backoff, then **fallback model**; if all fail → **refund the hold** and surface a plain-language reason.
6. **On success**: store in object storage (content-addressed), attach provenance (C2PA ingredient + provider watermark passthrough), **capture** the ledger hold at actual cost.

### 7.4 Graph execution
The workflow graph is a typed DAG. Port types: `text`, `script`, `storyboard`, `image`, `video`, `audio`, `cast`, `style`, `timeline`. A run topologically sorts the nodes, skips nodes whose input hash is unchanged (memoized), and runs independent branches in parallel up to the workspace concurrency. Scenes fan out per node (an Image node over a storyboard yields one job per scene).

---

## 8. Composition, preview and rendering

- **One composition** (`KinoraComposition`) renders the project in React: scene clips (video, or keyframe with Ken-Burns pan/zoom when no clip yet), transitions, text overlays, captions synced to narration, a music bed with ducking under voice.
- **Preview**: `@remotion/player` in the Edit tab; seeking and edits are instant because nothing is pre-rendered.
- **Export**: the server renders the same composition via **Remotion Lambda** (or Cloud Run) → MP4 (H.264/AAC; HEVC/ProRes for Pro) → **C2PA signer** adds a manifest (AI-generated assertion, ingredients, models used) → CDN link.
- **Captions**: word timestamps come from TTS alignment when we generated the voice, otherwise from ASR (Whisper-class) → caption track → burned in or SRT/VTT.
- **Licensing**: Remotion's company license ("Remotion for Automators", $0.01/render, $100/month minimum) is budgeted. A contingency export path with Mediabunny + WebCodecs (client-side) exists for cost-sensitive Draft exports.

---

## 9. Media pipeline
- Uploads go directly to storage via signed URLs; client-side Mediabunny generates a thumbnail, duration and proxy before upload, for instant timeline use.
- Asset keys: `ws/{workspace}/assets/{sha256}.{ext}`, immutable and cacheable forever; derived renditions under `/r/{preset}/`.
- Reference images for Cast Lock are normalized (crop to face/body, 1024px) and embedded (face + CLIP) for the consistency check.

---

## 10. Credits ledger
Double-entry ledger in Postgres: `purchase/grant → available`, `hold` at submit, `capture` at success (actual cost ≤ hold), `refund` at failure. Balances are a materialized view; provider invoices reconcile nightly. Idempotency keys on every job transition prevent double charges.

---

## 11. Safety, provenance and privacy
- **Moderation preflight**: text classifier (LLM + rules) and image classifier for references; kids-safe policy profile; real-person likeness detection (face match against a public-figure index is out of scope; we use consent-gated identity for user uploads plus prompt-level name checks).
- **Output review**: sampled frame moderation on generated video before delivery.
- **C2PA**: manifest on every exported file; provider watermarks such as SynthID are preserved.
- **Privacy**: workspace data isolation via Postgres RLS; signed URLs with short TTL; PII-free agent logs (user content is stored with the project, not in analytics); deletion cascades to assets and provider-side files where supported.
- **Kids**: no under-13 accounts; Kids format enforces the kids-safe profile; publish flow prompts "Made for Kids" designation.

---

## 12. Observability and quality
- Traces per agent turn (latency, tokens, cache hit rate, tool calls, errors) and per job (provider, latency, retries, cost).
- Dashboards: spend vs. refunds, failure rate by model, consistency-check pass rate, time to first export.
- Weekly model eval: a fixed shot suite per capability scored by humans + auto-metrics; results update registry `strengths`.

---

## 13. Deployment and scale
- Web/API: Vercel (or Fly.io) with edge caching for Explore.
- Workers: Temporal Cloud + autoscaled worker pool (k8s); GPU pool (Modal/RunPod/own) for self-hosted Draft models.
- Render: Remotion Lambda with per-region concurrency; long renders chunked.
- Data: managed Postgres with read replicas; Redis for rate limits and presence; R2/S3 + CDN.
- Scale levers: provider concurrency pools, job priority by plan, Draft-tier self-hosting, dedupe cache.

### Cost model (per 30s Balanced short, indicative)
| Item | Est. |
|---|---|
| Director tokens (cached) | $0.02–0.08 |
| 6 keyframes | $0.10–0.30 |
| 6 × 5s video shots | $1.50–4.50 |
| Voice + music | $0.05–0.30 |
| Render + C2PA | $0.02 |
| **Total COGS** | **≈ $1.70–5.20** → priced at ≈ 2.5× in credits |

---

## 14. What this repository's prototype implements

| Area | Prototype | Production gap |
|---|---|---|
| Home, Explore (24 templates), Studio tabs | ✅ full UI | Community templates, search embeddings |
| Project document + command bus + undo/redo | ✅ Zustand + zundo, localStorage persistence | Postgres, Yjs, snapshots |
| Director dock on every screen | ✅ streaming Claude Opus 5.5 with client-executed tools and approval cards; **offline demo Director** when no API key | Evals, compaction, telemetry |
| Story mode + Cast & Style Lock | ✅ scene cards, cast, style presets, prompt compilation | Reference uploads, consistency check |
| Canvas | ✅ React Flow, drag from palette, typed connections, run with simulated jobs | Durable execution engine |
| Edit | ✅ Remotion Player preview, multi-track timeline, reorder, trim, split, overlays, captions, music | Audio waveform, ducking, real media |
| Generation | ✅ Provider interface + **demo provider** (procedural art), cost estimates, failure refunds; fal.ai queue adapter behind `FAL_KEY` | Real gateway, queue, ledger |
| Export | ✅ export sheet, presets, C2PA/disclosure UI (simulated render) | Remotion Lambda + c2pa signing |

Environment variables: `ANTHROPIC_API_KEY` (or an `ant auth login` profile plus `KINORA_DIRECTOR=live`) enables the real Director; `FAL_KEY` enables real image and video generation through the fal.ai queue adapter. `KINORA_DIRECTOR=demo` forces the offline Director.

---

## 15. Milestones
1. **M1 (wk 0–4):** document model + commands, Director v1 with tools, Story mode, demo provider, Explore v1.
2. **M2 (wk 4–8):** gateway + router + ledger, real image/video/voice, Edit tab with Remotion, export with C2PA, private alpha.
3. **M3 (wk 8–16):** consistency check, batch, publish integrations, library and brand kits, kids mode v2, public beta.
4. **M4 (wk 16–28):** collaboration (Yjs), community templates, marketplace, mobile review app, GA.
