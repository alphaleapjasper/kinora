/**
 * Flat poster illustrations for the landing page, drawn as inline SVG (no images to load).
 * One shared style: thick #111 outlines, flat fills, no gradients or glow.
 * Every figure stands on the bottom of its viewBox so it sits on the slide's floor line.
 */

const INK = "#111111";

type Pose = "shout" | "point" | "wave" | "thumbs";

/** The Director: a clapperboard with a beret. Kinora's recurring character. */
export function Director({ pose = "wave", className, title }: { pose?: Pose; className?: string; title?: string }) {
  const stripes = (y0: number, y1: number) =>
    [0, 1, 2, 3, 4].map((i) => <polygon key={`${y0}-${i}`} points={`${58 + i * 28},${y0} ${72 + i * 28},${y0} ${62 + i * 28},${y1} ${48 + i * 28},${y1}`} fill={INK} />);
  return (
    <svg viewBox="0 0 260 300" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {/* legs and shoes */}
      <path d="M95 214 L88 284 M155 214 L162 284" stroke={INK} strokeWidth="11" strokeLinecap="round" fill="none" />
      <ellipse cx="80" cy="289" rx="22" ry="10" fill="#fff" stroke={INK} strokeWidth="5" />
      <ellipse cx="170" cy="289" rx="22" ry="10" fill="#fff" stroke={INK} strokeWidth="5" />

      {/* left arm: hand on hip */}
      <path d="M50 150 L26 176 L50 198" stroke={INK} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />

      {/* right arm by pose */}
      {pose === "shout" && (
        <g>
          <path d="M190 150 L218 128" stroke={INK} strokeWidth="11" strokeLinecap="round" fill="none" />
          <polygon points="210,118 226,112 256,82 256,150 226,134 210,132" fill="#FFD60A" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        </g>
      )}
      {pose === "point" && (
        <g>
          <path d="M190 150 L246 104" stroke={INK} strokeWidth="11" strokeLinecap="round" fill="none" />
          <circle cx="248" cy="102" r="9" fill="#fff" stroke={INK} strokeWidth="5" />
        </g>
      )}
      {pose === "wave" && (
        <g>
          <path d="M190 150 L214 92" stroke={INK} strokeWidth="11" strokeLinecap="round" fill="none" />
          <circle cx="216" cy="84" r="11" fill="#fff" stroke={INK} strokeWidth="5" />
          <path d="M234 66 l10 -8 M238 84 l13 0 M196 64 l-6 -10" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {pose === "thumbs" && (
        <g>
          <path d="M190 150 L222 150" stroke={INK} strokeWidth="11" strokeLinecap="round" fill="none" />
          <rect x="218" y="136" width="24" height="26" fill="#fff" stroke={INK} strokeWidth="5" />
          <rect x="222" y="112" width="11" height="26" fill="#fff" stroke={INK} strokeWidth="5" />
        </g>
      )}

      {/* body: the slate */}
      <rect x="50" y="112" width="140" height="104" fill={INK} />
      {/* fixed striped bar */}
      <rect x="50" y="92" width="140" height="22" fill="#fff" stroke={INK} strokeWidth="5" />
      {stripes(94, 112)}
      {/* open clapper stick, hinged at the left */}
      <g transform="rotate(-16 50 92)">
        <rect x="50" y="68" width="140" height="22" fill="#fff" stroke={INK} strokeWidth="5" />
        {stripes(70, 88)}
        {/* beret */}
        <ellipse cx="150" cy="62" rx="40" ry="13" fill="#D9143A" stroke={INK} strokeWidth="5" />
        <rect x="146" y="40" width="8" height="12" fill={INK} />
      </g>

      {/* face */}
      <circle cx="96" cy="148" r="15" fill="#fff" />
      <circle cx="144" cy="148" r="15" fill="#fff" />
      <circle cx={pose === "point" ? 103 : 100} cy="150" r="6.5" fill={INK} />
      <circle cx={pose === "point" ? 151 : 148} cy="150" r="6.5" fill={INK} />
      {pose === "shout" ? (
        <ellipse cx="120" cy="188" rx="14" ry="11" fill="#fff" />
      ) : (
        <path d="M98 182 Q120 202 142 182" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" />
      )}
    </svg>
  );
}

/** The hero's star: a croissant in sunglasses holding up a trophy. */
export function Croissant({ className }: { className?: string }) {
  const crust = "#F7B955";
  const fold = "#B8621A";
  return (
    <svg viewBox="0 0 520 380" className={className} aria-hidden>
      {/* legs and shoes */}
      <path d="M225 268 L218 352 M295 268 L302 352" stroke={INK} strokeWidth="12" strokeLinecap="round" fill="none" />
      <ellipse cx="208" cy="366" rx="28" ry="12" fill="#fff" stroke={INK} strokeWidth="6" />
      <ellipse cx="312" cy="366" rx="28" ry="12" fill="#fff" stroke={INK} strokeWidth="6" />

      {/* left arm waving */}
      <path d="M150 214 L96 150" stroke={INK} strokeWidth="12" strokeLinecap="round" fill="none" />
      <circle cx="90" cy="142" r="14" fill="#fff" stroke={INK} strokeWidth="6" />

      {/* right arm with trophy */}
      <path d="M370 210 L426 132" stroke={INK} strokeWidth="12" strokeLinecap="round" fill="none" />
      <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
        <path d="M398 40 L458 40 L452 86 Q428 106 404 86 Z" fill="#FFD60A" />
        <path d="M398 50 Q378 52 384 70 Q390 82 402 80 M458 50 Q478 52 472 70 Q466 82 454 80" fill="none" />
        <rect x="420" y="98" width="16" height="22" fill="#FFD60A" />
        <rect x="406" y="118" width="44" height="14" fill={INK} />
      </g>

      {/* the croissant: five lobes, outer first so the middle sits on top */}
      <g stroke={INK} strokeWidth="7" strokeLinejoin="round">
        <ellipse cx="96" cy="262" rx="62" ry="46" transform="rotate(-38 96 262)" fill={crust} />
        <ellipse cx="424" cy="262" rx="62" ry="46" transform="rotate(38 424 262)" fill={crust} />
        <ellipse cx="170" cy="206" rx="80" ry="70" transform="rotate(-18 170 206)" fill={crust} />
        <ellipse cx="350" cy="206" rx="80" ry="70" transform="rotate(18 350 206)" fill={crust} />
        <ellipse cx="260" cy="182" rx="96" ry="92" fill={crust} />
      </g>
      {/* folds */}
      <g stroke={fold} strokeWidth="6" strokeLinecap="round" fill="none">
        <path d="M70 236 Q92 262 84 292" />
        <path d="M450 236 Q428 262 436 292" />
        <path d="M128 160 Q150 206 132 254" />
        <path d="M392 160 Q370 206 388 254" />
      </g>

      {/* sunglasses and grin */}
      <g fill={INK}>
        <rect x="200" y="150" width="50" height="32" />
        <rect x="270" y="150" width="50" height="32" />
        <rect x="246" y="156" width="28" height="7" />
      </g>
      <rect x="208" y="156" width="14" height="6" fill="#fff" />
      <rect x="278" y="156" width="14" height="6" fill="#fff" />
      <path d="M224 214 Q260 244 296 214" stroke={INK} strokeWidth="8" strokeLinecap="round" fill="#fff" />
    </svg>
  );
}

/** Three robots that were meant to be the same character: what drift looks like in other tools. */
export function DriftedBots({ className }: { className?: string }) {
  const bot = (x: number, head: React.ReactNode, eye: string, body: string, key: string) => (
    <g key={key} transform={`translate(${x} 0)`} stroke={INK} strokeWidth="6" strokeLinejoin="round">
      <path d="M60 200 L54 262 M100 200 L106 262" strokeLinecap="round" fill="none" strokeWidth="9" />
      <rect x="30" y="130" width="100" height="76" fill={body} />
      {head}
      <circle cx="64" cy="88" r="9" fill={eye} />
      <circle cx="96" cy="88" r="9" fill={eye} />
    </g>
  );
  return (
    <svg viewBox="0 0 480 270" className={className} aria-hidden>
      {bot(0, <rect x="34" y="54" width="92" height="70" fill="#FFD60A" />, INK, "#14B8E6", "a")}
      {bot(160, <circle cx="80" cy="90" r="46" fill="#FF4FA3" />, "#fff", "#B8F23A", "b")}
      {bot(320, <polygon points="80,36 134,124 26,124" fill="#FF5B1F" />, INK, "#fff", "c")}
    </svg>
  );
}

/** Pip, locked in the Story Bible: the same robot in every shot. */
export function PipBot({ className, mood = "plain" }: { className?: string; mood?: "plain" | "key" | "door" | "wave" }) {
  return (
    <svg viewBox="0 0 160 270" className={className} aria-hidden>
      <g stroke={INK} strokeWidth="6" strokeLinejoin="round">
        <path d="M60 200 L54 262 M100 200 L106 262" strokeLinecap="round" fill="none" strokeWidth="9" />
        <rect x="30" y="130" width="100" height="76" fill="#FF9E5E" />
        <rect x="34" y="54" width="92" height="70" fill="#FFF3DC" />
        <path d="M80 54 L80 30" strokeWidth="5" />
        <circle cx="80" cy="26" r="8" fill="#D9143A" />
        <circle cx="64" cy="88" r="9" fill={INK} />
        <circle cx="96" cy="88" r="9" fill={INK} />
        <path d="M66 108 Q80 118 94 108" fill="none" strokeLinecap="round" />
        {mood === "key" && <path d="M130 150 L152 132 M146 126 a8 8 0 1 0 12 12" fill="none" strokeLinecap="round" />}
        {mood === "wave" && <path d="M130 150 L150 112" strokeLinecap="round" strokeWidth="9" />}
        {mood === "door" && <rect x="138" y="120" width="18" height="86" fill="#6A2BE8" />}
      </g>
    </svg>
  );
}
