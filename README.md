# Kinora: the AI film studio anyone can direct

Kinora turns one sentence into a finished short, reel, drama episode, kids' lesson or ad. A **Director** assistant sits on every screen. It plans the scenes, keeps characters and look consistent, previews cheaply before spending, and does anything the UI can do.

| Doc | What's in it |
|---|---|
| [docs/RESEARCH.md](docs/RESEARCH.md) | Market, competitors, models, user pain points, regulation, technology choices, sources |
| [docs/PRD.md](docs/PRD.md) | Vision, personas, wedge, flows, and 518 numbered requirements: functional (FR), quality targets (NFR), acceptance scenarios (AC), Director tests (AT) and Phase 0 validation (VAL); pricing, metrics, risks, decisions |
| [docs/TECHNICAL_DESIGN.md](docs/TECHNICAL_DESIGN.md) | Prototype and production architecture, document schema, command bus, Director, workflow engine, model gateway, rendering, schema and ledger, APIs, security, safety, testing, milestones; 226 numbered technical requirements (TR) and deliverables (DL) |
| [docs/requirements/RTM.md](docs/requirements/RTM.md) | Build status of every requirement, generated from [status.csv](docs/requirements/status.csv) |
| [docs/SOURCE_REVIEW.md](docs/SOURCE_REVIEW.md) | What v2 of the docs took from outside research, what it rejected, and the corrections made |

## Check what is built

Every requirement in the PRD and TD has a stable ID and a row in `docs/requirements/status.csv` with its status (Built, Partial, Simulated, Untested, Not built, Doc) and code evidence (`path#text`).

```bash
npm run req:check              # validate IDs, traces and evidence; regenerate the RTM
npm run req:check -- --check   # CI mode: validate only, fail if the RTM is stale
```

The check fails on broken data (duplicate or unknown IDs, missing rows, evidence that is not in the code), not on unbuilt features. When you build or change a feature, update its row in `status.csv` in the same change.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

It works offline with no keys. The **demo Director** is rule-based and the **demo provider** draws procedural keyframes. Both are labelled "Demo" in the UI.

### Turn on accounts (optional)

With a Postgres database, Kinora adds accounts (email magic link), server storage with version history and a 30-day Trash, and a server-side credit ledger. Without one it stays in guest mode.

```bash
cp .env.example .env.local     # set DATABASE_URL and BETTER_AUTH_SECRET
npm run db:migrate             # create the tables
npm run dev
```

In development without `RESEND_API_KEY`, the sign-in page shows the magic link directly ("dev inbox").

### Check your work

```bash
npm run typecheck && npm run lint && npm test && npm run req:check
```

`npm test` runs unit tests and database integration tests on an in-process Postgres (PGlite), so it needs no database server.

### Use the real Director (Claude)

```bash
ant auth login   # or set ANTHROPIC_API_KEY
```

| Variable | Effect |
|---|---|
| `ANTHROPIC_API_KEY` | The Director streams from Claude (`claude-opus-5-5` by default) with client-executed tools and approval cards |
| `KINORA_DIRECTOR=live` | Use the live Director with an `ant auth login` profile instead of a key |
| `KINORA_DIRECTOR=demo` | Force the offline demo Director |
| `KINORA_DIRECTOR_MODEL` | Override the Director model |
| `FAL_KEY` | Real image and video generation through fal.ai's queue API |
| `FAL_IMAGE_MODEL`, `FAL_VIDEO_MODEL` | fal model ids. Catalogs change often, so check them on fal's model pages first |

Put these in `.env.local`. It is git-ignored.

## What to try

1. **Home:** type “A 20-second ad for my bakery's pistachio croissant” and press Enter. The Director writes the storyboard, then opens it in Story.
2. **Story:** edit any line, drag scenes to reorder, toggle cast members per scene, and pick a look in the Story Bible. Press **Preview keyframes**: you see the exact cost before anything is charged.
3. **Ask the Director:** try “make it anime”, “make the hook funnier”, “turn on karaoke captions” or “add a lip-sync step”. Every change appears as a chip with **Undo**.
4. **Canvas:** drag components from the palette. Only compatible ports connect. Press **Run workflow**, or **Run from here** on a node.
5. **Edit:** use the Remotion preview with a multi-track timeline. Click the ruler to seek, drag a clip edge to trim, press **S** to split, and use **Add text** for overlays.
6. **Export:** choose a format and resolution. Content Credentials and the AI label are always on (the render is simulated in the prototype).
7. **Explore:** browse 24 workflows by genre. Open one, fill in its slots, then press **Use this workflow** or **Remix it with a new idea**.

Shortcuts: <kbd>⌘K</kbd> or <kbd>/</kbd> focuses the Director, <kbd>⌘Z</kbd> / <kbd>⇧⌘Z</kbd> undo and redo, and in Edit <kbd>Space</kbd> plays and <kbd>S</kbd> splits.

## How it's built

- **Next.js 16** (App Router, Turbopack, Cache Components), **React 19**, **Tailwind 4**, TypeScript.
- **One project document** (`src/lib/types.ts`) behind the Story, Canvas and Edit views. Pure reducers (`src/lib/commands.ts`) are shared by the UI and the Director, so anything one can do, the other can too. **Zustand + zundo** handle persistence and undo, and generated media survives undo so paid assets aren't lost.
- **Director** (`src/app/api/agent`, `src/lib/agent/*`):
  - Claude Messages API streaming, with a manual tool loop.
  - Tools run **in the browser** against live state, and inputs are validated with Zod.
  - Anything that spends credits waits for an approval card.
  - Prompt caching on a frozen system prompt and tool set, and server-side fallback for declines.
- **Canvas**: React Flow 13 with typed ports (`src/lib/nodes.ts`).
- **Edit / render**: a Remotion composition (`src/components/video/KinoraComposition.tsx`) with camera moves, transitions, captions, overlays and an always-on "AI-generated" label. The same component renders server-side in production.
- **Generation** (`src/lib/generation.ts`, `src/lib/router.ts`, `src/lib/cost.ts`):
  - The model registry and router pick a model per shot.
  - The plan, approval, hold, execute, fallback and refund/capture steps mirror the production job lifecycle.

Projects are stored in your browser's localStorage. Production storage, auth, the durable job queue, real rendering and C2PA signing are specified in the technical design but not built here. See [RTM.md](docs/requirements/RTM.md) for exactly what is built.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md); your first pull request will ask you to sign the [CLA](CLA.md).

## License

Kinora is open source under the [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0). If you run a modified version as a network service, you must make your changes available to its users under the same license.

**Third-party note:** the video preview uses [Remotion](https://www.remotion.dev/), which has its own license. It is free for individuals and companies of up to 3 people; larger companies need a [Remotion company license](https://www.remotion.dev/license). An Apache-2.0 alternative (HyperFrames) is being evaluated (see decision D-14 in the [PRD](docs/PRD.md)).
