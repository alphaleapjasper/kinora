import { generateArt } from "./art";

export const PIP_SHOTS = [
  { title: "Wide · the attic", text: "attic dusty window morning" },
  { title: "Medium · the discovery", text: "floorboard key glint warm" },
  { title: "Close-up · the key", text: "key light close sunrise" },
  { title: "Wide · the door", text: "door hallway mystery evening" },
] as const;

const PALETTE = ["#1b1830", "#3d3570", "#e2925f", "#f6dcb8"];

/** The same locked character (one figure colour) across four shots. */
export function pipSvg(i: number): string {
  const s = PIP_SHOTS[i];
  const url = generateArt({ seed: `pip-${i}`, text: s.text, palette: PALETTE, aspect: "9:16", figures: ["#ff9e5e"] });
  return decodeURIComponent(url.slice(url.indexOf(",") + 1));
}
