import { Play, Loader2 } from 'lucide-react';
import { usePortfolioStore } from '../../store/usePortfolioStore';
import { useOptimize } from '../../hooks/useOptimize';
import AssetSelector from './AssetSelector';
import StrategyToggle from './StrategyToggle';
import ObjectiveSelector from './ObjectiveSelector';
import BLViewsTable from './BLViewsTable';
import BlendControl from './BlendControl';
import InfoTip from '../common/InfoTip';

interface SectionHeadingProps {
  /** Heading text rendered next to the divider line */
  children: React.ReactNode;
  /** Accessible name for the help button; omit to hide the help button */
  helpLabel?: string;
  /** Plain-language explanation of what this section controls */
  help?: React.ReactNode;
}

/** Section heading with divider line used inside the config panel. */
function SectionHeading({ children, helpLabel, help }: SectionHeadingProps) {
  return (
    <div className="relative flex items-center gap-2 mb-2">
      <span className="text-small text-secondary font-semibold uppercase tracking-widest whitespace-nowrap">
        {children}
      </span>
      {help && helpLabel && (
        <InfoTip label={helpLabel} fullWidth>
          {help}
        </InfoTip>
      )}
      <div className="flex-1 h-px bg-border" />
    </div>
  );
}

/**
 * Left-panel configuration form. Contains:
 * - Date range pickers
 * - Strategy toggle (Historical / ML / BL)
 * - Objective selector (Max Sharpe / Min Variance / Target Return)
 * - Asset selector chip grid
 * - Model blend slider (conditional on method === 'ml')
 * - BL Views table (conditional on method === 'bl')
 * - Optimize button
 */
export default function ConfigPanel() {
  const { startDate, endDate, method, selectedAssets, loadingState, setStartDate, setEndDate } =
    usePortfolioStore();

  const { runOptimization } = useOptimize();
  const isLoading = loadingState === 'loading';
  const canOptimize = selectedAssets.length >= 2 && !isLoading;

  return (
    <div className="flex flex-col gap-5 p-4">
      {/* ── Date range ───────────────────────────────────────────── */}
      <section>
        <SectionHeading
          helpLabel="What is the date range?"
          help="The stretch of past history the engine studies. It looks at how each stock's price moved day by day between these two dates. A longer range gives more evidence, but older history may not describe today. At least one year is needed, and the ML-Enhanced strategy needs at least three."
        >
          Date Range
        </SectionHeading>
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <label htmlFor="start-date" className="text-small text-muted w-10 flex-shrink-0">
              From
            </label>
            <input
              id="start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="flex-1 bg-surface border border-border rounded-md px-2.5 py-1.5 text-small font-mono text-primary
                focus:outline-none focus:border-accent transition-colors duration-150"
            />
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="end-date" className="text-small text-muted w-10 flex-shrink-0">
              To
            </label>
            <input
              id="end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="flex-1 bg-surface border border-border rounded-md px-2.5 py-1.5 text-small font-mono text-primary
                focus:outline-none focus:border-accent transition-colors duration-150"
            />
          </div>
        </div>
      </section>

      {/* ── Strategy ─────────────────────────────────────────────── */}
      <section>
        <SectionHeading
          helpLabel="What is a strategy?"
          help="How the engine forms an opinion about each stock's future return. Historical assumes the past repeats. ML-Enhanced trains a model on past price patterns to forecast next month, then mixes that forecast with the historical estimate. It is not guaranteed to do better, and the results show how well it did on data it had not seen. Black-Litterman arrives in a later phase."
        >
          Strategy
        </SectionHeading>
        <StrategyToggle />
      </section>

      {/* ── Objective ────────────────────────────────────────────── */}
      <section>
        <SectionHeading
          helpLabel="What is an objective?"
          help="What counts as the best portfolio. The engine tries every way of splitting your money across the chosen stocks and returns the split that does best on this goal."
        >
          Objective
        </SectionHeading>
        <ObjectiveSelector />
      </section>

      {/* ── ML blend (conditional) ───────────────────────────────── */}
      {method === 'ml' && (
        <section>
          <SectionHeading
            helpLabel="What does trust in the model mean?"
            help="The model's forecast is noisy, so it is mixed with the cautious historical estimate rather than used alone. At 50% each stock's expected return is half past average and half model forecast. Lower it to lean on history, raise it to lean on the model."
          >
            Model Blend
          </SectionHeading>
          <BlendControl />
        </section>
      )}

      {/* ── BL Views (conditional) ───────────────────────────────── */}
      {method === 'bl' && (
        <section>
          <SectionHeading
            helpLabel="What are views?"
            help="Your own opinions, one per row. For example: NVDA will return 25% a year, and you are 70% sure. The engine blends them with the market's neutral starting point. A more confident view moves the result further."
          >
            BL Views
          </SectionHeading>
          <BLViewsTable />
        </section>
      )}

      {/* ── Assets ───────────────────────────────────────────────── */}
      <section>
        <SectionHeading
          helpLabel="What are assets?"
          help="The stocks and ETFs to split your money across. Pick at least two. Search finds any Yahoo Finance listing. Indian stocks end in .NS (NSE) or .BO (BSE), for example TCS.NS."
        >
          Assets
        </SectionHeading>
        <AssetSelector />
      </section>

      {/* ── Optimize button ──────────────────────────────────────── */}
      <button
        id="optimize-button"
        onClick={runOptimization}
        disabled={!canOptimize}
        title={selectedAssets.length < 2 ? 'Select at least 2 assets' : ''}
        className={`
          flex items-center justify-center gap-2 w-full py-3 rounded-xl font-semibold text-body
          transition-all duration-200
          ${
            canOptimize
              ? 'bg-accent text-white hover:bg-blue-500 active:scale-95 shadow-lg shadow-accent/20'
              : 'bg-surface-raised text-muted border border-border cursor-not-allowed'
          }
        `}
      >
        {isLoading ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            {method === 'ml' ? 'Training model…' : 'Optimizing…'}
          </>
        ) : (
          <>
            <Play size={16} />
            Optimize
          </>
        )}
      </button>
    </div>
  );
}
