import { z } from "zod";

/**
 * Director tool surface. Each tool is a typed command shared with the UI (see
 * lib/commands.ts). Schemas are the single source of truth: the server turns them
 * into JSON Schema tool definitions and the browser validates every tool_use
 * input against them before executing.
 */

const shot = z.enum(["wide", "medium", "close-up", "extreme close-up", "over-the-shoulder", "aerial", "pov"]);
const camera = z.enum(["static", "push-in", "pull-out", "pan", "tilt", "orbit", "handheld", "tracking"]);
const format = z.enum(["short", "reel", "drama", "kids", "ad", "explainer", "music", "story"]);
const aspect = z.enum(["9:16", "16:9", "1:1"]);
const tier = z.enum(["draft", "balanced", "cinematic"]);
const stylePreset = z.enum(["cinematic", "anime", "3d-animation", "claymation", "watercolor", "documentary", "ugc", "flat-2d", "noir", "neon"]);

const sceneInput = z.object({
  title: z.string().max(80).describe("Short scene title, 1–4 words"),
  narration: z.string().max(400).describe('Voiceover line, or dialogue as "NAME: line". Empty string for music-only scenes.'),
  visual: z.string().max(400).describe("What the camera sees. Describe subject, action and setting only; style comes from the Story Bible."),
  shot: shot.optional(),
  camera: camera.optional(),
  durationSec: z.number().min(1).max(15).optional().describe("Seconds on screen, usually 2–6"),
  characters: z.array(z.string()).optional().describe("Names of cast members who appear (must match cast names)"),
});

export const TOOL_SCHEMAS = {
  create_storyboard: z.object({
    title: z.string().max(80),
    logline: z.string().max(240).optional(),
    format: format.optional(),
    aspect: aspect.optional(),
    style: z.object({ preset: stylePreset, notes: z.string().max(240).optional() }).optional(),
    cast: z.array(z.object({ name: z.string().max(40), description: z.string().max(240).describe("Consistent visual description: age, hair, outfit, distinctive features"), voice: z.string().max(60).optional() })).max(6).optional(),
    scenes: z.array(sceneInput).min(1).max(16),
    mode: z.enum(["replace", "append"]).optional().describe("replace (default) or append to existing scenes"),
  }),
  update_scene: z.object({
    sceneId: z.string(),
    title: z.string().max(80).optional(),
    narration: z.string().max(400).optional(),
    visual: z.string().max(400).optional(),
    shot: shot.optional(),
    camera: camera.optional(),
    durationSec: z.number().min(1).max(15).optional(),
    transition: z.enum(["cut", "fade", "slide", "zoom"]).optional(),
    characters: z.array(z.string()).optional(),
  }),
  add_scene: sceneInput.extend({ afterSceneId: z.string().optional().describe("Insert after this scene; omit to append at the end") }),
  delete_scene: z.object({ sceneId: z.string() }),
  reorder_scenes: z.object({ sceneIds: z.array(z.string()).min(1).describe("All scene ids in the new order") }),
  add_character: z.object({ name: z.string().max(40), description: z.string().max(240), voice: z.string().max(60).optional() }),
  update_style: z.object({ preset: stylePreset.optional(), notes: z.string().max(240).optional() }),
  set_project: z.object({
    title: z.string().max(80).optional(),
    logline: z.string().max(240).optional(),
    format: format.optional(),
    aspect: aspect.optional(),
    tier: tier.optional(),
    kidsSafe: z.boolean().optional(),
    voiceover: z.boolean().optional(),
  }),
  add_text_overlay: z.object({
    text: z.string().max(80),
    startSec: z.number().min(0),
    durationSec: z.number().min(0.5).max(30).optional(),
    position: z.enum(["top", "center", "bottom"]).optional(),
    style: z.enum(["headline", "label", "cta"]).optional(),
  }),
  set_music: z.object({ enabled: z.boolean(), mood: z.string().max(60).optional() }),
  set_captions: z.object({ style: z.enum(["bold-pop", "karaoke", "minimal", "subtitle", "off"]) }),
  add_workflow_node: z.object({
    kind: z.enum(["idea", "upload", "product", "script", "storyboard", "character", "style", "image", "video", "voice", "music", "lipsync", "captions", "translate", "assemble", "export"]),
    connectFrom: z.string().optional().describe("Node id to connect from (output → this node's input)"),
  }),
  connect_workflow_nodes: z.object({ source: z.string(), target: z.string() }),
  navigate: z.object({
    screen: z.enum(["home", "explore", "story", "canvas", "edit", "export"]),
    genre: z.string().optional().describe("Explore only: genre filter such as Kids, Product ad, Drama, Horror"),
    query: z.string().optional().describe("Explore only: free-text search"),
  }),
  remix_project: z.object({
    idea: z.string().max(240).describe("The new idea this remix is about"),
    keep: z.array(z.enum(["cast", "style", "structure", "music"])).describe("What to carry over from the current project"),
    title: z.string().max(80).optional(),
    scenes: z.array(sceneInput).max(16).optional().describe("New storyboard for the remix. Rewrite every line for the new idea; do not copy the original text."),
  }),
  estimate_cost: z.object({
    kinds: z.array(z.enum(["image", "video", "voice", "music"])).min(1),
    sceneIds: z.array(z.string()).optional(),
    tier: tier.optional(),
  }),
  generate_assets: z.object({
    kinds: z.array(z.enum(["image", "video", "voice", "music"])).min(1).describe("image = cheap keyframe preview; video = animated shots (expensive)"),
    sceneIds: z.array(z.string()).optional().describe("Omit for all scenes"),
    tier: tier.optional(),
  }),
  run_workflow: z.object({ fromNodeId: z.string().optional().describe("Run only this node and everything downstream") }),
  export_video: z.object({
    preset: z.enum(["vertical", "landscape", "square"]),
    resolution: z.enum(["720p", "1080p", "4k"]).optional(),
    captions: z.boolean().optional(),
  }),
  undo_last: z.object({}),
} as const;

export type ToolName = keyof typeof TOOL_SCHEMAS;
export type ToolInput<N extends ToolName> = z.infer<(typeof TOOL_SCHEMAS)[N]>;

export const TOOL_DESCRIPTIONS: Record<ToolName, string> = {
  create_storyboard:
    "Create (or replace) the project's storyboard: title, logline, format, aspect, style, cast and scenes. Call this as soon as you have enough to propose a plan; the user sees cards appear live. Free.",
  update_scene: "Edit one scene's fields. Use for rewrites like 'make the hook funnier' or 'make scene 3 shorter'. Free.",
  add_scene: "Insert a new scene. Free.",
  delete_scene: "Remove a scene. Free.",
  reorder_scenes: "Reorder scenes by passing every scene id in the new order. Free.",
  add_character: "Add a character to the cast (Story Bible) or update one with the same name. The description is locked and injected into every shot prompt for consistency. Free.",
  update_style: "Change the look preset and/or style notes for the whole film. Free.",
  set_project: "Change project settings: title, logline, format, aspect ratio, quality tier, kids-safe mode, voiceover on/off. Free.",
  add_text_overlay: "Add on-screen text (headline, label or call-to-action) to the timeline. Free.",
  set_music: "Turn the music bed on or off and set its mood. Free (music is generated later with generate_assets).",
  set_captions: "Turn auto-captions on with a style, or off. Free.",
  add_workflow_node: "Add a component to the drag-and-drop workflow canvas, optionally wired from an existing node. Free.",
  connect_workflow_nodes: "Connect two workflow canvas nodes (source output → target input). Free.",
  navigate: "Take the user to a screen: home, explore (optionally filtered), or a studio tab (story, canvas, edit, export). Call when the user asks to see something or when a different screen is the obvious next step.",
  remix_project:
    "Duplicate the current project as a new project for a new idea, keeping the chosen parts (cast, style, structure, music). Provide a fresh storyboard written for the new idea. Free.",
  estimate_cost: "Dry-run the credit cost of generating assets. Free. Use before proposing an expensive generation.",
  generate_assets:
    "Generate keyframes, video shots, voice or music. SPENDS CREDITS: the user sees an approval card with the exact cost and must approve. Call only when the user asks to generate, render or preview, or agrees to your proposal. Prefer image keyframes before video.",
  run_workflow: "Run the workflow canvas (or downstream of one node). SPENDS CREDITS; requires user approval.",
  export_video: "Render and export the final video with Content Credentials. SPENDS CREDITS (render); requires user approval.",
  undo_last: "Undo your own most recent step (all changes you made in it). Use when the user says 'undo that', 'go back' or 'revert'. Free. Generated media is kept.",
};

/**
 * Action classes from PRD §10. "spend" tools always pass through an approval card
 * (unless under the project's auto-approve threshold). There are deliberately no
 * tools for the forbidden class: buying credits, changing plans, raising caps,
 * deleting projects, publishing publicly or turning safety settings off.
 */
export type ToolClass = "read" | "edit" | "spend";
export const TOOL_CLASS: Record<ToolName, ToolClass> = {
  create_storyboard: "edit",
  update_scene: "edit",
  add_scene: "edit",
  delete_scene: "edit",
  reorder_scenes: "edit",
  add_character: "edit",
  update_style: "edit",
  set_project: "edit",
  add_text_overlay: "edit",
  set_music: "edit",
  set_captions: "edit",
  add_workflow_node: "edit",
  connect_workflow_nodes: "edit",
  navigate: "read",
  remix_project: "edit",
  estimate_cost: "read",
  generate_assets: "spend",
  run_workflow: "spend",
  export_video: "spend",
  undo_last: "edit",
};

export const SPENDING_TOOLS: ToolName[] = (Object.keys(TOOL_CLASS) as ToolName[]).filter((n) => TOOL_CLASS[n] === "spend");

export function toolDefinitions() {
  return (Object.keys(TOOL_SCHEMAS) as ToolName[]).map((name) => {
    const schema = z.toJSONSchema(TOOL_SCHEMAS[name]) as Record<string, unknown>;
    delete schema.$schema;
    return {
      name,
      description: TOOL_DESCRIPTIONS[name],
      input_schema: schema as { type: "object"; properties?: Record<string, unknown>; required?: string[] },
      ...(name === "create_storyboard" || name === "remix_project" ? { eager_input_streaming: true } : {}),
    };
  });
}

export function validateToolInput(name: string, input: unknown):
  | { ok: true; name: ToolName; data: unknown }
  | { ok: false; error: string } {
  if (!(name in TOOL_SCHEMAS)) return { ok: false, error: `Unknown tool ${name}` };
  const parsed = TOOL_SCHEMAS[name as ToolName].safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  return { ok: true, name: name as ToolName, data: parsed.data };
}
