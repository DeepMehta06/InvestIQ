import { Slider } from '@/components/ui/slider';
import { usePortfolioStore } from '@/store/usePortfolioStore';

/** Weight on the ML forecast against the cautious historical estimate. */
export default function BlendControl() {
  const { mlBlend, setMlBlend } = usePortfolioStore();
  const modelShare = Math.round(mlBlend * 100);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span id="ml-blend-label" className="text-small font-medium text-ink">
          Weight on the model, b
        </span>
        <span className="font-mono text-body text-ink">{modelShare}%</span>
      </div>
      <Slider
        aria-labelledby="ml-blend-label"
        aria-label="Weight on the model forecast"
        min={0}
        max={100}
        step={5}
        value={[modelShare]}
        onValueChange={([v]) => setMlBlend(v / 100)}
      />
      <div className="flex justify-between text-small text-ink-2">
        <span>History only</span>
        <span>Model only</span>
      </div>
      <p className="text-small text-ink-2">
        Each expected return becomes <span className="font-mono text-ink">{100 - modelShare}%</span> shrinkage
        estimate plus <span className="font-mono text-ink">{modelShare}%</span> model forecast. Needs at
        least three years of history.
      </p>
    </div>
  );
}
