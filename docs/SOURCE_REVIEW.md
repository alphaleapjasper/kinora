# Kinora: Review of outside research (Dec 2026)

Version 2 of the [PRD](./PRD.md) and [Technical Design](./TECHNICAL_DESIGN.md) was rebuilt after reviewing five outside documents and one reference format. This file records what was adopted, what was changed and what was rejected, so later readers know where each idea came from.

## 1. Sources reviewed

| # | Source | Type | Overall value |
|---|---|---|---|
| S1 | "Clapper AI Video Studio" PRD v1.0 (docx) | Product requirements, ~1,100 lines, FR-001 to FR-093, NFR-001 to NFR-018, AC-001 to AC-015 | **High.** Most detailed and testable source |
| S2 | "Clapper" Technical Design (docx) | Architecture, schema, command bus, agent, DAG, router, DDL, ledger, testing, milestones | **High.** Strong engineering detail |
| S3 | "AI Video Studio" PRD v0.1 (pasted) | Strategy-led PRD with validation plan | **High for strategy.** Wedge, phasing and validation |
| S4 | "AI Video Studio" TD v0.1 (pasted) | Provider-adapter and reliability design | **Medium-high.** Adapter contract and operations |
| S5 | "AI Video Creation Platform" PRD/TD (pasted) | Generic outline | **Low.** Dated model and library choices; a few useful feature ideas |
| S6 | CAG LMS tender folder (Google Drive): requirements listing and traceability matrix | Format reference only | **High for format.** Every requirement numbered, rated M/O and mapped to evidence |

## 2. What was adopted

### From S1 (Clapper PRD)

- RFC 2119 wording and stable requirement IDs.
- Success metrics and targets: activation ≥ 35%, first draft ≤ 10 min, week-4 retention ≥ 25%, template share ≥ 40%, consistency retakes ≤ 15%, gross margin ≥ 50%, Director undo rate ≤ 10%, zero kids incidents (PRD §15).
- Simple/Pro mode, screen states, and the Director's guided flow, "Show me" coach marks, plan cards and ≤ 3 questions (FR-UX, FR-AGT).
- The Story Bible depth: turnaround sheets, wardrobe, likeness consent, locations, products, brand kit (FR-BIB).
- Composer drag-and-drop with keyboard alternatives, variations, takes and shot chaining (FR-CMP, FR-GEN).
- Timeline depth: J/L cuts, speed, ducking, keyframes, colour, reframe, safe areas, regenerate-in-place (FR-TL).
- Export: loudness targets, SRT/VTT, thumbnails, multi-aspect, C2PA, Free-plan watermark (FR-PUB).
- Remix engine: typed slots, exact duplicate at zero cost, diff and cost preview, batch from CSV, templatize, versioning (FR-RMX).
- Safety layers 1–4 and kids-safe rules; adults-only accounts (FR-SAF, FR-KID).
- Credit principle (1 credit ≈ $0.01 of cost, never charge above the quote) and plan tiers (PRD §14).
- NFR numbers (PRD §12), acceptance scenarios (PRD §13.1), decisions D-01 to D-13 (merged into PRD §18).

### From S2 (Clapper TD)

- Normalised project document v2 and invariants (TD §4).
- Command transactions with patches, effect intents, revisions, 409 rebase, command log and snapshots (TD §5).
- Director tool classes, paused runs, SSE events with Last-Event-ID, loop limits, ≥ 200-task eval set (TD §6).
- Content-addressed hashing including the prompt-compiler version and seed, cache scopes, dirty propagation (TD §7).
- Model catalog as data, routing score, nightly price check, consistency pipeline with a 0.75 similarity threshold (TD §8, §9).
- Media preparation, caption source priority, loudnorm, fast-start, C2PA `trainedAlgorithmicMedia` (TD §10).
- Postgres schema and reserve / consume / release ledger semantics with a sweeper and hourly reconciliation (TD §11).
- Rate-limit table, testing layers and milestones with exit criteria (TD §18, §21, §23).

### From S3 (AI Video Studio PRD v0.1)

- **The hard truth:** single features are table stakes; only the combination is defensible (PRD §1.1).
- **Launch wedge:** episodic short-form (15–90 s, 9:16 first) for creators and small businesses (D-02).
- **Kids phasing:** adult creators only; a kids product only after legal review (D-07, FR-KID-010).
- **Phase 0 validation** before the production build: provider terms, continuity benchmark, stills-first test, Director test, concierge MVP, pricing test, legal review (VAL-001 to VAL-009).
- **Retake factor** metric and "exported videos per active creator" as the north star (PRD §15).
- Credit lots spent first in, first out by expiry; non-expiring top-ups (FR-CRD-010, TR-LED-004).

### From S4 (AI Video Studio TD v0.1)

- Provider adapter contract: quote, submit, poll or webhook, cancel, fetch output, map error, moderation signals, actual cost, terms version (TD §8.2).
- Detect silent model reroutes, ingest outputs at once, weekly contract tests, terms and price alerts, kill switches, feature flags, dead-letter queue (TR-GW-006 to TR-GW-018).
- Portable project export to avoid lock-in (FR-ACC-014).
- Consent expiry and revocation; licence manifest per export; export QA (FR-SAF-007, FR-SAF-014, FR-PUB-015).
- Command envelope with idempotency key, base version, actor and approval quote ID (TD §5.1).
- Licence audit, including the Remotion versus HyperFrames question (TD §3.2, D-14).

### From S5 (generic platform document)

- Persona P-G (a trainer making short lessons), presenter/avatar node idea, screen recording (Phase 3), lower thirds, stickers and intro/outro overlays (FR-TL-033), community templates (FR-EXP-010), plugin extensibility (FR-API-004).

### From S6 (CAG LMS format)

- One row per requirement with a number, category, requirement text and M/O rating.
- A separate traceability matrix mapping every requirement to evidence, with summary counts and "mapped / not mapped" totals.
- Kinora's version: requirement tables in the PRD and TD, `docs/requirements/status.csv` for status and code evidence, and `npm run req:check`, which validates everything and generates [RTM.csv](./requirements/RTM.csv) and [RTM.md](./requirements/RTM.md).

## 3. What was changed or rejected

| Source idea | Decision | Reason |
|---|---|---|
| S1: a third-party model as the default Director LLM | Changed: Claude Opus 5.5 in the prototype, behind one adapter; final choice by eval (D-05, VAL-008) | The prototype is built and working on it; an eval should decide, not a preference |
| S2: Trigger.dev v4 | Adopted for MVP, with Temporal as the scale option (D-T2) | TypeScript-native queues with concurrency keys; less operations work |
| S1: dnd-kit throughout | Adopted for production lists and composer; the prototype keeps native drag-and-drop | Keyboard sensors are needed for accessibility |
| S2: auto-approve threshold default 20 credits | Rejected: default 0 | Beginners should see every spend until they choose otherwise |
| S5: GPT-4 as the agent, Stable Video Diffusion for "2-minute clips", self-hosting as the main path | Rejected | Dated or incorrect: current models generate seconds per call, and self-hosting is a Draft-tier cost lever, not the primary path |
| S5: Sora as a core model | Rejected | OpenAI discontinued the Sora API on 24 Sep 2026 |
| S5: ClipKit and Twick editor SDKs | Not adopted | Licences and maturity not verified |
| S5: client-side render as the main export | Kept as an option only | Server render is needed for C2PA signing and consistent output |
| S3: a dedicated kids product in Phase 2 | Moved to Phase 3 and gated on legal review (FR-KID-010) | Kids-safe *creation* mode for adult creators covers the launch need with far less COPPA risk |

## 4. Corrections and unverified claims

| Claim | Finding | Action |
|---|---|---|
| Sora is a leading video model (our v1 docs, S5) | OpenAI discontinued the Sora app on 26 Apr 2026 and the API on 24 Sep 2026 | Removed from routing (`RETIRED_MODELS` in `src/lib/router.ts`), RESEARCH.md and the TD; FR-GEN-028 added |
| Veo left the Gemini API on 22 Oct 2026 (outside research) | Not confirmed. Vertex AI's Veo docs now sit under the Gemini Enterprise Agent Platform | Marked [UNVERIFIED]; provider terms register (VAL-001, DL-014) |
| COPPA amendments | Confirmed: published 22 Apr 2025, effective 23 Jun 2025, compliance by 22 Apr 2026 | NFR-CMP-002 |
| HyperFrames as a Remotion alternative | Confirmed: HeyGen, Apache-2.0, HTML to MP4 with headless Chrome and FFmpeg, Lambda rendering | D-14, VAL-009 |
| Runway plan prices | Not re-checked | Marked [UNVERIFIED] in PRD §4 |
| Market size ($0.55B–$5.4B) | Wide range across analysts | Marked [UNVERIFIED range] in PRD §4 |
| ClipKit (JSON protocol plus MCP server) | Found only on third-party listings | Not adopted |

## 5. Gaps found in the prototype during the audit

The full list is in [RTM.md](./requirements/RTM.md). The audit also found:

- The Director's `set_project` tool can turn kids-safe mode off (FR-AGT-036, FR-KID-007, AC-012, AT-016).
- The project budget cap is stored but never enforced (FR-CRD-006, AC-017).
- Music has one model route (FR-GEN-004).

## 6. Sources consulted to verify claims

- [OpenAI: what to know about the Sora discontinuation](https://help.openai.com/en/articles/20001152-what-to-know-about-the-sora-discontinuation)
- [HyperFrames (GitHub)](https://github.com/heygen-com/hyperframes)
- [COPPA Rule, Federal Register (22 Apr 2025)](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule)
- [Twick documentation](https://ncounterspecialist.github.io/twick)
- [ClipKit listing](https://glama.ai/mcp/servers/gcoquk4xxa)
- [Vertex AI Veo documentation](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/veo/3-0-generate)
