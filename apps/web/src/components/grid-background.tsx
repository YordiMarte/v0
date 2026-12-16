// Positions as a percentage of the width, measured from the reference image.
const COLUMNS = [6.4, 33.4, 50, 66.6, 93.6] as const;
const MARKERS = [6.4, 50, 93.6] as const;
// Distance in pixels from the top to the horizontal line.
const TOP = 88;

/** A small "+" centered on a grid intersection. */
function Plus({ left }: { left: number }) {
  return (
    <span
      className="absolute size-3 -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${left}%`, top: TOP }}
    >
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/70" />
      <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/70" />
    </span>
  );
}

/**
 * Decorative grid with markers and a roof-shaped pair of diagonals.
 * Everything fades out toward the bottom so it never competes with content.
 */
export function GridBackground() {
  const fade = "linear-gradient(to bottom, black, black 35%, transparent 85%)";

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
      style={{ maskImage: fade, WebkitMaskImage: fade }}
    >
      {COLUMNS.map((left) => (
        <span
          key={left}
          className="absolute inset-y-0 w-px bg-white/15"
          style={{ left: `${left}%` }}
        />
      ))}

      <span className="absolute inset-x-0 h-px bg-white/15" style={{ top: TOP }} />

      {MARKERS.map((left) => (
        <Plus key={left} left={left} />
      ))}

      <svg
        width="240"
        height="260"
        viewBox="0 0 240 260"
        fill="none"
        stroke="currentColor"
        className="absolute left-1/2 -translate-x-1/2 text-white/20"
        style={{ top: TOP }}
      >
        <line x1="120" y1="0" x2="0" y2="260" />
        <line x1="120" y1="0" x2="240" y2="260" />
      </svg>
    </div>
  );
}