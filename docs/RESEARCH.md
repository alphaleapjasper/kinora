# Kinora: Research Brief

*Working name: **Kinora** (from "kino", cinema). Research date: 10 December 2026.*

This brief summarizes the market, competitor, model, regulatory and technology research done before designing Kinora, an AI video studio meant to let a person with zero production knowledge make shorts, reels, dramas, kids' lessons and ads. Most public writing in this space is vendor-published or affiliate content. Claims that rest on such sources are marked as such, and nothing here should be read as an independent benchmark.

---

## 1. Executive summary

1. **The market is large and fragmented.** Analyst estimates for the AI video generator market in 2026 cluster around **$0.85–0.95B**, growing 15–20% a year, and social media is the fastest-growing segment. No product owns "the place everyone goes to make a video with AI".
2. **Products split into three camps, and each leaves a gap:**
   - *Prompt-to-video, script-to-video* (InVideo, Topview, OpenArt Director, Pippit): easy, but shallow, generic and hard to steer.
   - *Shot-level studios* (Higgsfield, Kling, Runway, LTX Studio): powerful, but they assume you know what a "dolly-in" or a "storyboard" is.
   - *Node canvases* (Figma Weave (ex-Weavy), Flora, Krea Nodes, Freepik/Magnific Spaces): flexible and reusable, but intimidating to beginners.
   **No product combines all three behind one assistant that can drive every screen.** That is Kinora's wedge.
3. **The #1 creative pain is consistency.** Characters, outfits and props drift between clips. Users report 15–20 regenerations per scene to get "close enough".
4. **The #1 trust pain is money.** Failed or refused generations still burn credits, credits expire, and one documented agent spent 9,000 credits without asking. A product that is **honest about cost before spending** has a real advantage.
5. **No single video model wins.** Veo 3.1, Seedance 2.x and Kling 3.0 each lead on different jobs: polish and native audio, arena rankings and lip-sync, multi-shot and value. Vendors also exit: OpenAI discontinued the Sora app on 26 Apr 2026 and the Sora API on 24 Sep 2026, so **every capability needs a second route**. The winning product **routes each shot to the right model** and hides that choice from beginners.
6. **Regulation has caught up.** EU AI Act Article 50 transparency duties have applied since **2 August 2026** (machine-readable marking plus disclosure of AI-generated video). YouTube reads C2PA and SynthID, and its July 2026 "inauthentic content" clarification demonetizes generic, templated, mass-produced video. Content provenance and "make it yours" guidance must be part of the product, not an afterthought, especially for "duplicate a workflow" features.

---

## 2. Market

| Source | 2026 estimate | Growth |
|---|---|---|
| Grand View Research | $946M | 20.3% CAGR to 2033; social media the fastest segment (20.8%) |
| Fortune Business Insights | $847M | 18.8% CAGR to $3.35B by 2034 |
| Future Market Insights | $949M | 15.7% CAGR to $4.08B by 2036 |

These figures count only spend on generator tools. The real addressable market is larger: short-form social video, performance ads, e-learning and kids' content, and the emerging **vertical micro-drama** category that several 2026 tools now target (Topview Drama Studio, Higgsfield Short Drama Studio, Pippit's "Short Drama Agent", Dreamina's Drama Agent).

**Who creates.** Solo creators and faceless channels; small businesses making ads and product videos; marketers producing variants at volume; teachers and parents making educational content; indie storytellers making serialized micro-dramas; agencies.

---

## 3. Competitive landscape

| Camp | Examples | What they do well | Gap Kinora exploits |
|---|---|---|---|
| Template editors | CapCut, Canva, VEED | Free or cheap, fast social edits, great timeline UX | Generative depth is bolted on; no story or character system |
| Prompt/script-to-video | InVideo AI, Pictory, Fliki, Topview, OpenArt Director, Pippit | Idea → narrated video in minutes; best for true beginners | Generic output; reviewers cite limited polish and control; weak reuse; "slop" risk under YouTube's policy |
| Shot-level AI studios | Higgsfield, Kling, Runway, LTX Studio, Dreamina | Cinematic shots, camera control, character lock, many models | Expert vocabulary; editing often left to other tools; LTX Studio described as slow to results |
| Node canvases | Figma Weave (Weavy, acquired Oct 2025), Flora, Krea Nodes, Freepik/Magnific Spaces | Reusable, branching, multi-model pipelines | Beginners bounce off; little or no finishing/editing; some lack programmatic access |
| Avatar/presenter | Synthesia, HeyGen | Talking-head training and sales video; strong compliance story | Narrow genre |
| Model makers' own apps | Google Flow (Veo), Kling app (the Sora app closed on 26 Apr 2026) | First access to new models | Locked to one model family |

**Notable 2026 moves (vendor-reported):**
- **Agents arrived.** Dreamina proposes visual directions; Pippit turns scripts of up to 100k words into rendered drama; Topview plans a series from a one-line idea with a storyboard-approval step; Higgsfield exposes an MCP server for Claude.
- **Canvases consolidated.** Weavy became Figma Weave; Freepik Spaces moved under Magnific.
- **Micro-drama became a category.** Every roundup recommends the same pipeline: script → locked character design → storyboard → shot generation, with a small recurring cast of 2–4.

**Conclusion.** The parts exist across products, but they are scattered, and each product is built for one skill level. Kinora's thesis: **one project model, three depths of control (Chat → Storyboard → Canvas/Timeline), one assistant across all of them.**

---

## 4. Model landscape (December 2026)

> Leaderboards change monthly. The product must not hard-code "the best model". It needs a **model registry plus router** that can be updated without a deploy (see the technical design).

### Video
| Model | Reported strengths | Notes |
|---|---|---|
| Google **Veo 3.1** | Most-cited all-rounder; cinematic polish, 4K, native synchronized audio | `generate_audio` toggle lowers the per-second price |
| ByteDance **Seedance 2.0 / 2.5** | Tops public arenas in several roundups; strong lip-sync among native-audio models | Version naming inconsistent across sources |
| Kuaishou **Kling 3.0 / O3** | Multi-shot storyboarding (up to 6 cuts per generation); long cinematic work; value pick | Face consistency good; clothing can still drift |
| ~~OpenAI **Sora 2**~~ | Retired | OpenAI discontinued the Sora API on 24 Sep 2026; removed from Kinora's routing |
| Lightricks **LTX-2 / 2.x** | Open weights, joint audio and video, self-hostable | Community license (free under $10M revenue); 32–80GB VRAM |
| Wan, Vidu, Hailuo, Runway, Pika | Budget, speed and specialty options | Hailuo: complex prompts fail often (30–50% reported) |

Access note: Google's Vertex AI documentation for Veo now sits under the Gemini Enterprise Agent Platform. A claim in outside research that Veo left the Gemini API on 22 Oct 2026 could not be confirmed **[UNVERIFIED]**; check the provider terms register (VAL-001) before relying on any single access route.

### Image (keyframes, characters, storyboards)
- **Nano Banana Pro / 2** (Gemini image), **Seedream 5.0 Pro** (multi-reference, up to 10 references per call), **FLUX.2** (strong style and palette adherence).
- In img.ly's consistency benchmark (a vendor benchmark), **every model drifts somewhere**. Identity is best held by multi-reference conditioning plus a stable character sheet, which is how Kinora's Cast Lock works.

### Voice, music, lip-sync
- TTS: ElevenLabs Eleven v3 (most expressive, 70+ languages), Gemini 3.1 Flash TTS, Inworld TTS-1.5 Max. Dubbing that carries emotion across languages (ElevenLabs Dubbing v2).
- Music: ElevenLabs Music v2 and others. **Commercial-use licensing differs by model**: ElevenLabs requires an extra license for ads, film, TV and games. The router must carry license metadata.
- Lip-sync: increasingly native to video models (Veo 3.1, Seedance); standalone lip-sync APIs are the fallback for dubbing.

### Aggregators
**fal.ai** exposes 1,000+ image, video, audio and 3D models behind one API, with per-second video billing and prepaid credits. Using an aggregator first, then going direct for top-volume models, gives breadth on day one and margin later.

### LLM for the assistant ("Director")
Claude (Anthropic) for planning, script writing and tool-driven editing. It has strong tool use, structured outputs, prompt caching and 1M context for long projects. Current lineup: Opus 5.5 (default), Sonnet 5.5, Haiku 5.5 for cheap sub-tasks.

---

## 5. User pain points (evidence)

| Pain | Evidence | Product response |
|---|---|---|
| Character/scene drift | 15–20 regenerations per scene; jacket color changes between scenes; Google AI forum thread (May 2026) calls consistency "extremely unstable" | **Cast & Style Lock**: a Story Bible injected into every prompt, multi-reference conditioning, a consistency check before video |
| Credits burned on failures | Failed generations still cost credits; Pika deductions with no video; 70% of a Runway user's credits on one 15s clip | **Pay-for-success** (auto-refund failures), **preview-before-pay** (cheap keyframes before expensive video), cost on every button |
| Runaway agent spend | Agent spent 9,000 credits without asking | **Budget guardrails**: the agent must request approval above a threshold; per-project caps |
| Silent refusals | Moderation blocks with no explanation | Pre-flight prompt check with plain-language reasons and auto-rewrite suggestions |
| Blank-page paralysis | Beginners don't know shot vocabulary | Agent interview; Explore gallery of proven workflows; "Make it like this" remix |
| Tool-hopping | Generate in one app, edit in CapCut, caption in a third | Generation, editing, captions, voice, music and export in one project |
| Disposable tools | Projects can't be reused | **Workflows as recipes**: any project can become a template with typed input slots |

---

## 6. Regulatory and platform landscape

- **EU AI Act Article 50** (applies from 2 Aug 2026). *Providers* of generative systems must mark outputs in a machine-readable, detectable way. Per one law-firm summary, the Digital Omnibus may have extended this to 2 Dec 2026 for systems already on the market; verify. *Deployers* must disclose AI-generated or manipulated video, with stricter rules for deepfakes of real people. C2PA Content Credentials map onto these requirements.
- **YouTube**: labels videos as AI-generated using C2PA metadata and SynthID. Its July 2026 clarification of the "inauthentic content" monetization policy targets "generic templates giving the impression of mass production" without the creator's original input. Violations can demonetize a whole channel. **Implication:** Kinora's remix/duplicate feature must push users to *personalize* (new script, voice, insight). The product should nudge away from 1:1 clones, and the PRD includes an "originality coach".
- **TikTok**: requires creator disclosure; auto-labels via Content Credentials and invisible watermarks.
- **Kids' content**: "Made for Kids" classification on YouTube; COPPA (US) and the GDPR-K/Age-Appropriate Design Code (UK/EU) if under-13s use the product. The amended COPPA Rule was published on 22 Apr 2025, took effect on 23 Jun 2025, and required compliance by 22 Apr 2026. Kids' *content* made by adults is the target use case. Kids' *accounts* are out of scope for v1.
- **Likeness and IP**: block generating real public figures without consent, block trademarked characters, and add voice-clone consent flows (ElevenLabs-style verification).

---

## 7. Technology evaluation

| Need | Options considered | Choice | Why |
|---|---|---|---|
| Web framework | Next.js, Remix/React Router 7, SvelteKit | **Next.js (App Router) + TypeScript** | Ecosystem, server routes for streaming agent responses, Vercel/edge deploys |
| Node canvas | **@xyflow/react (React Flow 12/13)**, tldraw, litegraph, Rete.js | **React Flow** | Mature, MIT, custom React nodes, built for typed pipelines; used by many AI canvas tools |
| Programmatic video (preview + render) | **Remotion**, Motion Canvas, raw WebCodecs | **Remotion** for composition, preview (`<Player>`) and server render (Lambda/Cloud Run) | One React composition renders identically in preview and final export. **License:** free for ≤3-person companies; editors and automation fall under "Remotion for Automators" ($0.01/render, $100/month minimum). Budget it. |
| Render engine alternative | **HyperFrames** (HeyGen, Apache-2.0: HTML to MP4 through headless Chrome and FFmpeg, distributed rendering on Lambda) | Evaluate in Phase 0 (VAL-009, decision D-14) | Avoids Remotion's company licence; younger project |
| Editor SDKs seen in outside research | Twick (React video-editor SDK), ClipKit (JSON timeline protocol plus MCP server) | Not adopted | Licences and maturity not verified; only third-party listings found for ClipKit |
| In-browser media I/O | **Mediabunny** (MPL-2.0), ffmpeg.wasm | **Mediabunny + WebCodecs** | Fast local decode/encode, thumbnails and proxy files without uploads. Remotion partners with Mediabunny |
| Client state | Zustand, Redux, Jotai; Yjs for collaboration | **Zustand** (+ temporal undo) now, **Yjs** for multiplayer | Small, fast; the document model maps cleanly to a CRDT later |
| Drag and drop | dnd-kit, native HTML5 DnD | Native DnD for canvas/timeline drops (React Flow pattern); dnd-kit for lists | Fewer dependencies where native is enough |
| Agent | Claude Messages API with client-executed tools; Managed Agents for long background jobs | **Messages API, manual streaming loop, tools executed in the browser against the project document** | Tools edit live in-browser state; human approval is required before credit spend, which the manual loop is designed for |
| Generation gateway | fal.ai, Replicate, direct vendor APIs | **fal.ai first** + direct adapters for top-volume models | Breadth day one; margin later |
| Provenance | C2PA SDK (c2pa-rs / c2pa-node), SynthID passthrough | **C2PA manifest on every export** | Article 50 and platform labeling |

---

## 8. Implications → design principles

1. **One project, three depths.** Chat → Storyboard → Canvas/Timeline are views of the *same* project document. Nobody is ever "stuck" in beginner or pro mode.
2. **The agent can do anything the UI can.** Every UI action is a typed command; the agent calls the same commands.
3. **Consistency is a system, not a prompt.** Story Bible + Cast Lock + reference conditioning + a consistency check.
4. **Never surprise anyone with a bill.** Estimate before, approve above threshold, refund on failure, cheap previews first.
5. **Workflows are recipes.** Every project can be remixed with new inputs, and the originality coach pushes for real personalization.
6. **Model-agnostic by design.** A router with live registry data; the user picks "Draft / Balanced / Cinematic", not a model name.
7. **Responsible by default.** C2PA on export, disclosure helpers, kids-safe mode, likeness and IP guards.

---

## Sources

- [Best AI Video Generators 2026 (AIML API)](https://aimlapi.com/blog/best-ai-video-generators) · [Atlas Cloud model comparison](https://www.atlascloud.ai/blog/tips/best-ai-video-generation-models-2026) · [OpenCreator model comparison](https://opencreator.io/blog/ai-video-models-comparison-2026) · [Seedance.tv rankings](https://www.seedance.tv/blog/best-ai-video-generation-models-2026)
- [Zapier: best AI video generators](https://zapier.com/blog/best-ai-video-generator/) · [Cybernews roundup](https://cybernews.com/ai-tools/best-ai-video-generators/) · [Higgsfield vs InVideo](https://imperialaitools.com/comparison/higgsfield-ai-vs-invideo-ai/)
- [Higgsfield: AI tools for micro-dramas](https://higgsfield.ai/blog/best-ai-tools-micro-dramas-2026) · [AI short drama workflow](https://mcplato.com/en/blog/ai-short-drama-generation-tools-2026-production-workflow/) · [Meshy: why characters drift](https://www.meshy.ai/blog/ai-short-drama) · [Pixmax short drama generators](https://www.pixmax.ai/blog/best-ai-short-drama-generators.html) · [Fliki: Higgsfield alternatives](https://fliki.ai/blog/best-higgsfield-alternatives)
- [DEV: The AI video squeeze (credit traps)](https://dev.to/theaidownside/the-ai-video-squeeze-credit-traps-silent-refusals-and-disposable-tools-3oh3) · [DEV: The character consistency problem](https://dev.to/weizhang_dev/the-character-consistency-problem-why-every-ai-video-tool-still-fails-at-the-one-thing-that-3386) · [Google AI forum: Veo/Flow lost credits](https://discuss.ai.google.dev/t/veo-flow-generation-issues-lost-credits-consistency-problems-and-excessive-failed-generations/147374) · [Cinely: why credits run out](https://www.cinelyai.com/blog/ai-video-generator-credits-explained)
- [DesignCrowd: node-based AI canvas tools](https://blog.designcrowd.com/article/2363/best-node-based-ai-canvas-tools) · [Wireflow: Weavy alternatives](https://www.wireflow.ai/blog/top-8-ai-weavy-alternatives) · [Flora: node-based AI tools](https://flora.ai/articles/node-based-ai-tools)
- [fal: best text-to-video APIs 2026](https://fal.ai/learn/tools/best-text-to-video-apis-2026) · [fal pricing docs](https://fal.ai/docs/documentation/model-apis/pricing.md) · [fal: best TTS APIs](https://fal.ai/learn/tools/best-text-to-speech-apis) · [ElevenLabs](https://elevenlabs.io/)
- [img.ly consistency benchmark](https://img.ly/ai-benchmarks/findings/consistency/) · [Tech Insider consistent character test](https://tech-insider.org/consistent-ai-character-generator-test-2026/) · [Decrypt: Google vs ByteDance image models](https://decrypt.co/359700/image-ai-leap-google-bytedances-latest-models?rand=52368)
- [LTX-2 paper](https://arxiv.org/html/2601.03233v1) · [LTX-2 on Hugging Face](https://huggingface.co/lightricks/ltx-2) · [MindStudio: LTX-2.5](https://www.mindstudio.ai/blog/ltx-2-5-open-weight-video-model)
- [Remotion](https://remotion.dev/) · [Remotion license FAQ](https://www.remotion.dev/docs/license/faq) · [Mediabunny](https://mediabunny.dev/) · [Remotion × Mediabunny](https://www.remotion.dev/blog/mediabunny) · [OpenReel Video](https://github.com/Augani/openreel-video) · [React Flow what's new](https://reactflow.dev/whats-new)
- [Orrick: EU AI Act Article 50](https://www.orrick.com/en/Insights/2026/08/EU-AI-Act-Transparency-Obligations-for-AI-Generated-Content-Article-50) · [DLA Piper: EU transparency guidelines](https://www.dlapiper.com/insights/publications/2026/08/the-eus-new-guidelines-on-ai-transparency) · [ABA: To label or not to label](https://www.americanbar.org/groups/intellectual_property_law/resources/newsletters/to-label-or-not-to-label/) · [TNW: YouTube auto-labels AI video](https://thenextweb.com/news/youtube-will-now-automatically-label-ai-generated-videos-whether-creators-disclose-them-or-not)
- [TechCrunch: YouTube clarifies AI slop policy](https://techcrunch.com/2026/07/20/youtube-clarifies-policies-around-ai-slop-and-upsetting-videos/) · [Tubefilter: inauthentic content update](https://www.tubefilter.com/2026-07-13/youtube-inauthentic-content-monetization-policy-update/) · [YouTube monetization policies](https://support.google.com/youtube/answer/1311392?hl=en)
- [Grand View Research](https://grandviewresearch.com/industry-analysis/ai-video-generator-market-report) · [Fortune Business Insights](https://fortunebusinessinsights.com/ai-video-generator-market-110060) · [Future Market Insights](https://www.futuremarketinsights.com/reports/ai-video-generator-market)
- [OpenAI: what to know about the Sora discontinuation](https://help.openai.com/en/articles/20001152-what-to-know-about-the-sora-discontinuation) · [HyperFrames](https://github.com/heygen-com/hyperframes) · [COPPA Rule, Federal Register](https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule) · [Twick docs](https://ncounterspecialist.github.io/twick) · [ClipKit listing](https://glama.ai/mcp/servers/gcoquk4xxa) · [Vertex AI Veo docs](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/models/veo/3-0-generate)
