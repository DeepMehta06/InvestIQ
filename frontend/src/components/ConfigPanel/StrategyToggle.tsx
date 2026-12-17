import { BrainCircuit, History, Scale } from 'lucide-react';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { cn } from '@/lib/utils';
import type { OptimizationMethod } from '@/types';

interface StrategyOption {
  /** Backend method id */
  value: OptimizationMethod;
  /** Display name */
  label: string;
  /** What it assumes, in plain words */
  description: string;
  /** Not built yet: shown, never selectable */
  planned?: boolean;
  /** Icon */
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const STRATEGIES: StrategyOption[] = [
  { value: 'historical', label: 'Historical', description: 'Assumes the past repeats', Icon: History },
  { value: 'ml', label: 'ML-Enhanced', description: 'Blends a model forecast with history', Icon: BrainCircuit },
  { value: 'bl', label: 'Black-Litterman', description: 'Blends in your own views', planned: true, Icon: Scale },
];

/** Radio group for the estimation strategy; Black-Litterman is listed as planned. */
export default function StrategyToggle() {
  const { method, setMethod } = usePortfolioStore();
  return (
    <div role="radiogroup" aria-label="Strategy" className="flex flex-col gap-1.5">
      {STRATEGIES.map(({ value, label, description, planned, Icon }) => {
        const active = method === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-disabled={planned}
            disabled={planned}
            onClick={() => !planned && setMethod(value)}
            className={cn(
              'flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors duration-150',
              active ? 'border-intaglio bg-tint' : 'border-rule bg-plate hover:border-rule-strong',
              planned && 'cursor-not-allowed border-dashed bg-transparent opacity-70 hover:border-rule',
            )}
          >
            <Icon className={cn('size-4 shrink-0', active ? 'text-intaglio' : 'text-ink-2')} strokeWidth={1.6} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-body font-medium text-ink">{label}</span>
              <span className="text-small text-ink-2">{description}</span>
            </span>
            {planned && <span className="shrink-0 text-small text-ink-2">Planned</span>}
          </button>
        );
      })}
    </div>
  );
}
