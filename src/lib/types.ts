export type Format = "short" | "reel" | "drama" | "kids" | "ad" | "explainer" | "music" | "story";
export type Aspect = "9:16" | "16:9" | "1:1";
export type Tier = "draft" | "balanced" | "cinematic";
export type Shot = "wide" | "medium" | "close-up" | "extreme close-up" | "over-the-shoulder" | "aerial" | "pov";
export type Camera = "static" | "push-in" | "pull-out" | "pan" | "tilt" | "orbit" | "handheld" | "tracking";
export type Transition = "cut" | "fade" | "slide" | "zoom";
export type SceneStatus = "draft" | "queued" | "generating" | "ready" | "failed";
export type AssetKind = "image" | "video" | "audio";
export type StudioTab = "story" | "canvas" | "edit" | "export";
export type CaptionStyle = "bold-pop" | "karaoke" | "minimal" | "subtitle";

export const FORMATS: Format[] = ["short", "reel", "drama", "kids", "ad", "explainer", "music", "story"];
export const ASPECTS: Aspect[] = ["9:16", "16:9", "1:1"];
export const TIERS: Tier[] = ["draft", "balanced", "cinematic"];
export const SHOTS: Shot[] = ["wide", "medium", "close-up", "extreme close-up", "over-the-shoulder", "aerial", "pov"];
export const CAMERAS: Camera[] = ["static", "push-in", "pull-out", "pan", "tilt", "orbit", "handheld", "tracking"];
export const TRANSITIONS: Transition[] = ["cut", "fade", "slide", "zoom"];
export const CAPTION_STYLES: CaptionStyle[] = ["bold-pop", "karaoke", "minimal", "subtitle"];

export interface AssetRef {
  id: string;
  kind: AssetKind;
  url: string;
  model: string;
  cost: number;
  createdAt: number;
  demo?: boolean;
  /** Provider account that paid, when it was the person's own (bring your own key). */
  billedTo?: string;
}

export interface Character {
  id: string;
  name: string;
  description: string;
  voice: string;
  locked: boolean;
  color: string;
}

export interface StyleBible {
  preset: string;
  notes: string;
  palette: string[];
}

export interface Scene {
  id: string;
  title: string;
  narration: string;
  visual: string;
  shot: Shot;
  camera: Camera;
  durationSec: number;
  characterIds: string[];
  transition: Transition;
  status: SceneStatus;
  keyframe?: AssetRef;
  clip?: AssetRef;
  voice?: AssetRef;
}

export interface TextOverlay {
  id: string;
  text: string;
  startSec: number;
  durationSec: number;
  position: "top" | "center" | "bottom";
  style: "headline" | "label" | "cta";
}

export interface MusicTrack {
  mood: string;
  title: string;
  volume: number;
  asset?: AssetRef;
}

export type PortType = "text" | "script" | "storyboard" | "image" | "video" | "audio" | "cast" | "style" | "timeline";

export type NodeKind =
  | "idea"
  | "upload"
  | "product"
  | "script"
  | "storyboard"
  | "character"
  | "style"
  | "image"
  | "video"
  | "voice"
  | "music"
  | "lipsync"
  | "captions"
  | "translate"
  | "assemble"
  | "export";

export type RunStatus = "idle" | "queued" | "running" | "done" | "failed";

export interface WorkflowNodeData {
  kind: NodeKind;
  label: string;
  tier?: Tier;
  model?: string;
  status: RunStatus;
  note?: string;
  slot?: boolean;
  value?: string;
  [key: string]: unknown;
}

export interface WorkflowNode {
  id: string;
  type: "kinora";
  position: { x: number; y: number };
  data: WorkflowNodeData;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

export interface RecipeSlot {
  key: string;
  label: string;
  value: string;
  placeholder?: string;
}

export interface ProjectSettings {
  tier: Tier;
  kidsSafe: boolean;
  budgetCredits: number;
  autoApproveBelow: number;
}

export interface Project {
  id: string;
  title: string;
  logline: string;
  format: Format;
  aspect: Aspect;
  fps: number;
  templateId?: string;
  remixOf?: string;
  bible: { style: StyleBible; cast: Character[] };
  scenes: Scene[];
  overlays: TextOverlay[];
  audio: { music: MusicTrack | null; voiceover: boolean; captions: CaptionStyle | null };
  graph: { nodes: WorkflowNode[]; edges: WorkflowEdge[] };
  slots: RecipeSlot[];
  settings: ProjectSettings;
  createdAt: number;
  updatedAt: number;
}

export interface Selection {
  sceneId?: string;
  nodeId?: string;
  overlayId?: string;
}
