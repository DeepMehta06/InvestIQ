import { cn } from '@/lib/utils';

const LINE =
  'INVESTIQ MEAN VARIANCE PORTFOLIO RESEARCH EXPECTED RETURN VOLATILITY COVARIANCE SHARPE SORTINO DRAWDOWN VALUE AT RISK EXPECTED SHORTFALL EFFICIENT FRONTIER WALK FORWARD OUT OF SAMPLE ';

interface MicroprintProps {
  /** Extra classes */
  className?: string;
}

/**
 * A security-print rule made of tiny repeated lettering. Drawn as SVG and
 * clipped to its box, so it never widens the layout. Purely decorative.
 */
export default function Microprint({ className }: MicroprintProps) {
  return (
    <svg aria-hidden focusable="false" className={cn('microprint h-[9px] w-full border-y border-rule', className)}>
      <text
        x="0"
        y="6.5"
        fill="currentColor"
        fontSize="5.5"
        letterSpacing="0.44"
        fontFamily='"Azeret Mono Variable", ui-monospace, monospace'
      >
        {LINE.repeat(6)}
      </text>
    </svg>
  );
}
