import { parseContext, type Snapshot } from "./context";
import type { ToolName } from "./tools";

/**
 * Offline demo Director. Used when no Anthropic credentials are configured so the
 * product is fully explorable. It speaks the exact same protocol as the live
 * Director (text + tool_use blocks); it just uses rules instead of a model.
 */

type Block = { type: string; text?: string; name?: string; id?: string; tool_use_id?: string; content?: unknown; is_error?: boolean; input?: unknown };
type Msg = { role: "user" | "assistant"; content: string | Block[] };

export interface DemoTurn {
  text: string;
  tools: { name: ToolName; input: Record<string, unknown> }[];
}

const FORMAT_WORDS: [RegExp, string][] = [
  [/\b(kids?|children|toddlers?|preschool|lesson|teach|learn|abc|alphabet|bedtime)\b/i, "kids"],
  [/\b(ad|advert|promo|commercial|product|launch|sale|offer|bakery|shop|brand|ugc)\b/i, "ad"],
  [/\b(drama|episode|series|soap|cliffhanger|heiress|romance)\b/i, "drama"],
  [/\b(music video|song|track|beat|lofi|lo-fi|visualizer)\b/i, "music"],
  [/\b(explain|explainer|how does|how do|what is|tutorial)\b/i, "explainer"],
  [/\b(reel|tiktok|instagram)\b/i, "reel"],
  [/\b(story|tale|fable)\b/i, "story"],
];

const STYLE_WORDS: [RegExp, string][] = [
  [/\banime|manga|ghibli\b/i, "anime"],
  [/\b(3d|pixar|cartoon|animated)\b/i, "3d-animation"],
  [/\bclay(mation)?|stop[- ]motion\b/i, "claymation"],
  [/\bwatercolou?r|storybook|painted\b/i, "watercolor"],
  [/\bnoir|black and white|monochrome\b/i, "noir"],
  [/\bneon|cyberpunk|synthwave|futuristic\b/i, "neon"],
  [/\bdocumentary|realistic|real footage\b/i, "documentary"],
  [/\bugc|phone footage|selfie|creator style\b/i, "ugc"],
  [/\bflat|vector|motion graphics|2d\b/i, "flat-2d"],
  [/\bcinematic|film look|movie\b/i, "cinematic"],
];

const GENRE_WORDS: [RegExp, string][] = [
  [/kid|child|bedtime|lesson|alphabet/i, "Kids"],
  [/horror|scary|creepy/i, "Horror"],
  [/drama|episode|series/i, "Drama"],
  [/romance|love/i, "Romance"],
  [/comedy|funny|sketch/i, "Comedy"],
  [/sci[- ]?fi|space|future/i, "Sci-fi"],
  [/fantasy|dragon|quest/i, "Fantasy"],
  [/ugc|testimonial/i, "UGC ad"],
  [/ad|product|promo|commercial/i, "Product ad"],
  [/explain|education|facts|learn/i, "Education"],
  [/music|song/i, "Music"],
  [/food|recipe|cook/i, "Food"],
  [/travel|trip/i, "Travel"],
  [/history/i, "History"],
  [/business|shop|local/i, "Business"],
  [/motivat|inspir/i, "Motivation"],
];

function detect<T extends string>(text: string, table: [RegExp, T][]): T | null {
  for (const [re, v] of table) if (re.test(text)) return v;
  return null;
}

const FORMAT_NOUN = "(?:music video|video|reel|tiktok|short|ad|advert|commercial|story|lesson|episode|explainer|clip|film)";

function cleanTopic(text: string): string {
  let t = text.trim().replace(/[.!?]+$/, "");
  t = t.replace(/^(hey|hi|hello)[, ]+/i, "");
  t = t.replace(/^(please |can you |could you |i want (you )?to |i'd like to |i would like to |help me |let's |lets )/i, "");
  t = t.replace(/^(make|create|build|generate|produce|write|do|direct)( me)? /i, "");
  t = t.replace(/^explain\s+/i, "");
  t = t.replace(/^episode\s+\d+(\s+of\s+[^:]+)?:\s*/i, "");
  // "a cozy 20-second ad for X" → "X", but keep the topic's own article ("a cat who runs a bakery").
  t = t.replace(new RegExp(`^(?:(?:a|an|the|some|my)\\s+)?(?:[\\w'’-]+\\s+){0,3}?${FORMAT_NOUN}\\s+(?:about|for|on|of|where|in which|that|explaining|showing)\\s+`, "i"), "");
  t = t.replace(/\s+in\s+\d+\s*(seconds?|secs?|minutes?|mins?)$/i, "");
  t = t.replace(/^(about|for|on|of)\s+/i, "");
  return t.length > 2 ? t : "a small moment that changes everything";
}

function titleCase(t: string): string {
  const words = t.split(/\s+/).slice(0, 6);
  return words.map((w, i) => (i > 0 && /^(a|an|the|of|for|and|to|in|on|with)$/i.test(w) ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1))).join(" ");
}

type S = { title: string; narration: string; visual: string; shot: string; camera: string; durationSec: number; characters?: string[] };

function beats(format: string, topic: string): { scenes: S[]; cast: { name: string; description: string; voice?: string }[]; style: string; aspect: string } {
  const T = topic;
  switch (format) {
    case "ad":
      return {
        style: "cinematic",
        aspect: "9:16",
        cast: [],
        scenes: [
          { title: "Hook", narration: `Stop scrolling. This is ${T}.`, visual: `extreme close-up hero reveal of ${T}, dramatic backlight`, shot: "extreme close-up", camera: "push-in", durationSec: 2.5 },
          { title: "The problem", narration: "You deserve better than ordinary.", visual: `everyday frustration that ${T} solves, muted colors`, shot: "medium", camera: "handheld", durationSec: 3 },
          { title: "Hero shot", narration: `Meet ${T}.`, visual: `${T} on a clean pedestal, rotating slowly, studio light`, shot: "medium", camera: "orbit", durationSec: 3 },
          { title: "The benefit", narration: "Made to make your day better, every single time.", visual: `happy person enjoying ${T} in a sunlit space`, shot: "medium", camera: "tracking", durationSec: 3.5 },
          { title: "Offer", narration: "Try it today. Tap the link.", visual: `${T} centered with space for offer text, brand colors`, shot: "medium", camera: "static", durationSec: 3 },
        ],
      };
    case "kids":
      return {
        style: "3d-animation",
        aspect: "16:9",
        cast: [{ name: "Pip", description: "small friendly round robot with big glowing blue eyes, yellow scarf, antenna with a star", voice: "Bright, gentle" }],
        scenes: [
          { title: "Hello", narration: `Hi friends! I'm Pip. Today we're learning about ${T}!`, visual: "Pip waving in a colorful classroom full of sunshine", shot: "medium", camera: "push-in", durationSec: 5, characters: ["Pip"] },
          { title: "Look closer", narration: `First, let's look closely at ${T}. What do you notice?`, visual: `Pip holding a big magnifying glass over ${T}`, shot: "close-up", camera: "push-in", durationSec: 6, characters: ["Pip"] },
          { title: "How it works", narration: `Here's the secret of how ${T} works, step by step.`, visual: `simple friendly diagram of ${T} with bouncing arrows`, shot: "wide", camera: "pan", durationSec: 7, characters: ["Pip"] },
          { title: "Try it", narration: "Now you try! Can you point to it?", visual: "Pip pointing at the screen encouragingly, sparkles", shot: "medium", camera: "static", durationSec: 6, characters: ["Pip"] },
          { title: "Quiz", narration: `Quiz time! What's one thing you learned about ${T}?`, visual: "Pip holding up three colorful answer cards", shot: "medium", camera: "pull-out", durationSec: 6, characters: ["Pip"] },
        ],
      };
    case "drama":
      return {
        style: "cinematic",
        aspect: "9:16",
        cast: [
          { name: "Ava", description: "woman in her late twenties, long dark hair, green coat, small scar on her chin", voice: "Quiet, intense" },
          { name: "Marcus", description: "man in his thirties, short beard, charcoal suit, silver watch", voice: "Smooth, guarded" },
        ],
        scenes: [
          { title: "Cold open", narration: "Ava: I know what you did.", visual: `Ava confronting Marcus in a rain-streaked doorway at night, tension about ${T}`, shot: "close-up", camera: "push-in", durationSec: 4, characters: ["Ava", "Marcus"] },
          { title: "Denial", narration: "Marcus: You don't know anything.", visual: "Marcus stepping back into shadow, jaw clenched", shot: "medium", camera: "handheld", durationSec: 3.5, characters: ["Marcus"] },
          { title: "The proof", narration: "Ava: Then explain this.", visual: `Ava revealing a photograph connected to ${T}`, shot: "extreme close-up", camera: "static", durationSec: 3.5, characters: ["Ava"] },
          { title: "Twist", narration: "Marcus: That photo... where did you get it?", visual: "Marcus's face drains of color, lightning flash", shot: "close-up", camera: "push-in", durationSec: 4, characters: ["Marcus"] },
          { title: "Cliffhanger", narration: "Ava: From your wife.", visual: "freeze on Ava's steady stare, rain falling", shot: "close-up", camera: "static", durationSec: 4, characters: ["Ava"] },
        ],
      };
    case "music":
      return {
        style: "neon",
        aspect: "16:9",
        cast: [],
        scenes: [
          { title: "Intro", narration: "", visual: `glowing skyline that feels like ${T}`, shot: "wide", camera: "tracking", durationSec: 4 },
          { title: "Verse", narration: "", visual: `silhouette dancing alone, light trails, ${T}`, shot: "medium", camera: "orbit", durationSec: 4 },
          { title: "Build", narration: "", visual: "crowd hands rising, haze and lasers", shot: "wide", camera: "handheld", durationSec: 3 },
          { title: "Drop", narration: "", visual: "explosion of color, slow-motion confetti", shot: "close-up", camera: "push-in", durationSec: 3 },
          { title: "Outro", narration: "", visual: "empty street at dawn, last neon sign flickers off", shot: "wide", camera: "pull-out", durationSec: 4 },
        ],
      };
    case "explainer":
      return {
        style: "flat-2d",
        aspect: "16:9",
        cast: [],
        scenes: [
          { title: "Question", narration: `What is ${T}, and why should you care?`, visual: `bold question mark morphing into an icon for ${T}`, shot: "medium", camera: "static", durationSec: 5 },
          { title: "Simple version", narration: `In one sentence: ${T} is simpler than it sounds.`, visual: "friendly diagram assembling piece by piece", shot: "wide", camera: "pan", durationSec: 8 },
          { title: "Example", narration: "Here's a real-world example.", visual: `everyday scene showing ${T} in action, arrows and labels`, shot: "medium", camera: "push-in", durationSec: 9 },
          { title: "Why it matters", narration: "And this is why it matters to you.", visual: "icons of daily life connected by glowing lines", shot: "wide", camera: "pull-out", durationSec: 7 },
          { title: "Recap", narration: "Recap: remember these three things.", visual: "three numbered cards sliding in", shot: "medium", camera: "static", durationSec: 6 },
        ],
      };
    case "reel":
      return {
        style: "ugc",
        aspect: "9:16",
        cast: [],
        scenes: [
          { title: "Hook", narration: `POV: you just discovered ${T}.`, visual: `fast push-in on ${T}, bright natural light`, shot: "close-up", camera: "push-in", durationSec: 2.5 },
          { title: "Build", narration: "Here's why everyone's obsessed.", visual: `quick montage of ${T} from three angles`, shot: "medium", camera: "handheld", durationSec: 4 },
          { title: "Payoff", narration: "Wait for it...", visual: `the satisfying payoff moment of ${T}`, shot: "close-up", camera: "orbit", durationSec: 4 },
          { title: "CTA", narration: "Follow for part two.", visual: "creator pointing at the camera with a grin", shot: "medium", camera: "static", durationSec: 2.5 },
        ],
      };
    default:
      return {
        style: format === "story" ? "watercolor" : "cinematic",
        aspect: format === "story" ? "16:9" : "9:16",
        cast: [{ name: "Nora", description: "curious woman in her twenties, freckles, short copper hair, mustard raincoat", voice: "Warm, wonder-filled" }],
        scenes: [
          { title: "Opening", narration: `Nobody expected ${T} to change anything.`, visual: `quiet establishing shot hinting at ${T}, golden hour`, shot: "wide", camera: "push-in", durationSec: 4 },
          { title: "Discovery", narration: "Then Nora noticed something no one else did.", visual: `Nora kneeling to look closely at a clue about ${T}`, shot: "medium", camera: "tracking", durationSec: 4, characters: ["Nora"] },
          { title: "The turn", narration: "And once she saw it, she couldn't unsee it.", visual: "Nora's eyes widening, light shifting across her face", shot: "close-up", camera: "push-in", durationSec: 4, characters: ["Nora"] },
          { title: "Choice", narration: "She had one chance to do something about it.", visual: `Nora running toward ${T} as the sky changes`, shot: "wide", camera: "tracking", durationSec: 4, characters: ["Nora"] },
          { title: "Resolution", narration: "And that's how everything changed.", visual: `wide hopeful final image of ${T}, sun breaking through clouds`, shot: "aerial", camera: "pull-out", durationSec: 5, characters: ["Nora"] },
        ],
      };
  }
}

function lastUser(messages: Msg[]): Msg | undefined {
  for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "user") return messages[i];
  return undefined;
}

function blocks(m: Msg | undefined): Block[] {
  if (!m) return [];
  return typeof m.content === "string" ? [{ type: "text", text: m.content }] : m.content;
}

function rewrite(line: string, how: string): string {
  const base = line.replace(/^([A-Z][\w ]{1,20}):\s*/, "");
  const speaker = /^([A-Z][\w ]{1,20}):/.exec(line)?.[1];
  const pre = speaker ? `${speaker}: ` : "";
  if (/funn/i.test(how)) return `${pre}${base.replace(/[.!]$/, "")}… and yes, my cat approved this message.`;
  if (/punch|short|tight/i.test(how)) return `${pre}${base.split(/[,.!?]/)[0].trim()}.`;
  if (/scar|creep/i.test(how)) return `${pre}${base.replace(/[.!]$/, "")}… but something was watching.`;
  if (/simpl|kid/i.test(how)) return `${pre}${base.split(/[,.]/)[0].trim()}. Isn't that neat?`;
  if (/dramatic|epic|intense/i.test(how)) return `${pre}${base.replace(/[.!]$/, "")}. And nothing would ever be the same.`;
  return `${pre}${base.replace(/[.!]$/, "")}!`;
}

function targetScene(text: string, ctx: { selected: string; project: Snapshot | null }): Snapshot["scenes"][number] | undefined {
  const scenes = ctx.project?.scenes ?? [];
  const n = /scene\s*(\d+)/i.exec(text)?.[1];
  if (n) return scenes[Number(n) - 1];
  if (/\b(hook|intro|opening|first)\b/i.test(text)) return scenes[0];
  if (/\b(ending|last|final|outro|cta)\b/i.test(text)) return scenes[scenes.length - 1];
  const sel = /scene (scn_\w+)/.exec(ctx.selected)?.[1];
  if (sel) return scenes.find((s) => s.id === sel);
  return scenes[0];
}

export function demoTurn(messages: Msg[]): DemoTurn {
  const last = lastUser(messages);
  const bs = blocks(last);
  const results = bs.filter((b) => b.type === "tool_result");

  // Wrap-up after tools ran
  if (results.length) {
    const prevAssistant = [...messages].reverse().find((m) => m.role === "assistant");
    const uses = blocks(prevAssistant).filter((b) => b.type === "tool_use");
    const names = uses.map((u) => u.name);
    const failed = results.filter((r) => r.is_error);
    const declined = results.some((r) => typeof r.content === "string" && /declined|cancel/i.test(r.content));
    if (declined) return { text: "No problem, nothing was charged. When you're ready, just say the word, or tweak the storyboard first.", tools: [] };
    if (names.includes("undo_last")) return { text: failed.length ? "There was nothing of mine to undo." : "Done, that change is reverted. Anything you generated is still in the project.", tools: [] };
    if (failed.length) return { text: `That didn't go through: ${String(failed[0].content).slice(0, 160)}. Want me to try a different way?`, tools: [] };
    if (names.includes("create_storyboard")) return { text: "Your storyboard is ready. Read through the scenes, and tell me anything to change, like \"make the hook funnier\" or \"switch to anime\". When it feels right, I can preview keyframes cheaply before we make video.", tools: [] };
    if (names.includes("remix_project")) return { text: "Remix created as a new project with the parts you kept. I rewrote every scene for the new idea, so make it personal: add your own line or voice.", tools: [] };
    if (names.includes("generate_assets")) return { text: "Done. Check the scenes in Story or press play in Edit. Anything that failed was retried on a backup model, and you weren't charged for failures.", tools: [] };
    if (names.includes("export_video")) return { text: "Your export is ready with Content Credentials attached. When you post, switch on the platform's AI-content label.", tools: [] };
    // Edits already said what they did before the tools ran; don't repeat it.
    return { text: "", tools: [] };
  }

  const ctxText = bs.find((b) => b.type === "text" && b.text?.startsWith("<context>"))?.text ?? "";
  const ctx = parseContext(ctxText);
  const userText = bs.filter((b) => b.type === "text" && !b.text?.startsWith("<context>")).map((b) => b.text).join("\n").trim();
  const t = userText.toLowerCase();
  const tools: DemoTurn["tools"] = [];
  const said: string[] = [];
  const p = ctx.project;
  const hasScenes = (p?.scenes.length ?? 0) > 0;

  // Undo ("undo that", "go back", "revert")
  if (/\b(undo|revert|go back|take (that|it) back)\b/.test(t) && !/\bredo\b/.test(t)) {
    return { text: "Undoing my last change.", tools: [{ name: "undo_last", input: {} }] };
  }

  // Forbidden class (PRD §10): explain instead of acting.
  if (/\bkids?[- ]?safe\b/.test(t) && /\b(off|disable|turn off|remove|without|stop)\b/.test(t)) {
    return { text: "I can't turn kids-safe mode off; only you can. It's in the Story Bible under Safety & spending.", tools: [] };
  }
  if (/\b(buy|purchase|top[- ]?up|add)\b.*\bcredits?\b|\b(upgrade|change)\b.*\bplan\b|\b(raise|increase)\b.*\b(cap|budget|limit)\b/.test(t)) {
    return { text: "I can't buy credits, change your plan or raise spending limits for you. Use the credits menu at the top for top-ups, and the Story Bible (Safety & spending) for this project's budget cap.", tools: [] };
  }

  // Navigation / explore
  if (/\b(explore|browse|gallery|templates?|inspiration|show me|find me)\b/.test(t) && !/\b(generate|render|export)\b/.test(t)) {
    const genre = detect(t, GENRE_WORDS as [RegExp, string][]);
    tools.push({ name: "navigate", input: { screen: "explore", ...(genre ? { genre } : {}) } });
    return { text: genre ? `Here are ${genre} workflows that work well. Tap one to see its recipe, then "Use" or "Remix with my idea".` : "Here's the gallery. Pick anything that's close to your idea and I'll adapt it.", tools };
  }

  // Adapt a template workflow to the user's idea (from Explore → "Remix with my idea")
  const adapt = /adapt this workflow to my idea:\s*"([^"]+)"/i.exec(userText);
  if (adapt && p) {
    const idea = adapt[1].trim();
    const b = beats(p.format, cleanTopic(idea));
    const keepCast = p.cast.length > 0;
    const castNames = p.cast.map((c) => c.name);
    const scenes = b.scenes.map((s) => ({
      ...s,
      characters: keepCast ? (s.characters ?? []).map((_, i) => castNames[i % castNames.length]) : s.characters,
    }));
    tools.push({
      name: "create_storyboard",
      input: {
        title: titleCase(cleanTopic(idea)),
        logline: `${p.format === "kids" ? "A gentle kids' lesson" : `${/^[aeiou]/i.test(p.format) ? "An" : "A"} ${p.format}`} about ${cleanTopic(idea)}.`,
        format: p.format,
        aspect: p.aspect,
        style: { preset: p.style.preset },
        ...(keepCast ? {} : { cast: b.cast }),
        scenes,
        mode: "replace",
      },
    });
    tools.push({ name: "navigate", input: { screen: "story" } });
    return {
      text: `I kept this workflow's structure, ${p.style.preset.replace("-", " ")} look and pacing, and rewrote all ${scenes.length} scenes for "${idea}". Change anything you like, then preview keyframes.`,
      tools,
    };
  }

  // Remix
  if (hasScenes && /\b(remix|episode\s*\d+|part\s*(2|two)|sequel|another (one|version)|same (but|style|thing))\b/.test(t)) {
    const stripped = userText
      .replace(/\b(remix( this)?( with| for| about| into)?|make (another|a sequel)|episode\s*\d+:?|part (2|two):?)\b/gi, "")
      .replace(/^\s*(a\s+)?(new|fresh|different)\s+(idea|angle|version)\s*:?\s*/i, "")
      .trim();
    const idea = cleanTopic(stripped) || "a fresh new angle";
    const fmt = p?.format ?? "short";
    const b = beats(fmt, idea);
    const castNames = p?.cast.map((c) => c.name) ?? [];
    // Beats are written for placeholder characters; recast them with the cast the user keeps.
    const rename = (text: string) => b.cast.reduce((acc, c, i) => (castNames.length ? acc.replace(new RegExp(`\\b${c.name}\\b`, "g"), castNames[i % castNames.length]) : acc), text);
    const scenes = b.scenes.map((s) => ({
      ...s,
      title: rename(s.title),
      narration: rename(s.narration),
      visual: rename(s.visual),
      characters: (s.characters ?? []).length && castNames.length ? castNames.slice(0, s.characters!.length) : [],
    }));
    tools.push({ name: "remix_project", input: { idea, keep: ["cast", "style", "music"], title: titleCase(idea), scenes } });
    return { text: `Remixing into a new project about "${idea}". I'm keeping your cast, style and music, and writing fresh scenes.`, tools };
  }

  // Generation
  if (/\b(generate|render|preview|animate|bring (it )?to life|make (the )?(video|images|keyframes|shots)|create (the )?(images|keyframes|shots|video))\b/.test(t) && !/\b(storyboard|script)\b/.test(t)) {
    if (!hasScenes) return { text: "Let's plan first so you don't spend credits on the wrong thing. What's the video about?", tools: [] };
    const kinds: string[] = [];
    if (/\b(video|animate|shots?|clips?|motion|life)\b/.test(t)) kinds.push("video");
    else kinds.push("image");
    if (/\b(voice|narrat|voiceover)\b/.test(t)) kinds.push("voice");
    if (/\bmusic|soundtrack|score\b/.test(t)) kinds.push("music");
    tools.push({ name: "generate_assets", input: { kinds } });
    return { text: kinds[0] === "image" ? "Previewing keyframes first. It's the cheap way to check the look before we make video. You'll see the exact cost before anything is charged." : "Generating the shots. Scenes without a keyframe get one first. Check the cost card and approve when ready.", tools };
  }

  // Export
  if (/\b(export|download|publish|post it|upload)\b/.test(t)) {
    if (!hasScenes) return { text: "There's nothing to export yet. Tell me your idea and I'll storyboard it.", tools: [] };
    const preset = p?.aspect === "16:9" ? "landscape" : p?.aspect === "1:1" ? "square" : "vertical";
    tools.push({ name: "navigate", input: { screen: "export" } });
    tools.push({ name: "export_video", input: { preset, resolution: "1080p", captions: Boolean(p?.captions) } });
    return { text: `Exporting ${preset} 1080p with Content Credentials attached.`, tools };
  }

  // Edits on an existing project
  if (hasScenes) {
    if (/\b(vertical|9:16|tiktok|reels?|shorts)\b/.test(t) && /\b(make|switch|change|turn|set|convert|to)\b/.test(t)) (tools.push({ name: "set_project", input: { aspect: "9:16" } }), said.push("switched to vertical 9:16"));
    else if (/\b(landscape|16:9|youtube|widescreen|horizontal)\b/.test(t)) (tools.push({ name: "set_project", input: { aspect: "16:9" } }), said.push("switched to 16:9"));
    else if (/\b(square|1:1)\b/.test(t)) (tools.push({ name: "set_project", input: { aspect: "1:1" } }), said.push("switched to square"));

    const style = /\b(style|look|make it|switch to|turn it|in)\b/.test(t) ? detect(t, STYLE_WORDS as [RegExp, string][]) : null;
    if (style) (tools.push({ name: "update_style", input: { preset: style } }), said.push(`changed the look to ${style}`));

    if (/\bcaptions?|subtitles?\b/.test(t)) {
      const off = /\b(no|off|remove|without|disable)\b/.test(t);
      tools.push({ name: "set_captions", input: { style: off ? "off" : /karaoke/.test(t) ? "karaoke" : /minimal/.test(t) ? "minimal" : "bold-pop" } });
      said.push(off ? "turned captions off" : "turned on captions");
    }
    if (/\b(music|soundtrack)\b/.test(t) && !/generate/.test(t)) {
      const off = /\b(no|off|remove|without|mute)\b/.test(t);
      const mood = /\b(sad|happy|epic|calm|chill|lo-?fi|tense|upbeat|romantic|scary|playful)\b/.exec(t)?.[1];
      tools.push({ name: "set_music", input: { enabled: !off, ...(mood ? { mood } : {}) } });
      said.push(off ? "removed the music" : `set the music${mood ? ` to ${mood}` : ""}`);
    }
    if (/\bkids?[- ]safe|for kids|child[- ]friendly\b/.test(t)) (tools.push({ name: "set_project", input: { kidsSafe: true } }), said.push("turned on kids-safe mode"));

    const charMatch = /\b(?:add|new|introduce)\s+(?:a\s+)?(?:character|cast member)\s+(?:named\s+|called\s+)?([A-Z][\w-]+)/i.exec(userText);
    if (charMatch) {
      const name = charMatch[1][0].toUpperCase() + charMatch[1].slice(1);
      tools.push({ name: "add_character", input: { name, description: `${name}: distinctive look with a bright red jacket, short dark hair, friendly eyes`, voice: "Natural" } });
      said.push(`added ${name} to the cast (locked for consistency)`);
    }

    const how = /\b(funnier|funny|punchier|shorter|tighter|scarier|creepier|simpler|more dramatic|epic|more intense|better)\b/.exec(t)?.[1];
    if (how && !charMatch) {
      const sc = targetScene(t, ctx);
      if (sc) {
        tools.push({ name: "update_scene", input: { sceneId: sc.id, narration: rewrite(sc.narration || sc.title, how), ...(/shorter|tighter|punch/.test(how) ? { durationSec: Math.max(1.5, sc.durationSec - 1) } : {}) } });
        said.push(`rewrote "${sc.title}" to be ${how.replace(/^more /, "more ")}`);
      }
    }

    if (/\b(add|insert|new)\b.*\bscene\b/.test(t)) {
      const after = targetScene(t, ctx);
      const about = /scene\s+(?:where|with|about|of)\s+(.+)$/i.exec(userText)?.[1] ?? "a surprising new moment";
      tools.push({ name: "add_scene", input: { afterSceneId: after?.id, title: titleCase(about).slice(0, 30), narration: "", visual: about, shot: "medium", camera: "push-in", durationSec: 3 } });
      said.push("added a scene");
    }
    if (/\b(delete|remove|cut)\b.*\bscene\b/.test(t)) {
      const sc = targetScene(t, ctx);
      if (sc) (tools.push({ name: "delete_scene", input: { sceneId: sc.id } }), said.push(`removed "${sc.title}"`));
    }
    const quoted = /["“](.+?)["”]/.exec(userText)?.[1];
    if (quoted && /\b(text|title|headline|cta|overlay|caption that says)\b/.test(t)) {
      tools.push({ name: "add_text_overlay", input: { text: quoted, startSec: 0.3, durationSec: 2.5, position: /cta|end/.test(t) ? "bottom" : "center", style: /cta/.test(t) ? "cta" : "headline" } });
      said.push(`added the text "${quoted}"`);
    }
    const nodeKind = /\b(?:add|insert)\s+(?:a\s+)?(lip-?sync|captions?|translate|music|voice(?:over)?|video|image|character|style)\s+(?:node|step|component)/.exec(t)?.[1];
    if (nodeKind) {
      const map: Record<string, string> = { lipsync: "lipsync", "lip-sync": "lipsync", caption: "captions", captions: "captions", translate: "translate", music: "music", voice: "voice", voiceover: "voice", video: "video", image: "image", character: "character", style: "style" };
      tools.push({ name: "add_workflow_node", input: { kind: map[nodeKind] ?? "captions" } });
      tools.push({ name: "navigate", input: { screen: "canvas" } });
      said.push(`added a ${nodeKind} step to your workflow`);
    }
    if (/\b(timeline|edit view|editor)\b/.test(t) && !tools.length) tools.push({ name: "navigate", input: { screen: "edit" } });
    if (/\b(canvas|workflow|nodes?)\b/.test(t) && !tools.length) tools.push({ name: "navigate", input: { screen: "canvas" } });
    if (/\bcost|price|how much|credits?\b/.test(t) && !tools.length) {
      tools.push({ name: "estimate_cost", input: { kinds: ["image", "video", "voice", "music"] } });
      return { text: "Let me price the full production for you.", tools };
    }

    if (tools.length) return { text: said.length ? `Done: I ${said.join(", ")}.` : "On it.", tools };
  }

  // New idea → storyboard
  const looksLikeIdea = userText.split(/\s+/).length >= 3 || /\b(make|create|video|reel|story|ad|lesson|episode|about)\b/.test(t);
  if (looksLikeIdea) {
    // A format the user picked explicitly (anything but the "short" default) wins over keyword guesses.
    const picked = p && !hasScenes && p.format !== "short" ? p.format : null;
    const format = picked ?? detect(userText, FORMAT_WORDS as [RegExp, string][]) ?? "short";
    const topic = cleanTopic(userText);
    const b = beats(format, topic);
    // Honour an explicit length ("a 20-second ad", "60 seconds") by scaling scene durations.
    const secsAsked = /(\d{1,3})\s*-?\s*(?:s|secs?|seconds?)\b/i.exec(userText);
    if (secsAsked) {
      const target = Math.min(180, Math.max(5, Number(secsAsked[1])));
      const current = b.scenes.reduce((a, s) => a + s.durationSec, 0);
      const k = target / current;
      b.scenes = b.scenes.map((s) => ({ ...s, durationSec: Math.min(15, Math.max(1, Math.round(s.durationSec * k * 2) / 2)) }));
    }
    const style = detect(t, STYLE_WORDS as [RegExp, string][]) ?? b.style;
    const aspect = /\b(16:9|landscape|youtube)\b/.test(t) ? "16:9" : /\b(9:16|vertical|tiktok|reels?)\b/.test(t) ? "9:16" : b.aspect;
    tools.push({
      name: "create_storyboard",
      input: {
        title: titleCase(topic),
        logline: `${format === "kids" ? "A gentle kids' lesson" : `${/^[aeiou]/i.test(format) ? "An" : "A"} ${format}`} about ${topic}.`,
        format,
        aspect,
        style: { preset: style },
        cast: b.cast,
        scenes: b.scenes,
      },
    });
    tools.push({ name: "navigate", input: { screen: "story" } });
    const secs = b.scenes.reduce((a, s) => a + s.durationSec, 0);
    return {
      text: `Here's a ${b.scenes.length}-scene, ${Math.round(secs)}-second ${format === "kids" ? "kids' lesson (kids-safe on)" : format} plan in a ${style.replace("-", " ")} look${b.cast.length ? `, with ${b.cast.map((c) => c.name).join(" and ")} locked for consistency` : ""}.`,
      tools,
    };
  }

  if (!userText) return { text: "Tell me what you'd like to make.", tools: [] };
  return {
    text: hasScenes
      ? 'I can rewrite scenes ("make the hook funnier"), change the look ("make it anime"), add captions or music, preview keyframes, or export. What would you like?'
      : 'Tell me your idea in a sentence, like "a 20-second ad for my bakery\'s pistachio croissant" or "a kids\' lesson about the water cycle", and I\'ll storyboard it.',
    tools: [],
  };
}
