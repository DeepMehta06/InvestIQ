import { X } from 'lucide-react';
import { ASSET_UNIVERSE } from '../../types';
import TickerSearch from './TickerSearch';
import { usePortfolioStore } from '../../store/usePortfolioStore';
import type { Asset } from '../../types';

/** Static Tailwind classes per sector; mirrors SECTOR_COLORS in types. */
const SECTOR_TEXT_CLASS: Record<Asset['sector'], string> = {
  Technology: 'text-[#6366F1]',
  Finance: 'text-[#3B82F6]',
  Healthcare: 'text-[#10B981]',
  Consumer: 'text-[#F59E0B]',
  Energy: 'text-[#EF4444]',
};

/** Groups the asset universe by sector for display. */
function groupBySector(assets: Asset[]): Record<string, Asset[]> {
  return assets.reduce<Record<string, Asset[]>>((acc, asset) => {
    if (!acc[asset.sector]) acc[asset.sector] = [];
    acc[asset.sector].push(asset);
    return acc;
  }, {});
}

/**
 * Asset selector rendered as a chip grid grouped by sector.
 * Chips toggle the asset in/out of selectedAssets in the Zustand store.
 */
export default function AssetSelector() {
  const { selectedAssets, customAssets, toggleAsset, removeCustomAsset } = usePortfolioStore();
  const grouped = groupBySector(ASSET_UNIVERSE);

  return (
    <div className="flex flex-col gap-3">
      <TickerSearch />
      {customAssets.length > 0 && (
        <div>
          <p className="text-small font-semibold mb-1.5 uppercase tracking-wider text-secondary">
            Added
          </p>
          <div className="flex flex-wrap gap-1.5">
            {customAssets.map((asset) => {
              const isSelected = selectedAssets.includes(asset.symbol);
              return (
                <span
                  key={asset.symbol}
                  className={`inline-flex items-center rounded-md border text-small font-mono font-medium transition-colors duration-150 ${
                    isSelected
                      ? 'bg-accent-dim border-accent text-accent'
                      : 'bg-surface-raised border-border text-secondary hover:border-secondary hover:text-primary'
                  }`}
                >
                  <button
                    id={`asset-chip-${asset.symbol}`}
                    onClick={() => toggleAsset(asset.symbol)}
                    title={asset.name}
                    aria-pressed={isSelected}
                    className="pl-2.5 pr-1.5 py-1 cursor-pointer"
                  >
                    {asset.symbol}
                  </button>
                  <button
                    onClick={() => removeCustomAsset(asset.symbol)}
                    aria-label={`Remove ${asset.symbol}`}
                    className="pr-2 py-1 cursor-pointer opacity-70 hover:opacity-100"
                  >
                    <X size={12} />
                  </button>
                </span>
              );
            })}
          </div>
        </div>
      )}
      {Object.entries(grouped).map(([sector, assets]) => (
        <div key={sector}>
          <p
            className={`text-small font-semibold mb-1.5 uppercase tracking-wider ${SECTOR_TEXT_CLASS[sector as Asset['sector']]}`}
          >
            {sector}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {assets.map((asset) => {
              const isSelected = selectedAssets.includes(asset.ticker);
              return (
                <button
                  key={asset.ticker}
                  id={`asset-chip-${asset.ticker}`}
                  onClick={() => toggleAsset(asset.ticker)}
                  title={asset.name}
                  className={`
                    px-2.5 py-1 rounded-md text-small font-mono font-medium
                    border transition-all duration-150 cursor-pointer
                    ${
                      isSelected
                        ? 'bg-accent-dim border-accent text-accent'
                        : 'bg-surface-raised border-border text-secondary hover:border-secondary hover:text-primary'
                    }
                  `}
                >
                  {asset.ticker}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <p className="text-small text-muted">
        <span className="font-mono">{selectedAssets.length}</span> selected
        {selectedAssets.length < 2 && (
          <span className="text-warning ml-1">— select at least 2</span>
        )}
      </p>
    </div>
  );
}
