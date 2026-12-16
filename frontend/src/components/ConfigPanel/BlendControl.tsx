import { usePortfolioStore } from '../../store/usePortfolioStore';

/**
 * Slider that sets how much weight the ML forecast gets against the cautious
 * historical estimate when the ML strategy is selected.
 */
export default function BlendControl() {
  const { mlBlend, setMlBlend } = usePortfolioStore();
  const modelShare = Math.round(mlBlend * 100);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor="ml-blend" className="text-small text-secondary">
          Trust in the model
        </label>
        <span className="font-mono text-body text-primary">{modelShare}%</span>
      </div>
      <input
        id="ml-blend"
        type="range"
        min={0}
        max={100}
        step={5}
        value={modelShare}
        onChange={(e) => setMlBlend(Number(e.target.value) / 100)}
        className="w-full cursor-pointer accent-accent focus:outline-none focus-visible:ring-1 focus-visible:ring-accent"
      />
      <div className="flex justify-between text-small text-secondary">
        <span>Past averages only</span>
        <span>Model only</span>
      </div>
      <p className="text-small text-secondary">
        Each stock's expected return will be{' '}
        <span className="font-mono text-primary">{100 - modelShare}%</span> past average and{' '}
        <span className="font-mono text-primary">{modelShare}%</span> model forecast. The model needs
        at least 3 years of dates to learn from.
      </p>
    </div>
  );
}
