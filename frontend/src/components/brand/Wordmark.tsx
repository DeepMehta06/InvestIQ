import { cn } from '@/lib/utils';
import Seal from './Seal';

const MARK_WEIGHTS = { I: 0.34, N: 0.22, V: 0.18, Q: 0.26 };

interface WordmarkProps {
  /** Show only the seal mark, for collapsed navigation */
  compact?: boolean;
  /** Extra classes */
  className?: string;
}

/** InvestIQ logotype: a small fixed seal beside the engraved name. */
export default function Wordmark({ compact = false, className }: WordmarkProps) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-ink', className)}>
      <Seal weights={MARK_WEIGHTS} detail="mini" className="size-7 shrink-0" />
      {!compact && (
        <span className="font-display text-[1.35rem] font-semibold leading-none tracking-[-0.01em]">
          InvestIQ
        </span>
      )}
      <span className="sr-only">InvestIQ</span>
    </span>
  );
}
