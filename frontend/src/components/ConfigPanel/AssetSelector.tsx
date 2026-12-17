import { X } from 'lucide-react';
import TickerSearch from './TickerSearch';
import { ASSET_UNIVERSE } from '@/types';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { cn } from '@/lib/utils';
import type { Asset } from '@/types';

function groupBySector(assets: Asset[]): [string, Asset[]][] {
  const groups = new Map<string, Asset[]>();
  for (const a of assets) groups.set(a.sector, [...(groups.get(a.sector) ?? []), a]);
  return [...groups.entries()];
}

const chip =
  'inline-flex h-7 items-center rounded border font-serial text-small transition-colors duration-150';

/** Quick-pick chips grouped by sector, plus search for any Yahoo Finance listing. */
export default function AssetSelector() {
  const { selectedAssets, customAssets, toggleAsset, removeCustomAsset } = usePortfolioStore();
  const count = selectedAssets.length;
  return (
    <div className="flex flex-col gap-3">
      <TickerSearch />
      {customAssets.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-small text-ink-2">Added by search</p>
          <div className="flex flex-wrap gap-1.5">
            {customAssets.map((asset) => {
              const on = selectedAssets.includes(asset.symbol);
              return (
                <span
                  key={asset.symbol}
                  className={cn(chip, on ? 'border-intaglio bg-tint text-ink' : 'border-rule bg-plate text-ink-2')}
                >
                  <button
                    type="button"
                    onClick={() => toggleAsset(asset.symbol)}
                    aria-pressed={on}
                    title={asset.name}
                    className="h-full pl-2.5 pr-1.5"
                  >
                    {asset.symbol}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeCustomAsset(asset.symbol)}
                    aria-label={`Remove ${asset.symbol}`}
                    className="flex h-full items-center pr-2 text-ink-2 hover:text-loss"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      )}
      {groupBySector(ASSET_UNIVERSE).map(([sector, assets]) => (
        <div key={sector} className="flex flex-col gap-1.5">
          <p className="text-small text-ink-2">{sector}</p>
          <div className="flex flex-wrap gap-1.5">
            {assets.map((asset) => {
              const on = selectedAssets.includes(asset.ticker);
              return (
                <button
                  key={asset.ticker}
                  type="button"
                  onClick={() => toggleAsset(asset.ticker)}
                  aria-pressed={on}
                  title={asset.name}
                  className={cn(
                    chip,
                    'px-2.5',
                    on ? 'border-intaglio bg-tint text-ink' : 'border-rule bg-plate text-ink-2 hover:border-rule-strong hover:text-ink',
                  )}
                >
                  {asset.ticker}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <p className="text-small text-ink-2" aria-live="polite">
        <span className="font-mono text-ink">{count}</span> selected
        {count < 2 && <span className="text-bronze">. Choose at least two.</span>}
      </p>
    </div>
  );
}
