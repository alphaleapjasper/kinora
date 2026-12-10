/**
 * Marketing site data: one source for the landing page, template pages, metadata and JSON-LD.
 * Copy here must match what is actually built (see docs/requirements/RTM.md); unbuilt
 * features are marked `soon`.
 */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const SITE_NAME = "Kinora";
export const SITE_TITLE = "Kinora: AI video studio with a Director you can talk to";
export const SITE_DESCRIPTION =
  "Turn one sentence into a finished short, reel, ad, micro-drama or kids' lesson. Open-source AI film studio: plan, generate and edit by just asking.";
export const GITHUB_REPO = "alphaleapjasper/kinora";
export const GITHUB_URL = `https://github.com/${GITHUB_REPO}`;
export const APP_PATH = "/app";
/** Star counts below this read as "nobody uses it", so they stay hidden until the repo grows. */
export const STAR_DISPLAY_MIN = 25;

export const NAV = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#director", label: "Director" },
  { href: "/templates", label: "Templates" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/#open-source", label: "Open source" },
] as const;

export const HERO_IDEAS = [
  "A 20-second ad for my bakery's pistachio croissant",
  "A kids' lesson about why the sky is blue, for 5-year-olds",
  "Episode 1 of a vertical drama: a waitress learns she's a secret heiress",
  "A cozy lo-fi music video of a rainy Tokyo night",
  "A 30-second explainer on how vaccines train your body",
] as const;

/** Model families Kinora routes between (text only: names, no logos). */
export const MODEL_FAMILIES = ["Veo", "Kling", "Seedance", "Seedream", "FLUX", "Nano Banana", "Wan", "LTX", "ElevenLabs", "Lyria", "Gemini TTS", "Claude"] as const;

export const STEPS = [
  {
    id: "idea",
    kicker: "01 · Idea",
    title: "Say it in one sentence",
    body: "Pick a format or let Kinora choose. The Director asks at most three quick questions, then gets to work.",
    image: "/landing/home.jpg",
    alt: "Kinora home screen with a large idea box, format chips and example ideas",
  },
  {
    id: "story",
    kicker: "02 · Storyboard",
    title: "Get a storyboard in seconds",
    body: "Scenes, shots, camera moves, cast and look, written for your format. Edit any line, or just ask: “make the hook punchier”.",
    image: "/landing/story.jpg",
    alt: "Story view with five scene cards, keyframe previews, the Story Bible and the Director conversation",
  },
  {
    id: "approve",
    kicker: "03 · Approve",
    title: "See the price before you pay",
    body: "Cheap keyframe previews come first. Every spend shows an itemised quote and waits for your click.",
    image: "/landing/director-approval.jpg",
    alt: "The Director's approval card: five keyframes for 20 credits, with Approve and Not now buttons",
  },
  {
    id: "edit",
    kicker: "04 · Edit & export",
    title: "Polish it like a pro",
    body: "Trim, split, reorder, add titles and music on a real timeline, then export with the AI label built in.",
    image: "/landing/edit.jpg",
    alt: "Edit view with a vertical video preview and a multi-track timeline",
  },
] as const;

export const VIEWS = [
  { id: "story", label: "Story", body: "Scene cards for writers: narration, visuals, shots and cast.", image: "/landing/story.jpg", alt: "Story view of a bakery ad with scene cards" },
  { id: "canvas", label: "Canvas", body: "A node canvas for builders: the workflow recipe behind every video.", image: "/landing/canvas.jpg", alt: "Workflow canvas with typed nodes from idea to export" },
  { id: "edit", label: "Edit", body: "A multi-track timeline for editors: trim, split, titles, music.", image: "/landing/edit.jpg", alt: "Multi-track timeline with a vertical video preview" },
] as const;

export interface Plan {
  id: string;
  name: string;
  monthly: number | null;
  credits: string;
  blurb: string;
  features: string[];
  cta: { label: string; href: string };
  highlight?: boolean;
}

/** PRD §14 plans: a hypothesis, shown as early-access pricing. */
export const PLANS: Plan[] = [
  {
    id: "self-host",
    name: "Self-host",
    monthly: 0,
    credits: "Bring your own keys",
    blurb: "The whole studio, open source under AGPL-3.0. Run it on your own server.",
    features: ["Every feature in the code", "Your own model provider keys", "Your data stays with you", "Community support"],
    cta: { label: "View on GitHub", href: GITHUB_URL },
  },
  {
    id: "free",
    name: "Free",
    monthly: 0,
    credits: "300 welcome + 60 / month",
    blurb: "Try the full flow, from idea to export.",
    features: ["Draft quality", "720p export with watermark", "3 projects", "All templates and remixing"],
    cta: { label: "Start free", href: APP_PATH },
  },
  {
    id: "creator",
    name: "Creator",
    monthly: 25,
    credits: "1,000 credits / month",
    blurb: "For creators and small businesses posting every week.",
    features: ["Balanced quality", "1080p, no watermark", "20 projects", "Commercial use"],
    cta: { label: "Start free", href: APP_PATH },
    highlight: true,
  },
  {
    id: "pro",
    name: "Pro",
    monthly: 60,
    credits: "3,000 credits / month",
    blurb: "Cinematic quality and pro tools.",
    features: ["Cinematic quality and 4K", "Canvas and Pro mode", "Lip-sync and brand kit", "Credits roll over a month"],
    cta: { label: "Start free", href: APP_PATH },
  },
  {
    id: "studio",
    name: "Studio",
    monthly: 150,
    credits: "8,500 credits / month",
    blurb: "For small teams and agencies.",
    features: ["3 seats and a shared library", "Priority queue", "API access (coming)", "Credits roll over a month"],
    cta: { label: "Start free", href: APP_PATH },
  },
];

export const ANNUAL_DISCOUNT = 0.2;

export const TRUST = [
  { title: "Kids-safe mode", body: "Gentle prompts, stylised looks and stricter checks. Only a person can turn it off, never the Director.", soon: false },
  { title: "AI label on every frame", body: "Every preview and export carries a visible “AI-generated” label, with platform disclosure tips at export.", soon: false },
  { title: "Content Credentials", body: "Signed C2PA provenance on every exported file, so platforms can recognise AI media.", soon: true },
  { title: "Adults-only accounts", body: "Accounts are for people 18 and over. Making videos for kids is a creation mode, not a kids' product.", soon: false },
  { title: "Consent for likeness", body: "Real people's faces and voices need their recorded consent before anything is generated.", soon: true },
  { title: "Your data, your choice", body: "Open source and self-hostable. Your content is never used to train models without opt-in.", soon: false },
] as const;

export const FAQ = [
  {
    q: "What is Kinora?",
    a: "Kinora is an open-source AI film studio. You describe a video in one sentence and the Director, an AI assistant on every screen, writes the storyboard, routes each shot to a suitable AI model, and edits the result with you.",
  },
  {
    q: "Do I need video editing or prompting experience?",
    a: "No. Kinora is built for people with zero film, editing or prompting knowledge. You can do everything by talking to the Director, and every screen also works by clicking.",
  },
  {
    q: "What kinds of videos can I make?",
    a: "Shorts, reels and TikToks, ads and product videos, micro-drama episodes, kids' lessons, explainers, music videos and stories. You can start from a sentence or from one of 24 remixable templates.",
  },
  {
    q: "How does pricing work?",
    a: "Generation is priced in credits, where one credit is roughly one cent of AI cost. You always see an itemised quote before anything is charged, failed jobs are never charged, and a charge never exceeds the price you approved. Plans shown are early-access pricing and may change.",
  },
  {
    q: "Which AI models does Kinora use?",
    a: "Kinora routes each shot to a model that suits it, from families such as Veo, Kling, Seedance, FLUX and ElevenLabs, and retries on a backup model if one fails. The Director runs on Claude. Model availability changes over time, so the list is data, not code.",
  },
  {
    q: "Is Kinora really open source?",
    a: "Yes. The whole studio is open source under the GNU AGPL-3.0 license. You can self-host it with your own model keys. Without any keys it runs in a free demo mode so you can try every flow.",
  },
  {
    q: "Can I use the videos commercially?",
    a: "On paid plans, yes, subject to the terms of the AI models used for each shot, which Kinora records per asset. Always label AI-generated content where platforms require it.",
  },
  {
    q: "Is it safe for making kids' content?",
    a: "Kids-safe mode adds gentle prompts, stylised looks and stricter checks, and only a person can turn it off. Kinora accounts are for adults; it is a tool for adults making content for children.",
  },
] as const;
