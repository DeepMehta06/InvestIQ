import { useId, useMemo, useRef, useState } from 'react';
import { Check, Loader2, Search } from 'lucide-react';
import { usePortfolioStore } from '../../store/usePortfolioStore';
import { useTickerSearch } from '../../hooks/useTickerSearch';
import type { SearchResult } from '../../types';

const TICKER_PATTERN = /^[A-Za-z0-9.^&-]{1,20}$/;

/**
 * Combobox that finds any stock or ETF on Yahoo Finance by company name or
 * ticker, for example "reliance" or "TCS.NS", and adds it to the portfolio.
 * Supports arrow keys, Enter, and Escape. Falls back to adding the typed text
 * as an exact ticker when no listed result matches it.
 */
export default function TickerSearch() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const { selectedAssets, addCustomAsset } = usePortfolioStore();
  const { results, status, error } = useTickerSearch(query);

  const typed = query.trim().toUpperCase();
  const options = useMemo<SearchResult[]>(() => {
    const hasExact = results.some((r) => r.symbol.toUpperCase() === typed);
    const canUseTyped =
      status === 'success' &&
      !hasExact &&
      TICKER_PATTERN.test(typed) &&
      (results.length === 0 || /[.^&-]/.test(typed));
    return canUseTyped
      ? [
          ...results,
          { symbol: typed, name: `Use "${typed}" as typed`, exchange: '', type: 'TYPED' },
        ]
      : results;
  }, [results, typed, status]);

  const choose = (option: SearchResult) => {
    addCustomAsset(option);
    setQuery('');
    setOpen(false);
    setActiveIndex(0);
    inputRef.current?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((i) => Math.min(i + 1, Math.max(options.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (event.key === 'Enter' && open && options[activeIndex]) {
      event.preventDefault();
      choose(options[activeIndex]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  const showPanel = open && query.trim().length > 0;
  const emptyMessage =
    status === 'success' && options.length === 0
      ? `No stocks or ETFs match "${query.trim()}". Try the company name, or an exact Yahoo ticker such as TCS.NS.`
      : null;

  return (
    <div className="relative">
      <label htmlFor="ticker-search" className="sr-only">
        Search stocks and ETFs
      </label>
      <div className="relative">
        <Search
          size={14}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-secondary pointer-events-none"
        />
        <input
          ref={inputRef}
          id="ticker-search"
          type="text"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            showPanel && options[activeIndex] ? `${listId}-${activeIndex}` : undefined
          }
          autoComplete="off"
          spellCheck={false}
          value={query}
          placeholder="Search any stock, e.g. Reliance or TCS.NS"
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="w-full bg-surface border border-border rounded-md pl-8 pr-8 py-1.5 text-small text-primary
            placeholder:text-secondary focus:outline-none focus-visible:border-accent focus-visible:ring-1 focus-visible:ring-accent
            transition-colors duration-150"
        />
        {status === 'loading' && (
          <Loader2
            size={14}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-secondary animate-spin"
          />
        )}
      </div>

      {showPanel && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Matching stocks and ETFs"
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-20 mt-1 w-full max-h-64 overflow-y-auto bg-surface-raised border border-border rounded-md py-1"
        >
          {status === 'loading' && options.length === 0 && (
            <li className="px-3 py-2 text-small text-secondary">Searching…</li>
          )}
          {status === 'error' && <li className="px-3 py-2 text-small text-negative">{error}</li>}
          {emptyMessage && <li className="px-3 py-2 text-small text-secondary">{emptyMessage}</li>}
          {options.map((option, index) => {
            const added = selectedAssets.includes(option.symbol);
            return (
              <li
                key={`${option.symbol}-${option.type}`}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(option)}
                className={`flex items-center gap-3 px-3 py-2 cursor-pointer ${
                  index === activeIndex ? 'bg-accent-dim' : ''
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-mono text-small text-primary truncate">
                      {option.symbol}
                    </span>
                    {option.exchange && (
                      <span className="font-mono text-small text-secondary flex-shrink-0">
                        {option.exchange}
                      </span>
                    )}
                  </div>
                  <div className="text-small text-secondary truncate">{option.name}</div>
                </div>
                {added && (
                  <Check
                    size={14}
                    className="text-positive flex-shrink-0"
                    aria-label="Already selected"
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
