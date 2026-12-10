import type { Aspect } from "./types";

/**
 * Demo provider art: deterministic, procedural "keyframes" rendered as SVG.
 * Used when no generation provider key is configured, so every flow in the
 * product works offline. Real providers replace these via lib/generation.ts.
 */

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function rng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${c(r1, r2)}${c(g1, g2)}${c(b1, b2)}`;
}

export function aspectSize(aspect: Aspect): { w: number; h: number } {
  if (aspect === "9:16") return { w: 1080, h: 1920 };
  if (aspect === "1:1") return { w: 1080, h: 1080 };
  return { w: 1920, h: 1080 };
}

type Motif = "city" | "sea" | "forest" | "interior" | "space" | "product" | "land";

function pickMotif(text: string): Motif {
  const t = text.toLowerCase();
  if (/(product|bottle|croissant|sneaker|phone|package|jar|cup|serum|box|logo|shoe|watch)/.test(t)) return "product";
  if (/(space|planet|galaxy|star|rocket|moon|astronaut|orbit)/.test(t)) return "space";
  if (/(city|street|neon|rooftop|alley|skyline|traffic|office|subway)/.test(t)) return "city";
  if (/(sea|ocean|beach|wave|lake|river|harbor|lighthouse|rain|water|boat)/.test(t)) return "sea";
  if (/(forest|tree|woods|jungle|garden|park|meadow|leaf)/.test(t)) return "forest";
  if (/(kitchen|room|café|cafe|bakery|classroom|bed|desk|studio|shop|house|home|table|library)/.test(t)) return "interior";
  return "land";
}

function ridge(r: () => number, w: number, base: number, amp: number, steps: number): string {
  let d = `M0 ${base}`;
  for (let i = 0; i <= steps; i++) {
    const x = (w / steps) * i;
    const y = base - r() * amp;
    d += ` L${x.toFixed(0)} ${y.toFixed(0)}`;
  }
  return d;
}

export interface ArtInput {
  seed: string;
  text: string;
  palette: string[];
  aspect: Aspect;
  figures?: string[]; // character colors
  dark?: boolean;
}

export function generateArt({ seed, text, palette, aspect, figures = [], dark }: ArtInput): string {
  const { w, h } = aspectSize(aspect);
  const r = rng(hash(seed + text));
  const [p0, p1, p2, p3] = [palette[0] ?? "#111", palette[1] ?? "#335", palette[2] ?? "#e95", palette[3] ?? "#fed"];
  const motif = pickMotif(text);
  const night = dark ?? /(night|dark|moon|neon|storm|midnight|haunted|horror|noir)/i.test(text);
  const skyTop = night ? mix(p0, "#000000", 0.35) : mix(p1, p3, 0.15);
  const skyMid = night ? mix(p0, p1, 0.6) : mix(p1, p2, 0.45);
  const skyLow = night ? mix(p1, p2, 0.35) : mix(p2, p3, 0.4);
  const horizon = h * (aspect === "9:16" ? 0.62 : 0.6);
  const sunX = w * (0.2 + r() * 0.6);
  const sunY = horizon - h * (0.12 + r() * 0.22);
  const sunR = Math.min(w, h) * (0.06 + r() * 0.06);
  const parts: string[] = [];

  parts.push(`<rect width="${w}" height="${h}" fill="url(#sky)"/>`);

  if (night || motif === "space") {
    for (let i = 0; i < 90; i++) {
      const x = r() * w;
      const y = r() * horizon;
      const s = r() * 2.4 + 0.4;
      parts.push(`<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${s.toFixed(1)}" fill="#fff" opacity="${(0.25 + r() * 0.7).toFixed(2)}"/>`);
    }
  }

  parts.push(`<circle cx="${sunX}" cy="${sunY}" r="${sunR * 3.2}" fill="url(#glow)"/>`);
  parts.push(`<circle cx="${sunX}" cy="${sunY}" r="${sunR}" fill="${night ? "#f1efe6" : p3}" opacity="0.95"/>`);

  if (motif === "space") {
    const px = w * (0.25 + r() * 0.5);
    const py = h * (0.55 + r() * 0.15);
    const pr = Math.min(w, h) * 0.32;
    parts.push(`<circle cx="${px}" cy="${py}" r="${pr}" fill="${mix(p1, p2, 0.4)}"/>`);
    parts.push(`<ellipse cx="${px}" cy="${py}" rx="${pr * 1.6}" ry="${pr * 0.25}" fill="none" stroke="${p3}" stroke-width="6" opacity="0.6"/>`);
    parts.push(`<circle cx="${px - pr * 0.3}" cy="${py - pr * 0.3}" r="${pr}" fill="${p0}" opacity="0.35"/>`);
  } else if (motif === "interior") {
    const wx = w * (0.15 + r() * 0.35);
    const ww = w * 0.42;
    const wy = h * 0.14;
    const wh = h * 0.38;
    parts.push(`<rect width="${w}" height="${h}" fill="${mix(p0, p2, 0.25)}"/>`);
    parts.push(`<rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" rx="12" fill="url(#sky)"/>`);
    parts.push(`<circle cx="${wx + ww * 0.7}" cy="${wy + wh * 0.35}" r="${sunR * 0.8}" fill="${p3}" opacity="0.9"/>`);
    parts.push(`<path d="M${wx + ww / 2} ${wy} V${wy + wh} M${wx} ${wy + wh / 2} H${wx + ww}" stroke="${mix(p0, "#000", 0.3)}" stroke-width="14"/>`);
    parts.push(`<rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" rx="12" fill="none" stroke="${mix(p0, "#000", 0.3)}" stroke-width="18"/>`);
    parts.push(`<polygon points="${wx},${wy + wh} ${wx + ww},${wy + wh} ${wx + ww * 1.5},${h} ${wx - ww * 0.4},${h}" fill="${p3}" opacity="0.10"/>`);
    parts.push(`<rect x="0" y="${h * 0.72}" width="${w}" height="${h * 0.28}" fill="${mix(p0, p2, 0.45)}"/>`);
    parts.push(`<rect x="${w * 0.08}" y="${h * 0.7}" width="${w * 0.84}" height="${h * 0.035}" rx="8" fill="${mix(p2, p0, 0.3)}"/>`);
    for (let i = 0; i < 3; i++) {
      const lx = w * (0.15 + i * 0.3 + r() * 0.05);
      parts.push(`<circle cx="${lx}" cy="${h * 0.06}" r="${w * 0.02}" fill="${p3}" opacity="0.85"/>`);
      parts.push(`<circle cx="${lx}" cy="${h * 0.06}" r="${w * 0.09}" fill="url(#glow)" opacity="0.6"/>`);
    }
  } else {
    // three parallax ridges
    const layers = [
      { base: horizon - h * 0.05, amp: h * 0.18, c: mix(skyLow, p0, 0.45), steps: 7 },
      { base: horizon + h * 0.05, amp: h * 0.14, c: mix(p1, p0, 0.65), steps: 9 },
      { base: horizon + h * 0.16, amp: h * 0.1, c: mix(p0, "#000000", 0.25), steps: 12 },
    ];
    if (motif === "city") {
      let x = 0;
      while (x < w) {
        const bw = w * (0.05 + r() * 0.08);
        const bh = h * (0.12 + r() * 0.3);
        const c = mix(p0, "#000", 0.15 + r() * 0.2);
        parts.push(`<rect x="${x}" y="${horizon + h * 0.08 - bh}" width="${bw}" height="${bh + h}" fill="${c}"/>`);
        for (let wy = horizon + h * 0.08 - bh + 20; wy < horizon + h * 0.06; wy += 34) {
          for (let wx = x + 12; wx < x + bw - 14; wx += 26) {
            if (r() > 0.55) parts.push(`<rect x="${wx}" y="${wy}" width="10" height="14" fill="${r() > 0.5 ? p2 : p3}" opacity="${(0.5 + r() * 0.5).toFixed(2)}"/>`);
          }
        }
        x += bw + 4;
      }
      parts.push(`<rect x="0" y="${horizon + h * 0.08}" width="${w}" height="${h}" fill="${mix(p0, "#000", 0.35)}"/>`);
      for (let i = 0; i < 8; i++) {
        const lx = r() * w;
        parts.push(`<rect x="${lx}" y="${horizon + h * 0.1}" width="${4 + r() * 10}" height="${h * 0.3}" fill="${r() > 0.5 ? p2 : p3}" opacity="0.18"/>`);
      }
    } else {
      for (const l of layers) {
        parts.push(`<path d="${ridge(r, w, l.base, l.amp, l.steps)} L${w} ${h} L0 ${h} Z" fill="${l.c}"/>`);
      }
      if (motif === "sea") {
        parts.push(`<rect x="0" y="${horizon + h * 0.04}" width="${w}" height="${h}" fill="${mix(p1, p0, 0.5)}"/>`);
        for (let i = 0; i < 26; i++) {
          const y = horizon + h * 0.06 + r() * h * 0.35;
          const x = sunX - 120 + (r() - 0.5) * 300;
          parts.push(`<rect x="${x}" y="${y}" width="${60 + r() * 200}" height="3" fill="${p3}" opacity="${(0.15 + r() * 0.4).toFixed(2)}"/>`);
        }
        if (/lighthouse/i.test(text)) {
          const lx = w * 0.72;
          parts.push(`<polygon points="${lx - 26},${horizon + 10} ${lx + 26},${horizon + 10} ${lx + 14},${horizon - h * 0.22} ${lx - 14},${horizon - h * 0.22}" fill="${mix(p0, "#fff", 0.75)}"/>`);
          parts.push(`<polygon points="${lx},${horizon - h * 0.24} ${lx - w},${horizon - h * 0.34} ${lx - w},${horizon - h * 0.14}" fill="${p3}" opacity="0.12"/>`);
          parts.push(`<circle cx="${lx}" cy="${horizon - h * 0.24}" r="18" fill="${p3}"/>`);
        }
      }
      if (motif === "forest") {
        for (let i = 0; i < 26; i++) {
          const tx = r() * w;
          const tb = horizon + h * (0.1 + r() * 0.25);
          const th = h * (0.12 + r() * 0.16);
          const tw = th * 0.38;
          parts.push(`<polygon points="${tx},${tb - th} ${tx - tw},${tb} ${tx + tw},${tb}" fill="${mix(p0, "#0a1a10", 0.3 + r() * 0.4)}"/>`);
        }
      }
    }
  }

  if (motif === "product") {
    const cx = w / 2;
    const cy = h * 0.55;
    const s = Math.min(w, h) * 0.22;
    parts.push(`<ellipse cx="${cx}" cy="${cy + s * 1.05}" rx="${s * 1.5}" ry="${s * 0.22}" fill="${mix(p0, "#000", 0.4)}" opacity="0.6"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${s * 2.2}" fill="url(#glow)"/>`);
    parts.push(`<rect x="${cx - s * 0.6}" y="${cy - s}" width="${s * 1.2}" height="${s * 2}" rx="${s * 0.35}" fill="${p2}"/>`);
    parts.push(`<rect x="${cx - s * 0.45}" y="${cy - s * 0.2}" width="${s * 0.9}" height="${s * 0.55}" rx="10" fill="${p3}" opacity="0.9"/>`);
    parts.push(`<rect x="${cx - s * 0.5}" y="${cy - s * 0.85}" width="${s * 0.18}" height="${s * 1.6}" rx="${s * 0.09}" fill="#fff" opacity="0.25"/>`);
  }

  figures.slice(0, 3).forEach((color, i) => {
    const n = Math.min(figures.length, 3);
    const fx = w * (n === 1 ? 0.5 : 0.3 + (0.4 / Math.max(1, n - 1)) * i) + (r() - 0.5) * w * 0.05;
    const scale = Math.min(w, h) / 1080;
    const fh = h * (aspect === "16:9" ? 0.42 : 0.3);
    const fy = h * 0.98;
    const headR = 46 * scale * (fh / (h * 0.3));
    const bodyW = headR * 2.6;
    parts.push(
      `<g opacity="0.96"><path d="M${fx - bodyW / 2} ${fy} C${fx - bodyW / 2} ${fy - fh * 0.55} ${fx - bodyW * 0.35} ${fy - fh * 0.72} ${fx} ${fy - fh * 0.72} C${fx + bodyW * 0.35} ${fy - fh * 0.72} ${fx + bodyW / 2} ${fy - fh * 0.55} ${fx + bodyW / 2} ${fy} Z" fill="${mix(p0, "#000", 0.55)}"/>` +
        `<circle cx="${fx}" cy="${fy - fh * 0.72 - headR * 1.05}" r="${headR}" fill="${mix(p0, "#000", 0.55)}"/>` +
        `<path d="M${fx + bodyW * 0.42} ${fy} C${fx + bodyW / 2} ${fy - fh * 0.5} ${fx + bodyW * 0.3} ${fy - fh * 0.7} ${fx} ${fy - fh * 0.72}" stroke="${color}" stroke-width="${5 * scale + 2}" fill="none" opacity="0.9"/>` +
        `<circle cx="${fx}" cy="${fy - fh * 0.72 - headR * 1.05}" r="${headR}" fill="none" stroke="${color}" stroke-width="${4 * scale + 2}" stroke-dasharray="${headR * 2.2} ${headR * 4}" opacity="0.9"/></g>`,
    );
  });

  parts.push(`<rect width="${w}" height="${h}" fill="url(#vig)"/>`);
  parts.push(`<rect width="${w}" height="${h}" filter="url(#grain)" opacity="0.10"/>`);

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice">` +
    `<defs>` +
    `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyTop}"/><stop offset="0.55" stop-color="${skyMid}"/><stop offset="1" stop-color="${skyLow}"/></linearGradient>` +
    `<radialGradient id="glow"><stop offset="0" stop-color="${p3}" stop-opacity="0.55"/><stop offset="1" stop-color="${p3}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="vig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.65"/></radialGradient>` +
    `<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${Math.floor(r() * 100)}"/><feColorMatrix type="saturate" values="0"/></filter>` +
    `</defs>` +
    parts.join("") +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
