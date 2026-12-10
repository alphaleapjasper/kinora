# Kinora: Product Requirements Document

| | |
|---|---|
| **Product** | Kinora, the AI film studio anyone can direct |
| **Status** | Draft v1.0, 10 Dec 2026 |
| **Companion docs** | [RESEARCH.md](./RESEARCH.md) · [TECHNICAL_DESIGN.md](./TECHNICAL_DESIGN.md) |

---

## 1. Summary

Kinora lets anyone, including someone with zero film, editing or prompting knowledge, turn an idea into a finished short, reel, drama episode, kids' lesson or ad. A built-in creative partner, **the Director**, lives on every screen. It interviews you, writes the script, casts and locks your characters, plans the shots, picks the right AI model for each shot, asks before spending your credits, and edits the result with you.

Underneath, every project is a **workflow recipe**. You can open it as a storyboard, a drag-and-drop node canvas or a professional timeline, and **remix** it with a new idea, script or product in one click.

**Positioning:** *CapCut's ease + Higgsfield's cinematic power + Figma Weave's reusable workflows, behind one assistant that can drive all of it.*

---

## 2. Problem

1. **Beginners can't direct.** Today's tools expose model names, prompt syntax and shot vocabulary. People with good ideas stall on a blank prompt box.
2. **AI video doesn't hold together.** Characters, outfits and locations drift from shot to shot. Users regenerate 15–20 times per scene.
3. **Money anxiety.** Failed generations still cost credits, prices are opaque, and agents can spend without asking.
4. **Tool-hopping.** Generate in one app, edit in another, caption and voice in a third.
5. **Nothing is reusable.** A video that worked can't easily become the template for the next ten, and naive duplication now risks demonetization (YouTube "inauthentic content", July 2026).

---

## 3. Goals and non-goals

### Goals (first 12 months)
- **G1, time to first video:** a first-time user exports a video they're happy with in **under 10 minutes**, median.
- **G2, consistency:** **≥ 85%** of multi-scene projects pass the automated character-consistency check without manual regeneration.
- **G3, trust:** fewer than **1%** of credit spend lands on failed or refused generations; **0** agent spends above the user's approval threshold without consent.
- **G4, reuse:** **≥ 30%** of exported videos start from a remix or template.
- **G5, depth:** **≥ 15%** of weekly active creators use the Canvas or Timeline, which shows the product grows with the user.

### Non-goals (v1)
- Training custom foundation models. We orchestrate best-in-class third-party and open-weight models.
- Real-time live streaming or VTuber avatars.
- Accounts for under-13s (kids' *content* is in scope; kids' *accounts* are not).
- Native mobile editing apps. Mobile web is responsive for review, chat and light edits; native apps come in phase 3.
- Generating likenesses of real people without verified consent.

---

## 4. Personas

| Persona | Who | Wants | Fears |
|---|---|---|---|
| **Maya, the first-timer** | 34, runs a bakery, has never edited video | A 20s reel for her new croissant, today | Looking amateur; wasting money; jargon |
| **Leo, the faceless creator** | 22, runs 3 YouTube Shorts channels | 5–10 shorts a week in a consistent style | Demonetization; repetitive output; slow tools |
| **Priya, the educator** | 41, teacher and parent | A 2-minute animated lesson for 6-year-olds about the water cycle | Unsafe or scary content; inaccuracy |
| **Sam, the storyteller** | 28, aspiring screenwriter | A 10-episode vertical micro-drama with recurring characters | Characters drifting; no control over shots |
| **Ana, the growth marketer** | 31, DTC brand | 12 ad variants (hooks × audiences × formats) by Friday | Off-brand visuals; rights issues; cost overruns |

---

## 5. Jobs to be done

1. *When I have an idea but no skills, help me turn it into a plan I can approve,* so I'm confident before spending anything.
2. *When I make several scenes, keep my characters and look identical,* so it feels like one film.
3. *When something worked, let me make the next one with new content in minutes,* so I can publish consistently.
4. *When I want control, let me drop down to shots, nodes and a timeline,* so the tool never caps my ambition.
5. *When I'm about to spend money, show me exactly what it costs and refund failures,* so I trust the product.
6. *When I publish, make it platform-ready and compliant,* so I don't get labeled, flagged or demonetized unfairly.

---

## 6. Product principles

1. **One project, three depths.** Chat, Storyboard and Canvas/Timeline are views of the same document, so switching never loses work.
2. **The Director can do anything you can.** Every UI action is a command the assistant can call; every assistant action is visible, undoable and explained.
3. **Plan cheap, render once.** Script → storyboard keyframes (cents) → approved shots → video (dollars).
4. **Consistency is a system.** The Story Bible (cast, locations, style) is injected everywhere automatically.
5. **No surprise bills.** Cost estimate on every action, approvals above a threshold, automatic refunds for failures.
6. **Outcome language, not model language.** "Draft / Balanced / Cinematic" and "make it moodier", with model names available only on demand.
7. **Make it yours.** Remix encourages originality: new voice, new script, new perspective. The product is built for creators, not content farms.
8. **Safe and honest by default.** Content Credentials, disclosure helpers, kids-safe mode, likeness and IP protection.

---

## 7. Experience overview

### 7.1 Information architecture
```
Home ── idea box, format chips, continue projects, featured workflows
Explore ── workflow gallery by genre/format/goal → preview → "Use" or "Remix"
Studio (per project)
  ├─ Story     ── logline, script, storyboard scene cards, Story Bible (Cast · Style)
  ├─ Canvas    ── drag-and-drop node graph of the workflow recipe
  ├─ Edit      ── preview player + multi-track timeline
  └─ Export    ── formats, captions, Content Credentials, publish
Library ── characters, voices, brand kits, assets (P1)
Director dock ── on EVERY screen; context-aware chat + quick actions
```

### 7.2 Core loop
**Idea → Interview → Plan (storyboard) → Lock (cast & style) → Preview (keyframes) → Generate (shots, voice, music) → Edit → Export → Remix**

The Director moves the user forward at each step with one clear next action. A pro can jump anywhere.

---

## 8. Functional requirements

Priority: **P0** = launch (MVP), **P1** = within 3 months of launch, **P2** = later.

### F1. The Director (assistant on every screen), P0
- **F1.1** A persistent dock (right rail on desktop, bottom sheet on mobile) that is available on Home, Explore and every Studio tab.
- **F1.2** **Screen awareness:** every message carries the current screen, the selection (scene, node, clip) and a compact project snapshot.
- **F1.3** **Tool-driven:** the Director edits the project through typed commands: create storyboard, add/update/reorder/delete scenes, add characters, set style, add workflow nodes, edit timeline, set aspect, generate assets, navigate, remix, export.
- **F1.4** **Approval gates:** any command that spends credits shows an inline approval card (what, which tier, estimated cost, remaining balance). Auto-approve can be set per project, up to a threshold; default is $0, so every spend asks.
- **F1.5** **Explain and undo:** every agent change appears in the transcript as an "action chip" with a one-click undo. Agent edits share the editor's undo stack.
- **F1.6** **Interview mode:** for vague ideas the Director asks at most 3 questions (audience, length/format, tone) with tappable suggestions, then proposes a plan.
- **F1.7** **Suggestions:** context chips per screen, e.g. Story: "Tighten the hook"; Edit: "Add captions"; Explore: "Find me a kids' science template".
- **F1.8** **Voice input** (P1) and **multilingual chat** (P1).
- **Acceptance:** from a one-sentence idea, the Director produces an approved storyboard in ≤ 2 turns for ≥ 80% of test prompts, and every mutation can be undone.

### F2. Home and idea intake, P0
- A large idea box ("What do you want to make?") with format chips: Short, Reel/TikTok, Drama episode, Kids lesson, Ad, Explainer, Music video, Story.
- Aspect auto-selected from the format (9:16 for social, 16:9 for YouTube/lessons), with an override.
- "Continue" rail for recent projects; "Start from a workflow" rail linking to Explore.
- **Acceptance:** typing an idea and pressing Enter creates a project and opens the Studio with the Director already planning.

### F3. Explore: workflow gallery, P0
- Grid of **workflow templates**, filterable by genre (Comedy, Drama, Horror, Romance, Sci-fi, Kids, Education, Product ad, UGC ad, Explainer, Music, Travel, Food), format and goal.
- Each card: animated preview, duration, aspect, steps (mini pipeline), typical cost range, difficulty, "Remixes" count.
- A detail sheet shows the recipe inputs ("You'll need: a product photo, a hook line"), the pipeline, a sample storyboard, and the buttons **Use this workflow** and **Remix with my idea**.
- Director integration: "Find me something like a Pixar-style bedtime story" filters and ranks the gallery.
- P1: community-published workflows, creator profiles, likes, trending. P2: a paid template marketplace with revenue share.
- **Acceptance:** ≥ 24 launch templates spanning all formats; "Use" creates a project pre-filled with the template's graph, scenes and style.

### F4. Story mode (script + storyboard), P0
- Logline, synopsis and **scene cards**: title, narration/dialogue, visual description, shot type, camera move, duration, characters present, keyframe thumbnail, status.
- Drag to reorder, duplicate, split, merge and delete scenes. Inline edit with "✨ Rewrite" (punchier, funnier, simpler for kids, translate).
- Running total of duration and estimated cost.
- **Acceptance:** all scene operations reflect in Canvas and Timeline immediately.

### F5. Story Bible: Cast & Style Lock, P0
- **Cast:** each character has a name, a visual description, reference images (uploaded or generated character sheet: front, ¾, profile), outfit variants, and a voice (TTS voice + style).
- **Style:** look preset (Cinematic, Anime, 3D animation, Claymation, Watercolor, Documentary, UGC phone, Flat 2D), palette, lighting, lens, film grain, negative list.
- Locked items are injected into every image and video prompt and passed as multi-reference conditioning where the model supports it.
- **Consistency check** (P1): an embedding-similarity check of faces and outfits across keyframes; drifting shots are flagged with a "Fix drift" action.
- **Acceptance:** changing a character's description updates every scene prompt that references them (with a regeneration prompt for affected assets).

### F6. Canvas: drag-and-drop workflow builder, P0
- An infinite canvas (React Flow) with a **component palette**. Inputs: Idea, Script, Image upload, Product, Brand kit. AI: Script writer, Storyboard, Character, Style, Image, Video, Voice, Music, Lip-sync, Captions, Translate. Output: Assemble/Edit, Export.
- Drag a component from the palette onto the canvas; connect typed ports (text → image → video → edit); invalid connections are refused with an explanation.
- Each node shows the tier (Draft/Balanced/Cinematic), an optional explicit model, cost per run, status (idle / queued / running / done / failed) and an output preview.
- **Run all / run node / run downstream**, with an aggregated cost approval.
- **Recipe inputs:** mark any node field as a *slot*. Slots become the form when someone remixes the workflow.
- **Acceptance:** a user can build Idea → Script → Storyboard → Image → Video → Edit → Export by dragging, and run it.

### F7. Edit: timeline editor, P0
- A preview player (frame-accurate, 9:16/16:9/1:1) and a multi-track timeline: **Video** (scene clips), **Text/Captions**, **Voice**, **Music**.
- Operations: select, drag to reorder, trim duration by dragging edges, split at playhead, delete, transitions (cut, fade, slide, zoom), text overlays with style presets, auto-captions with styles (karaoke, bold pop, minimal), music with auto-ducking under voice (P1).
- Keyboard shortcuts: Space play/pause, S split, Del delete, ⌘Z/⇧⌘Z undo/redo, ←/→ step.
- Ken-Burns motion on still keyframes, so a storyboard previews as an animatic before any video is generated.
- **Acceptance:** edits play back without re-rendering; exported output matches the preview frame for frame (same composition engine).

### F8. Generation engine and model router, P0
- **Tiers:** *Draft* (fast, cheapest, for animatics), *Balanced* (default), *Cinematic* (best available).
- The router chooses a model per shot based on shot needs (dialogue/lip-sync → native-audio models; complex motion → motion-strong models; stylized → style-strong models), tier, aspect, duration, live model health and price.
- **Pre-flight check:** safety and moderation are checked before submission, with plain-language reasons and an "Auto-fix prompt" option.
- **Auto-retry on failure** across fallback models at no extra charge.
- Live progress and per-asset history (variants, "pin as final").
- **Acceptance:** zero model names are required to finish a video; pros can override per node or scene.

### F9. Credits, cost and budgets, P0
- Price shown on every generate button and in every approval card. The project shows a running total.
- **Pay-for-success:** failed, refused and timed-out jobs are refunded automatically and visibly.
- **Preview-before-pay:** storyboard keyframes cost a small fraction of video. The UI pushes users to approve the animatic first.
- Per-project budget cap; agent approval threshold; monthly spend alerts.
- **Acceptance:** credit ledger reconciles to provider invoices within ±1%.

### F10. Remix and batch variants, P0 (batch P1)
- **Remix** on any project or template: choose what to keep (Cast, Style, Structure, Music) and what's new (Idea, Script, Product, Language). The Director rewrites the script for the new idea and rebuilds the storyboard on the same recipe.
- **Batch** (P1): fill a table of slot values (e.g., 4 hooks × 3 audiences) to make N variants with one approval.
- **Originality coach:** flags near-duplicate scripts, suggests personal touches, and warns when output risks "mass-produced" classification.
- **Acceptance:** remixing a 6-scene project with a new idea takes ≤ 1 minute of user time before generation.

### F11. Export and publish, P0
- Presets: TikTok/Reels/Shorts (9:16, 1080×1920), YouTube (16:9, up to 4K), Square (1:1), plus a GIF/teaser.
- Burned-in or sidecar captions (SRT/VTT); auto-reframe between aspects (P1).
- **C2PA Content Credentials** embedded on every export; a disclosure helper with copy-paste platform labels and a reminder to toggle "Altered or synthetic content" / AI labels.
- Direct publish to YouTube/TikTok/Instagram (P1) with "Made for Kids" prompts for kids' projects.
- **Acceptance:** exported MP4 validates as C2PA-signed; render failures are refunded.

### F12. Safety, kids mode and rights, P0
- **Kids-safe mode** (auto-on for the Kids format): stricter content filters, no scary or violent shots, age-appropriate vocabulary checks in scripts, gentle music, slower pacing, and a fact-check pass for educational claims (Director with citations, P1).
- Likeness protection: blocks real public figures and requires verified consent for voice clones and personal likeness.
- IP guard: warns on trademarked characters and brands not owned by the user.
- Reporting and appeal flows.

### F13. Collaboration, P2
Share links (view/comment), multiplayer editing (CRDT), comments pinned to scenes and timecodes, team libraries and brand kits, roles.

### F14. Library and brand kits, P1
Reusable characters, voices, locations, brand kits (logo, colors, fonts, intro/outro), and an asset library with search.

---

## 9. Key user flows

### Flow A: Maya's croissant reel (first-timer, 6 minutes)
1. Home → types "a reel for my new pistachio croissant" → chip *Ad* is suggested → Enter.
2. Studio opens. The Director asks: *"Who's it for, and what's the vibe?"* with chips [Morning commuters] [Cozy & warm] [Fun & fast]. Maya taps two.
3. The Director proposes a 5-scene, 20s storyboard (hook → texture close-up → pull-apart → café ambiance → offer CTA), sets 9:16 and a "Cozy food" style, and asks for a product photo. Maya uploads one, and it becomes a locked Product reference.
4. Approval card: *"Preview keyframes, 5 images, Draft tier ≈ 10 credits."* Approve. The keyframes animate as a Ken-Burns animatic in Edit.
5. Maya says "make the hook funnier". The Director rewrites scene 1, and she undoes once and redoes.
6. Approval: *"Generate 5 shots (Balanced) + voiceover + music ≈ 180 credits."* Approve. Shots arrive; one fails and is auto-retried and refunded.
7. Export → TikTok preset, captions on, Content Credentials on → download.

### Flow B: Sam's micro-drama episode 2 (remix)
1. Opens Episode 1 → **Remix** → keeps Cast, Style, Structure; new: "Episode 2: she finds the letter".
2. The Director drafts a new 8-scene script using the same characters and locations; Sam edits dialogue in Story mode.
3. Sam opens Canvas and inserts a *Lip-sync* node for the dialogue scenes; Run downstream.
4. The consistency check flags scene 5 (hair color drift) → "Fix drift" → regenerated with stronger reference weight.

### Flow C: Priya's water-cycle lesson (kids mode)
1. Explore → *Kids · Science* → "Animated lesson with a friendly guide" → **Use**.
2. Fills the slots: topic "the water cycle", age 6–7, guide character "Drip the raindrop".
3. The Director writes a 6-scene lesson with a learning objective and a quiz ending, and flags one claim for review with a source.
4. Kids-safe mode is on: soft palette and gentle music. Export 16:9 with a "Made for Kids" reminder.

### Flow D: Ana's 12 ad variants (batch, P1)
1. Opens the brand's "UGC testimonial" workflow → **Batch** → 4 hooks × 3 audiences.
2. One approval for the total cost → 12 variants render → a compare grid → export all with naming conventions.

---

## 10. Monetization

| Plan | Price (indicative) | Includes |
|---|---|---|
| **Free** | $0 | Unlimited planning (Director, storyboards), Draft-tier animatics, 50 credits/month, watermark |
| **Creator** | $15/mo | 1,000 credits, Balanced tier, no watermark, 1080p, remix |
| **Pro** | $39/mo | 3,000 credits, Cinematic tier, 4K, batch, brand kits, priority queue |
| **Team** | $99/seat/mo | Shared libraries, collaboration, roles, invoicing |
| **Credit packs** | à la carte | Credits roll over 12 months on paid plans |

Unit economics: credits are priced at a provider-cost multiple (target **55–65% gross margin**). Margin improves over time through routing to cost-efficient models, caching duplicate generations, and self-hosted open-weight models (LTX-2, Wan) for the Draft tier.

---

## 11. Success metrics

- **North star:** *Videos exported per weekly active creator.*
- **Activation:** % of new users who export within 24h (target 40%); median time to first export (< 10 min).
- **Quality:** % of exports with no manual regeneration; consistency-check pass rate; export NPS.
- **Trust:** refund rate (target: failures fully refunded); spend-without-approval incidents (target 0); support tickets about billing per 1k users.
- **Depth:** % of WAU using Canvas or Timeline; remix rate; template publish rate (P1).
- **Retention:** W4 creator retention (target 35%); paid conversion (target 6%).
- **Agent quality:** tool-call success rate, undo rate on agent actions (lower is better), turns to approved storyboard.

---

## 12. Release plan

| Phase | Timeline | Scope |
|---|---|---|
| **0. Prototype** | Now | Clickable studio: Home, Explore, Story, Canvas, Edit, Export, the Director with tools, demo generation |
| **1. Private alpha** | +8 weeks | Real generation through the gateway, credits ledger, Cast Lock, export with C2PA, 24 templates, 200 users |
| **2. Public beta** | +16 weeks | Consistency check, batch variants, publish integrations, library and brand kits, kids mode v2, mobile web |
| **3. GA** | +28 weeks | Collaboration, community templates, marketplace, native mobile review app, enterprise SSO |

---

## 13. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Model churn and price changes | Registry + router; aggregator plus direct adapters; weekly eval harness |
| Provider outages | Multi-provider fallback per capability; queue with retries; status in the UI |
| Gross margin squeeze | Draft-tier self-hosting, dedupe cache, preview-before-pay reduces wasted video spend |
| Harmful or deceptive content | Pre-flight moderation, likeness/IP guards, C2PA, reporting; kids-safe mode |
| "AI slop" reputation and platform demonetization | Originality coach, personalization-first remix, education on platform policies |
| Agent errors erode trust | Typed commands, validation, approval gates, transcript action chips with undo |
| Remotion licensing cost at scale | Budgeted ($0.01/render); fallback plan: own WebCodecs/Mediabunny export path |

---

## 14. Open questions
1. Do we let advanced users bring their own API keys (BYOK) for certain providers?
2. Kids mode: do we require educator verification for "educational" claims labeling?
3. Marketplace economics: revenue share percentage and template licensing terms.
4. Which languages to support for the Director and voiceover at GA (proposal: EN, ES, PT, FR, DE, HI, JA, KO, ZH, AR)?
