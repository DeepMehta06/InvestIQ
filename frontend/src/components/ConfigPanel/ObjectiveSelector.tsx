import { usePortfolioStore } from '@/store/usePortfolioStore';
import { cn } from '@/lib/utils';
import type { OptimizationObjective } from '@/types';

const OBJECTIVES: { value: OptimizationObjective; label: string; description: string }[] = [
  { value: 'max_sharpe', label: 'Maximum Sharpe', description: 'Most return for each unit of risk' },
  { value: 'min_variance', label: 'Minimum variance', description: 'Calmest mix, smallest swings' },
  { value: 'target_return', label: 'Target return', description: 'Least risk that reaches your goal' },
];

/** Radio group for the optimization objective, with the target input when needed. */
export default function ObjectiveSelector() {
  const { objective, targetReturn, setObjective, setTargetReturn } = usePortfolioStore();
  return (
    <div className="flex flex-col gap-1.5">
      <div role="radiogroup" aria-label="Objective" className="flex flex-col gap-1.5">
        {OBJECTIVES.map(({ value, label, description }) => {
          const active = objective === value;
          return (
            <label
              key={value}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 transition-colors duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus',
                active ? 'border-intaglio bg-tint' : 'border-rule bg-plate hover:border-rule-strong',
              )}
            >
              <input
                type="radio"
                name="objective"
                value={value}
                checked={active}
                onChange={() => setObjective(value)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  'mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border',
                  active ? 'border-intaglio' : 'border-rule-strong',
                )}
              >
                {active && <span className="size-2 rounded-full bg-intaglio" />}
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-body font-medium text-ink">{label}</span>
                <span className="text-small text-ink-2">{description}</span>
              </span>
            </label>
          );
        })}
      </div>
      {objective === 'target_return' && (
        <div className="mt-1 flex flex-col gap-1.5">
          <label htmlFor="target-return-input" className="text-small font-medium text-ink">
            Yearly target return (%)
          </label>
          <input
            id="target-return-input"
            type="number"
            inputMode="decimal"
            min={0}
            max={200}
            step={0.5}
            value={targetReturn !== null ? Number((targetReturn * 100).toFixed(2)) : ''}
            onChange={(e) => {
              const v = parseFloat(e.target.value);
              setTargetReturn(Number.isNaN(v) ? null : v / 100);
            }}
            placeholder="15"
            className="field h-9 font-mono"
          />
          <p className="text-small text-ink-2">
            It must lie between the lowest and highest expected return among your assets; the engine
            names the workable range if not.
          </p>
        </div>
      )}
    </div>
  );
}
