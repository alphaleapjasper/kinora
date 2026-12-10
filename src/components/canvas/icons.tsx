import { Captions, Clapperboard, Film, Image, Languages, LayoutGrid, Lightbulb, Mic, Music, Package, Palette, PenLine, Send, Smile, Upload, UserRound, type LucideIcon } from "lucide-react";
import type { NodeKind } from "@/lib/types";

export const NODE_ICONS: Record<NodeKind, LucideIcon> = {
  idea: Lightbulb,
  upload: Upload,
  product: Package,
  script: PenLine,
  storyboard: LayoutGrid,
  character: UserRound,
  style: Palette,
  image: Image,
  video: Clapperboard,
  voice: Mic,
  music: Music,
  lipsync: Smile,
  captions: Captions,
  translate: Languages,
  assemble: Film,
  export: Send,
};

export const CATEGORY_TINT = {
  input: "#ffc857",
  ai: "#8b7cff",
  finish: "#4fd1a5",
} as const;
