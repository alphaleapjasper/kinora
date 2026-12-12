<div align="center">

<img src="docs/images/logo.svg" width="88" alt="Kinora logo" />

# Kinora

### Direct anything. No experience needed.

**The open-source AI film studio with a Director you can talk to.**<br/>
Turn one sentence into a finished short, reel, micro-drama, kids' lesson or ad, then edit it by just asking.

[![CI](https://github.com/alphaleapjasper/kinora/actions/workflows/ci.yml/badge.svg)](https://github.com/alphaleapjasper/kinora/actions/workflows/ci.yml)
[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-8b7cff.svg)](LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)](tsconfig.json)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-ec6bc9.svg)](CONTRIBUTING.md)

[**Quick start**](#-quick-start) · [**Features**](#-what-you-can-do) · [**How it works**](#-how-it-works) · [**Roadmap**](#-roadmap) · [**Contributing**](#-contributing)

<br/>

<img src="docs/images/demo.gif" width="100%" alt="Typing one sentence into Kinora: the Director writes a five-scene storyboard, quotes 20 credits for keyframe previews, and generates them after approval" />

<sub>One sentence in, a storyboard out. The Director quotes the cost and waits for your approval before spending a single credit.</sub>

</div>

<br/>

## ✨ Why Kinora

AI video models are astonishing, but turning them into a *finished video* still takes a director, an editor, a prompt engineer and an accountant. Kinora puts all four behind one conversation.

| | |
|---|---|
| 🎬 **A Director on every screen** | Describe what you want in plain words. The Director writes the story, picks shots, casts characters, edits the timeline and wires up the workflow, using the same tools the UI uses. Every change shows up as a chip you can undo. |
| 💸 **Honest about money** | You see an itemised quote before anything is charged. Failed jobs are never billed, charges never exceed the price you approved, and every project has a budget cap. The Director has no tool to buy credits or raise limits. |
| 🧑‍🤝‍🧑 **Characters that stay themselves** | A Story Bible locks each character's look and the film's style into every shot, so your cast doesn't change faces between scenes. |
| 🔁 **Every video is a recipe** | Each project is a workflow you can remix: swap in a new idea, product or cast and keep the structure that works. Start from 24 proven templates. |
| 🧭 **Three views, one project** | Story cards for writers, a node canvas for builders, a multi-track timeline for editors. Edit anywhere; everything stays in sync. |
| 🛡️ **Safe by design** | Kids-safe mode only a person can turn off, an always-on "AI-generated" label, Content Credentials on export, and adults-only accounts. |

<br/>

## 🎥 What you can do

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/home.jpg" alt="Kinora Home: a large idea box with format chips and example ideas" />
      <p><b>Start from one sentence.</b> Pick a format (or let Kinora choose) and press Enter. The Director takes it from there.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/story.jpg" alt="Story view with scene cards, keyframes, the Story Bible and the Director conversation" />
      <p><b>Shape the story.</b> Edit any line, reorder scenes, lock characters and the look, or just ask: <i>"make the hook punchier"</i>.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/director-approval.jpg" alt="The Director's approval card listing keyframes at 20 credits with Approve and Not now buttons" />
      <p><b>Approve every spend.</b> The Director proposes; you decide. Cheap keyframe previews come before expensive video.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/edit.jpg" alt="Edit view with a vertical video preview and a multi-track timeline" />
      <p><b>Edit like a pro, without being one.</b> Preview instantly, then trim, split, reorder, add titles, set transitions and music.</p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/images/canvas.jpg" alt="Workflow canvas with typed nodes from idea to export" />
      <p><b>See the recipe.</b> Drag components onto a node canvas. Typed ports only connect when they make sense; run the whole flow or one branch.</p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/images/template.jpg" alt="Explore gallery with a product-ad template open, showing editable fields and its workflow" />
      <p><b>Remix what works.</b> Browse 24 workflows by genre, fill in your product or idea, or let the Director adapt one to yours.</p>
    </td>
  </tr>
</table>

<details>
<summary><b>More: the website, Export and the Explore gallery</b></summary>
<br/>
<img src="docs/images/landing.jpg" alt="Kinora's landing page: the headline Direct anything, No experience needed, beside a 3D helix of film frames orbiting a glowing orb" />
<br/>
<img src="docs/images/export.jpg" alt="Export view with format, resolution, captions and Content Credentials" />
<img src="docs/images/explore.jpg" alt="Explore gallery of workflow templates by genre" />
</details>

<br/>

## 🚀 Quick start

```bash
git clone https://github.com/alphaleapjasper/kinora.git
cd kinora
npm install
npm run dev            # → http://localhost:3000 (website) and http://localhost:3000/app (studio)
```

**That's it.** No API keys, no database. Out of the box Kinora runs in guest mode with a rule-based **demo Director** and a **demo provider** that draws procedural keyframes, both clearly labelled *Demo*, so you can try every flow for free.

Then try typing: **"A 20-second ad for my bakery's pistachio croissant"**.

<details open>
<summary><b>Use your own model accounts (no Kinora credits needed)</b></summary>
<br/>

Open **Models** in the sidebar and connect the provider accounts you already pay for. Kinora then bills them directly, with no markup:

- **One click:** *Connect with OpenRouter* covers the Director (any chat model) and video (Veo, Wan, Seedance, …).
- **Paste a key:** fal, Replicate, Anthropic, OpenAI, Google Gemini API, Runway, Luma, BytePlus ModelArk, ElevenLabs, xAI, DeepSeek, Mistral, Groq, or any OpenAI-compatible server (Together, Fireworks, Ollama…).

For each of Director, keyframes, video, voice and music, pick *Kinora credits* or one of your accounts, and the model. Keys are tested before they're saved; signed in, they're encrypted on the server (set `KINORA_SECRETS_KEY` in production). As a guest they stay in your browser. Which providers, and why: [docs/PROVIDERS.md](docs/PROVIDERS.md).

</details>

<details>
<summary><b>Use the real Director (Claude) and real generation</b></summary>
<br/>

Add keys to `.env.local` (git-ignored; see [`.env.example`](.env.example)):

| Variable | What it turns on |
|---|---|
| `ANTHROPIC_API_KEY` | The live Director, streaming from Claude (`claude-opus-5-5` by default) with typed tools and approval cards. Or run `ant auth login` and set `KINORA_DIRECTOR=live`. |
| `KINORA_DIRECTOR_MODEL` | Override the Director's model |
| `FAL_KEY` | Real image and video generation through fal.ai |
| `FAL_IMAGE_MODEL`, `FAL_VIDEO_MODEL` | Which fal models to use (catalogs change often; check fal's model pages) |

</details>

<details>
<summary><b>Turn on accounts, cloud saving and the credit ledger</b></summary>
<br/>

With a Postgres database, Kinora adds email sign-in, projects saved to your account (with version history and a 30-day Trash), and a server-side credit ledger.

```bash
cp .env.example .env.local     # set DATABASE_URL and BETTER_AUTH_SECRET
npm run db:migrate             # create the tables
npm run dev
```

In development without an email provider, the sign-in page shows the magic link directly. Guest projects move into your account the first time you sign in.

| Variable | What it turns on |
|---|---|
| `DATABASE_URL` | Accounts, server storage, history, Trash and the credit ledger |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | Session signing (the secret is required in production) |
| `RESEND_API_KEY`, `EMAIL_FROM` | Real magic-link emails |
| `GOOGLE_CLIENT_ID`/`SECRET`, `APPLE_CLIENT_ID`/`SECRET` | Optional social sign-in |
| `KINORA_WELCOME_CREDITS` | Credits each new workspace starts with (default 300) |
| `CRON_SECRET` | Protects the hourly maintenance job: releases stale holds, reconciles the ledger, empties the Trash |
| `NEXT_PUBLIC_SITE_URL` | Your public URL, used for canonical links, the sitemap and social cards (e.g. `https://kinora.app`) |

</details>

**Shortcuts:** <kbd>⌘K</kbd> or <kbd>/</kbd> talk to the Director · <kbd>⌘Z</kbd> / <kbd>⇧⌘Z</kbd> undo and redo · <kbd>Space</kbd> play · <kbd>S</kbd> split.

<br/>

## 🧠 How it works

```mermaid
flowchart LR
    U([You]) -- "plain words" --> D[Director<br/>Claude + typed tools]
    U -- "clicks" --> UI[Story · Canvas · Edit · Export]
    D -- "same commands" --> C[Command layer]
    UI --> C
    C --> P[(One project document)]
    P --> G[Generation<br/>router · fallback]
    G -- "quote" --> A{Your approval}
    A -- "approved" --> L[(Credit ledger<br/>hold · charge · return)]
    G --> M[Image · video · voice · music models]
    P --> R[Preview = export<br/>one composition]
```

- **One document, three views.** Story, Canvas and Edit are projections of a single project document. Every change, by you or the Director, goes through the same typed commands, so undo covers everything.
- **The Director acts, it doesn't just chat.** It calls typed, schema-validated tools in your browser. Spending tools always stop at an approval card; there is deliberately *no* tool for buying credits, raising caps, deleting projects or turning safety off.
- **Model routing per shot.** Each shot is routed to the best model for its needs (dialogue, motion, stylised, realism) and tier, with an automatic retry on a backup model. Failures are never charged. Retired models (like Sora) drop out of routing without breaking old projects.
- **Money you can trust.** The server prices every job from its own copy of the project, issues a single-use approval token, holds the credits, charges each success once (idempotently) and returns the rest. A scheduled check reconciles balances against the ledger.
- **Preview equals export.** One React (Remotion) composition renders the browser preview and, in production, the final file.

<details>
<summary><b>Tech stack</b></summary>
<br/>

| Layer | Choice |
|---|---|
| App | Next.js 16 (App Router, Cache Components), React 19, TypeScript strict, Tailwind CSS 4 |
| State and undo | Zustand + zundo; generated media survives undo |
| Director | Anthropic SDK, manual streaming tool loop, Zod-validated tools, prompt caching |
| Canvas | React Flow 13 with typed ports |
| Preview and render | Remotion 4 |
| Database | Postgres with Drizzle ORM and SQL migrations |
| Website | Server-rendered and static, Three.js (React Three Fiber) hero, Motion, Lenis; sitemap, JSON-LD, generated social cards |
| Accounts | Better Auth (magic link, Google, Apple) |
| Tests | Vitest; database tests on in-process Postgres (PGlite), so no server needed |

</details>

<details>
<summary><b>Project structure</b></summary>
<br/>

```
src/
├── app/(marketing)/     Website: landing page and template pages (static, SEO)
├── app/(app)/           Studio: Home (/app), Explore, Studio, Sign in
├── app/api/             API routes
├── components/          Shell, Director dock, Story · Canvas · Edit · Export, composition, marketing
├── lib/                 Project model, commands, Director tools, routing, pricing, sync
└── server/              Database schema, auth, projects, credit ledger
docs/                    Research, PRD, Technical Design, requirements matrix
tests/                   Unit and integration tests
drizzle/                 SQL migrations
```

</details>

<br/>

## 📋 Every requirement, tracked

Kinora is specified in public, in detail, and the code is checked against the spec.

- The [**PRD**](docs/PRD.md) and [**Technical Design**](docs/TECHNICAL_DESIGN.md) list **744 numbered requirements**, from "the Director can't turn kids-safe off" to "a charge never exceeds the approved quote".
- [`status.csv`](docs/requirements/status.csv) records each one as *Built*, *Partial*, *Simulated*, *Untested* or *Not built*, with evidence pointing at the exact file.
- `npm run req:check` verifies every ID and every piece of evidence, and generates the [**traceability matrix**](docs/requirements/RTM.md). CI fails if the spec and the code drift apart.

Want to know exactly what's built and what isn't? [**Read the matrix.**](docs/requirements/RTM.md) Looking for something to work on? Every gap there is a ready-made issue.

<br/>

## 🗺️ Roadmap

**Now: a working studio you can run today**
- [x] Director on every screen (live Claude or offline demo) with per-step undo
- [x] Story, Story Bible, node Canvas, multi-track Edit, Export
- [x] 24 remixable workflow templates in 17 genres
- [x] Per-shot model routing with fallback and automatic refunds
- [x] Accounts, cloud saving, version history and 30-day Trash
- [x] Server credit ledger with approval tokens and budget caps
- [x] Kids-safe mode, AI label, adults-only accounts
- [x] Website with a 3D hero, 24 static template pages and full technical SEO

**Next: the MVP launch**
- [ ] Server-side generation on a durable job queue
- [ ] Real rendering with Content Credentials (C2PA) signing
- [ ] Content moderation at four layers
- [ ] Billing (plans and top-ups), Library, Simple/Pro mode
- [ ] Character turnaround sheets and reference images
- [ ] SRT/VTT captions with word timing, voice library

**Later**
- [ ] Series with shared bibles, lip-sync, batch remix from CSV
- [ ] Teams, review links and comments
- [ ] Public API and an MCP server so other agents can drive Kinora

The full plan, with phases and exit criteria, is in the [PRD](docs/PRD.md#16-validation-and-release-plan) and [Technical Design](docs/TECHNICAL_DESIGN.md#23-milestones).

<br/>

## 🤝 Contributing

Contributions of every size are welcome: code, templates, docs, design, research.

1. Read [**CONTRIBUTING.md**](CONTRIBUTING.md) for setup and the house rules (they protect users' money and safety).
2. Pick a gap from the [requirements matrix](docs/requirements/RTM.md), or open an issue to discuss an idea.
3. Run the checks: `npm run typecheck && npm run lint && npm test && npm run req:check`
4. Open a pull request. The first time, a bot will ask you to sign the [CLA](CLA.md).

Found a security issue? Please report it privately through GitHub's **Security → Report a vulnerability**.

<br/>

## 📚 Documentation

| Doc | What's inside |
|---|---|
| [Research](docs/RESEARCH.md) | Market, competitors, models, user pain points, regulation, technology choices |
| [Product requirements](docs/PRD.md) | Vision, personas, flows, 518 numbered requirements, pricing, metrics, risks, decisions |
| [Technical design](docs/TECHNICAL_DESIGN.md) | Architecture, schema, Director, model gateway, ledger, security, testing, milestones |
| [Model providers](docs/PROVIDERS.md) | Every video, image, voice and chat provider, prices, and how bring-your-own-key works |
| [Requirements matrix](docs/requirements/RTM.md) | Build status of every requirement, with code evidence |
| [Source review](docs/SOURCE_REVIEW.md) | What the docs took from outside research, and what was corrected |

<br/>

## ⚖️ License

Kinora is open source under the [**GNU Affero General Public License v3.0**](LICENSE). You can use, study, modify and share it. If you run a modified version as a network service, you must offer your changes to its users under the same license.

**Third-party note:** the video preview uses [Remotion](https://www.remotion.dev/), which has its own license: free for individuals and companies of up to 3 people, while larger companies need a [Remotion company license](https://www.remotion.dev/license). An Apache-2.0 alternative is being evaluated (decision D-14 in the [PRD](docs/PRD.md)).

<br/>

<div align="center">

**If Kinora helps you make something, give it a ⭐. It helps others find it.**

<sub>Built with Next.js, React, Remotion, React Flow, Drizzle, Better Auth and Claude.</sub>

</div>
