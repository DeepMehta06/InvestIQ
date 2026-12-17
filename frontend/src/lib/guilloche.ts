/**
 * Guilloche rosettes generated from portfolio weights.
 *
 * Each asset contributes one sinusoidal harmonic to the radius of a closed
 * curve; its weight sets the harmonic's amplitude and its ticker sets the
 * phase. Many copies of the curve, each phase-shifted, give the engraved line
 * family. The same weights always draw the same seal.
 */

export interface RosetteRing {
  /** SVG path data for every stroke in the ring */
  paths: string[];
}

/** FNV-1a hash, used for stable phases and serial numbers. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

interface RingSpec {
  base: number;
  depth: number;
  strokes: number;
  points: number;
  freqOffset: number;
  twist: number;
}

function ring(entries: [string, number][], spec: RingSpec, size: number): RosetteRing {
  const c = size / 2;
  const total = entries.reduce((s, [, w]) => s + w, 0) || 1;
  const harmonics = entries.map(([ticker, w], i) => ({
    k: spec.freqOffset + 2 * i + (hashString(ticker) % 3),
    amp: (w / total) * spec.depth,
    phase: ((hashString(ticker) % 1000) / 1000) * Math.PI * 2,
  }));
  const paths: string[] = [];
  for (let j = 0; j < spec.strokes; j++) {
    const shift = (j / spec.strokes) * Math.PI * 2;
    let d = '';
    for (let p = 0; p <= spec.points; p++) {
      const t = (p / spec.points) * Math.PI * 2;
      let r = spec.base;
      for (const h of harmonics) r += h.amp * Math.sin(h.k * t + h.phase + shift * (1 + spec.twist));
      const x = c + r * c * Math.cos(t);
      const y = c + r * c * Math.sin(t);
      d += `${p === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
    }
    paths.push(`${d}Z`);
  }
  return { paths };
}

/**
 * Build the two engraved rings of a seal.
 *
 * @param weights - Ticker to weight; zero weights are ignored.
 * @param size - Width and height of the square viewBox.
 * @param detail - 'full' for heroes and reports, 'mini' for list icons.
 */
export function buildRosette(
  weights: Record<string, number>,
  size: number,
  detail: 'full' | 'mini' = 'full',
): { outer: RosetteRing; inner: RosetteRing } {
  const entries = Object.entries(weights)
    .filter(([, w]) => w > 0.0005)
    .sort(([a], [b]) => a.localeCompare(b));
  const safe: [string, number][] = entries.length ? entries : [['IQ', 1]];
  const full = detail === 'full';
  return {
    outer: ring(
      safe,
      { base: 0.8, depth: 0.16, strokes: full ? 44 : 14, points: full ? 540 : 180, freqOffset: 7, twist: 0 },
      size,
    ),
    inner: ring(
      safe,
      { base: 0.42, depth: 0.12, strokes: full ? 30 : 10, points: full ? 360 : 120, freqOffset: 3, twist: 1 },
      size,
    ),
  };
}

/** A short serial derived from the weights, e.g. "IQ 4F2A 91C0". */
export function serialFor(seed: string): string {
  const a = hashString(seed).toString(16).toUpperCase().padStart(8, '0');
  const b = hashString(`${seed}|iq`).toString(16).toUpperCase().padStart(8, '0');
  return `IQ ${a.slice(0, 4)} ${b.slice(0, 4)}`;
}

/** Stable seed string for a set of weights. */
export function weightsSeed(weights: Record<string, number>): string {
  return Object.entries(weights)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([t, w]) => `${t}:${w.toFixed(4)}`)
    .join('|');
}
