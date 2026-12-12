# Kinora: Model Providers and Bring Your Own Key

*Research date: 11 December 2026. Companion to [RESEARCH.md](./RESEARCH.md) §4 and [TECHNICAL_DESIGN.md](./TECHNICAL_DESIGN.md) §8.6.*

People can run every model Kinora uses (the Director, keyframes, video, voice and music) on their **own provider accounts**, paying the provider directly with credits they already have instead of buying Kinora credits. This document covers which providers exist, which ones Kinora connects to today, and why.

Prices below come mostly from third-party trackers and resellers; first-party price pages were often unreachable to automated reading. They are **indicative only**. Prices depend heavily on resolution, audio on or off, and first-party versus reseller route, often more than on the model name. Check the provider's own page before budgeting.

---

## 1. Summary

1. **Three kinds of provider matter.** *Aggregators* (OpenRouter, fal, Replicate, WaveSpeed, Runware, Atlas Cloud) sell many vendors' models behind one key. *Model makers* (Google, Runway, Luma, ByteDance/BytePlus, Kuaishou/Kling, MiniMax, Alibaba, xAI, Lightricks) sell their own models. *Chat providers* (Anthropic, OpenAI, Google, xAI, DeepSeek, Mistral, Groq, and any OpenAI-compatible server) run the Director.
2. **Aggregators give the most reach per integration.** One OpenRouter, fal or Replicate connection reaches Kling, Seedance, Wan, Hailuo, Veo and more. Most people should start there.
3. **Two single accounts cover most of Kinora.** OpenRouter covers the Director (any chat model) and video from several vendors. The Gemini API covers the Director, keyframes and video, but only with Google's own models. OpenRouter is the only provider with a real "sign in with your account" flow (OAuth PKCE), so Kinora offers "Connect with OpenRouter" as its one-click path. Video generation launched on OpenRouter on 15 April 2026 (`POST /api/v1/videos`).
4. **Vendors exit, so routing must not be hard-coded.** OpenAI closed the Sora API on 24 Sep 2026. Google shut down the Veo 3.1 Preview models in the Gemini API on 22 Oct 2026, replaced by **Gemini Omni Flash** (`gemini-omni-1.2-flash`) on a new *Interactions* API. Model ids in Kinora are therefore suggestions: people can type any id their account supports, and a successful connection test loads the provider's live model list.
5. **Regional limits are real.** Seedance 2.0 via BytePlus ModelArk is offered to businesses in 100+ countries but **not the US**, and needs real-name verification. Kling's developer API is sold as prepaid resource packs (e.g. 5,000 units for $700, valid 180 days, per third-party listings).

---

## 2. What Kinora connects to today

| Provider | Director | Keyframes | Video | Voice | Music | How you connect | Balance shown |
|---|---|---|---|---|---|---|---|
| **OpenRouter** | ✓ (any chat model) | | ✓ (Veo, Wan, Seedance, …) | | | Sign in (OAuth PKCE) or API key | ✓ USD credits |
| **fal** | | ✓ FLUX, Seedream | ✓ Kling, Seedance, Hailuo, Wan | | | API key | |
| **Replicate** | | ✓ | ✓ | | | API token | |
| **Anthropic** | ✓ Claude | | | | | API key | |
| **OpenAI** | ✓ GPT | ✓ GPT Image | | ✓ TTS | | API key | |
| **Google Gemini API** | ✓ Gemini | ✓ Nano Banana | ✓ Gemini Omni | | | API key | |
| **Runway** | | ✓ Gen-4 Image | ✓ Gen-4 Turbo, Gen-4.5 | | | API secret | ✓ API credits |
| **Luma AI** | | ✓ Photon | ✓ Ray 2 | | | API key | |
| **BytePlus ModelArk** | | ✓ Seedream | ✓ Seedance | | | API key | |
| **ElevenLabs** | | | | ✓ | ✓ | API key | ✓ characters |
| **xAI, DeepSeek, Mistral, Groq** | ✓ | | | | | API key | |
| **Any OpenAI-compatible server** (Together, Fireworks, Azure OpenAI, vLLM, LM Studio, Ollama) | ✓ | | | | | Address + optional key | |

Every capability has at least two connectable providers, except music (ElevenLabs only; Google Lyria and MiniMax Music are next).

### Researched, not connected yet

| Provider | Why it matters | Why not yet |
|---|---|---|
| Kling AI (direct) | Kling 3.0/4.0 first-party, lowest Kling price at volume | JWT auth from access key + secret key; prepaid packs. Kling is reachable via fal and Replicate today |
| MiniMax | Hailuo video, Speech, Music in one account | Not yet built; Hailuo 2.3 is on OpenRouter (~$0.08/s) |
| Alibaba Model Studio | Wan direct; Wan 3.0 leads the Artificial Analysis T2V table on some snapshots | Wan is reachable via OpenRouter (from $0.04/s), fal, Replicate |
| xAI Grok Imagine | Very cheap video (Lite tier reported at $0.01–0.02/s) | API shape not yet verified |
| Lightricks LTX | Open weights (LTX-2, Jan 2026); self-hostable | API not yet verified; self-host path is the real value |
| WaveSpeedAI, Runware, Atlas Cloud | Low-cost aggregators | Overlap with fal/Replicate; add on demand |
| Google Vertex AI, Amazon Bedrock | Enterprise accounts | Need cloud IAM credentials, not API keys; Phase 3 |

---

## 3. Video model landscape (December 2026)

| Model | Vendor | Indicative API price | Where to get it | Notes |
|---|---|---|---|---|
| Gemini Omni 1.2 Flash | Google | not confirmed | Gemini API (Interactions), OpenRouter | Replaced Veo 3.1 Preview in the Gemini API on 22 Oct 2026; 3–15 s, 360p–4K, multi-turn editing |
| Veo 3.1 / Fast / Lite | Google | $0.40 / $0.10–0.12 / $0.05–0.08 per s | OpenRouter, resellers | Retired from the Gemini API preview; still listed by aggregators |
| Seedance 2.0 / 2.5 | ByteDance | $0.02–0.09/s first-party; much higher via some resellers | BytePlus ModelArk, OpenRouter, fal | Not offered in the US via BytePlus; 4–15 s, up to 720p |
| Kling 3.0 / 4.0 | Kuaishou | ~$0.06–0.14/s (3.0); ~$0.24/s 1080p+audio (4.0) | Kling Open Platform, fal, Replicate | Prepaid resource packs first-party |
| Wan 2.6 / 3.0 | Alibaba | from $0.04/s | OpenRouter, fal, Replicate, Model Studio | Strong value; Wan 3.0 generates 30 s in one pass (reported) |
| Runway Gen-4 Turbo / Gen-4.5 | Runway | ~$0.05/s / ~$0.12/s (12 credits/s at $0.01) | Runway API | API credits separate from app credits |
| Luma Ray 2 / Ray 3.x | Luma | ~$0.08/s and up | Luma API | Ray 3 adds 16-bit HDR; image-to-video needs a public URL |
| Hailuo 2.3 / H3 | MiniMax | ~$0.08/s (2.3 on OpenRouter) | MiniMax, OpenRouter, fal | |
| Grok Imagine Video 1.5 | xAI | $0.02–0.25/s by tier and resolution | xAI API | |
| LTX-2 / 2.3 | Lightricks | self-host or API | Lightricks, fal | Open weights |
| Sora 2 | OpenAI | — | — | API discontinued 24 Sep 2026 |

**Leaderboards disagree month to month.** On 9 Dec 2026 Agnes Video 3.0 Preview claimed #1 on Artificial Analysis T2V (with audio); the same leaderboard's table showed Wan 3.0 on top; a September snapshot had Gemini Omni Flash first. This is why Kinora routes per shot and lets people pick.

---

## 4. Chat models for the Director

The Director is a tool-using agent (create storyboard, edit scenes, generate, export). It needs **reliable tool calling** more than raw chat quality.

- **Anthropic (native).** Kinora's default. Uses the Messages API with prompt caching and server-side fallback on the platform model; a person's own model gets portable settings only.
- **Everything else (OpenAI-compatible).** OpenAI, Google (the Gemini API's OpenAI-compatible endpoint), OpenRouter, xAI, DeepSeek, Mistral, Groq and custom servers. Kinora translates its Anthropic-format conversation to `/chat/completions` with `tools`, streams the reply, and translates tool calls back. Thinking blocks are dropped. People can switch providers mid-conversation.
- **Weak models break the Director.** Small local models often emit malformed tool JSON. Kinora reports that clearly ("pick a stronger model") rather than executing partial input.

---

## 5. Design decisions

| Decision | Choice | Why |
|---|---|---|
| Who pays | Per capability: Kinora credits or one connection + model | People mix: Claude from Kinora, video on their own fal credits |
| Key storage (signed in) | AES-256-GCM, key from `KINORA_SECRETS_KEY`, AAD = workspace + connection id; only the last 4 characters are ever shown | A leaked row can't be decrypted or moved between workspaces |
| Key storage (guest) | The browser's storage; sent with each request; the server uses it once and never stores or logs it | Guests have no server account; "Save to account" moves a key into encrypted storage after sign-in |
| Verify before waiving credits | The quote endpoint waives credits only for kinds routed to a saved connection in the workspace that supports that kind | The browser's claim is never trusted |
| Approval | Spending on a person's own account always shows the approval card; the auto-approve threshold covers Kinora credits only | An agent spending someone's own card without asking is the trust failure the research warned about |
| Failures | A failure on a person's own account is reported, never retried on a Kinora-paid model | No surprise credit spend |
| Model ids | Free text with suggestions from the catalog and the provider's live list | Catalogs change monthly (§1.4) |
| Outputs | Copied into Kinora's media store (`/api/media/…`) | Provider URLs expire; some outputs are bytes or need the key to download |
| Custom servers | https only; hosts resolving to private, loopback or metadata addresses are refused unless `KINORA_ALLOW_LOCAL_PROVIDERS=1` | Prevents using Kinora's server to reach internal services (SSRF) |
| Key test | Cheapest non-generating call per provider (account, models or balance endpoint) | Catches typos before saving and never spends money |

### Known gaps

- **No adapter has been run against a live provider yet.** Request shapes follow each provider's public docs as of December 2026. Gemini Omni (Interactions API) and BytePlus Seedance's parameter syntax are the least certain. Run the weekly contract tests (TR-GW-011) with a small budget before launch.
- Media is stored on local disk; production needs object storage (TR-BYO-007).
- Rate limiting is in-memory per process; production needs Redis.
- The base URL check resolves DNS once; a DNS-rebinding attacker could still change the answer before the request. Production should pin the resolved address or route through an egress proxy.
- Voice uses one default voice per provider; per-character voices are next.
- Provider prices aren't shown in the approval card yet (the provider bills at its own rates). Catalog USD estimates per model would close this.

---

## 6. Sources

- OpenRouter, [video generation docs](https://openrouter.ai/docs/guides/overview/multimodal/video-generation), [announcement](https://openrouter.ai/blog/announcements/video-generation/), [OAuth PKCE](https://openrouter.ai/docs/guides/overview/auth/oauth), [video models](https://openrouter.ai/collections/video-models), [pricing per second](https://openrouter.ai/blog/insights/ai-video-generation-api-pricing/)
- Google, [Gemini API video (Gemini Omni)](https://ai.google.dev/gemini-api/docs/video), [Veo 3.1 Lite](https://blog.google/innovation-and-ai/technology/ai/veo-3-1-lite/), [Engadget on Gemini Omni](https://engadget.com/2176590/googles-gemini-omni-can-generate-anything-from-any-input-starting-with-video)
- BytePlus, [Seedance 2.0 on ModelArk](https://www.byteplus.com/en/blog/dreamina-seedance2-0), [ModelArk docs](https://docs.byteplus.com/en/docs/ModelArk/1159178); The Decoder, [Seedance 2.0 in 100 countries, not the US](https://the-decoder.com/bytedance-rolls-out-seedance-2-0-to-100-countries-but-keeps-the-us-off-the-list/)
- Runway, [API pricing](https://docs.dev.runwayml.com/guides/pricing/); Magic Hour, [Gen-4.5 pricing](https://magichour.ai/blog/runway-gen-45-pricing)
- Kling, [CostBench plans](https://www.costbench.com/software/ai-media-apis/kling-api/), [WaveSpeed on Kling API pricing](https://wavespeed.ai/blog/ai-api-pricing/kling-ai-api-pricing/)
- xAI, [grok-imagine-video](https://docs.x.ai/docs/models/grok-imagine-video); OpenRouter, [Hailuo 2.3 vs Grok Imagine](https://openrouter.ai/compare/minimax/hailuo-2.3/x-ai/grok-imagine-video)
- Comparisons (third-party, indicative): [invideo per-second rates](https://invideo.io/blog/ai-video-model-pricing), [Atlas Cloud](https://www.atlascloud.ai/blog/tips/cheapest-ai-video-generation-api-2026), [json2video](https://json2video.com/video-models/), [WaveSpeed: fal vs Replicate](https://wavespeed.ai/blog/competitor-comparison/fal-ai-vs-replicate-video-api-production/), [apidog: inference platforms](https://apidog.com/blog/best-ai-inference-platform-guide-2026)
- Leaderboards: [Artificial Analysis T2V](https://artificialanalysis.ai/video/leaderboard/text-to-video), [Agnes Video 3.0 claim](https://x.com/agnesai_sapiens/status/2130643699470327947), [benchmarklist snapshot](https://benchmarklist.com/arenas/artificial_analysis_text_to_video/)
