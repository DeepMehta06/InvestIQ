import { useMemo } from 'react';
import { buildRosette } from '@/lib/guilloche';
import { cn } from '@/lib/utils';

interface SealProps {
  /** Ticker-to-weight map that generates the rosette */
  weights: Record<string, number>;
  /** 'full' for hero and report seals, 'mini' for list icons */
  detail?: 'full' | 'mini';
  /** Draw the strokes in one after another (skipped under reduced motion) */
  animate?: boolean;
  /** Accessible description; omit for decorative use */
  label?: string;
  /** Extra classes, typically a size */
  className?: string;
}

/**
 * The portfolio's guilloche seal: an engraved rosette computed from its
 * weights, so every allocation has its own recognisable mark.
 */
export default function Seal({ weights, detail = 'full', animate = false, label, className }: SealProps) {
  const size = 400;
  const key = JSON.stringify(weights);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rosette = useMemo(() => buildRosette(weights, size, detail), [key, detail]);
  const strokeOuter = detail === 'full' ? 0.55 : 1.4;
  const strokeInner = detail === 'full' ? 0.5 : 1.2;

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('seal', animate && 'seal-animate', className)}
    >
      <g fill="none" className="text-engraving" stroke="currentColor" strokeWidth={strokeOuter}>
        {rosette.outer.paths.map((d, i) => (
          <path key={`o${i}`} d={d} pathLength={1} style={{ ['--i' as string]: i }} />
        ))}
      </g>
      <g fill="none" className="text-intaglio" stroke="currentColor" strokeWidth={strokeInner}>
        {rosette.inner.paths.map((d, i) => (
          <path key={`i${i}`} d={d} pathLength={1} style={{ ['--i' as string]: i + 6 }} />
        ))}
      </g>
      {detail === 'full' && (
        <g fill="none" className="text-engraving" stroke="currentColor">
          <circle cx={size / 2} cy={size / 2} r={size * 0.495} strokeWidth={0.8} />
          <circle cx={size / 2} cy={size / 2} r={size * 0.478} strokeWidth={0.4} />
        </g>
      )}
    </svg>
  );
}
