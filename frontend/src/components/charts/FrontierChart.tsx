import { useMemo } from 'react';
import {
  CartesianGrid,
  Customized,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { axisTick, prefersReducedMotion, useChartTheme } from './useChartTheme';
import { pct, ratio } from '@/utils/format';
import type { AssetDetail, FrontierPoint, RiskMetrics } from '@/types';

export interface FrontierDatum {
  vol: number;
  ret: number;
  sharpe: number;
  kind: 'frontier' | 'asset' | 'max_sharpe' | 'min_variance' | 'portfolio';
  label: string;
  index?: number;
  weights?: Record<string, number>;
}

type Scale = (v: number) => number;

interface LayerProps {
  xAxisMap?: Record<string, { scale: Scale }>;
  yAxisMap?: Record<string, { scale: Scale }>;
  offset?: { left: number; top: number; width: number; height: number };
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Places asset labels in pixel space: tries eight positions around each
 * marker, rejecting any that overlap another label, a marker, the frontier
 * line or the plot edge; falls back to a short leader line.
 */
function makeLabelLayer(assets: FrontierDatum[], obstacles: FrontierDatum[], curve: FrontierDatum[], color: string, font: string) {
  return function LabelLayer(props: LayerProps) {
    const xs = props.xAxisMap ? Object.values(props.xAxisMap)[0]?.scale : undefined;
    const ys = props.yAxisMap ? Object.values(props.yAxisMap)[0]?.scale : undefined;
    const area = props.offset;
    if (!xs || !ys || !area) return null;
    const markerBoxes: Box[] = [...assets, ...obstacles].map((p) => ({ x: xs(p.vol) - 7, y: ys(p.ret) - 7, w: 14, h: 14 }));
    const curvePts = curve.map((p) => ({ x: xs(p.vol), y: ys(p.ret) }));
    const hitsCurve = (b: Box) => curvePts.some((q) => q.x >= b.x - 2 && q.x <= b.x + b.w + 2 && q.y >= b.y - 2 && q.y <= b.y + b.h + 2);
    const inside = (b: Box) => b.x >= area.left && b.x + b.w <= area.left + area.width && b.y >= area.top && b.y + b.h <= area.top + area.height;
    const placed: Box[] = [];
    const out: React.ReactNode[] = [];
    const sorted = [...assets].sort((a, b) => ys(a.ret) - ys(b.ret));
    for (const p of sorted) {
      const text = p.label.split(' ')[0];
      const w = text.length * 6.6 + 4;
      const h = 12;
      const cx = xs(p.vol);
      const cy = ys(p.ret);
      const candidates = [
        [10, -h / 2], [-10 - w, -h / 2], [-w / 2, -8 - h], [-w / 2, 8],
        [7, -h - 4], [7, 4], [-7 - w, -h - 4], [-7 - w, 4],
        [18, -h / 2], [-18 - w, -h / 2], [-w / 2, -20 - h], [-w / 2, 20],
      ];
      let chosen: Box | null = null;
      let far = false;
      for (const [dx, dy] of candidates) {
        const b = { x: cx + dx, y: cy + dy, w, h };
        if (!inside(b) || placed.some((q) => overlaps(q, b)) || markerBoxes.some((m) => overlaps(m, b)) || hitsCurve(b)) continue;
        chosen = b;
        far = Math.abs(dx) >= 18 || Math.abs(dy) >= 20;
        break;
      }
      if (!chosen) {
        chosen = { x: cx + 26, y: cy - 30, w, h };
        far = true;
      }
      placed.push(chosen);
      out.push(
        <g key={p.label}>
          {far && <line x1={cx} y1={cy} x2={chosen.x + (chosen.x > cx ? 0 : chosen.w)} y2={chosen.y + chosen.h / 2} stroke={color} strokeWidth={0.75} />}
          <text x={chosen.x + 1} y={chosen.y + 9.5} fontSize={10} fill={color} fontFamily={font}>
            {text}
          </text>
        </g>,
      );
    }
    return <g aria-hidden>{out}</g>;
  };
}


interface FrontierChartProps {
  /** Efficient frontier points from the backend */
  frontier: FrontierPoint[];
  /** Maximum-Sharpe portfolio, when the backend found one */
  maxSharpe: FrontierPoint | null;
  /** Minimum-variance portfolio */
  minVariance: FrontierPoint | null;
  /** The optimized portfolio's metrics */
  portfolio: RiskMetrics;
  /** Weights of the optimized portfolio */
  portfolioWeights: Record<string, number>;
  /** Per-asset annualised return and volatility */
  assets: AssetDetail[];
  /** Called with the frontier point the user clicked */
  onSelect?: (point: FrontierDatum) => void;
  /** Index into the thinned frontier of the selected point */
  selectedIndex?: number | null;
  /** Chart height in pixels */
  height?: number;
}

const MAX_POINTS = 140;

/** Thin a long frontier while keeping its ends, so hover stays responsive. */
export function thinFrontier(points: FrontierPoint[]): FrontierPoint[] {
  if (points.length <= MAX_POINTS) return points;
  const step = (points.length - 1) / (MAX_POINTS - 1);
  return Array.from({ length: MAX_POINTS }, (_, i) => points[Math.round(i * step)]);
}

function TooltipBody({ datum }: { datum: FrontierDatum }) {
  const top = datum.weights
    ? Object.entries(datum.weights)
        .filter(([, w]) => w >= 0.005)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 6)
    : [];
  return (
    <div className="min-w-[13rem] rounded-lg border border-rule bg-plate p-3 text-small shadow-lift">
      <p className="mb-2 font-medium text-ink">{datum.label}</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5">
        <dt className="text-ink-2">Expected return</dt>
        <dd className="font-mono text-ink">{pct(datum.ret, 1)}</dd>
        <dt className="text-ink-2">Volatility</dt>
        <dd className="font-mono text-ink">{pct(datum.vol, 1)}</dd>
        {datum.kind !== 'asset' && (
          <>
            <dt className="text-ink-2">Sharpe ratio</dt>
            <dd className="font-mono text-ink">{ratio(datum.sharpe)}</dd>
          </>
        )}
      </dl>
      {top.length > 0 && (
        <ul className="mt-2 space-y-1 border-t border-rule pt-2">
          {top.map(([ticker, w]) => (
            <li key={ticker} className="grid grid-cols-[3.5rem_1fr_2.75rem] items-center gap-2">
              <span className="truncate font-serial text-micro text-ink">{ticker}</span>
              <span className="h-1.5 rounded-full bg-sunk">
                <span
                  className="block h-full rounded-full bg-intaglio"
                  style={{ width: `${Math.min(100, w * 100)}%` }}
                />
              </span>
              <span className="text-right font-mono text-ink">{pct(w, 0)}</span>
            </li>
          ))}
        </ul>
      )}
      {datum.kind === 'frontier' && <p className="mt-2 text-micro text-ink-2">Click to inspect this mix</p>}
    </div>
  );
}

/**
 * Risk against expected return: the efficient frontier, each asset on its own,
 * and the special portfolios. Hover shows the mix; clicking a frontier point
 * selects it.
 */
export default function FrontierChart({
  frontier,
  maxSharpe,
  minVariance,
  portfolio,
  portfolioWeights,
  assets,
  onSelect,
  selectedIndex = null,
  height = 360,
}: FrontierChartProps) {
  const theme = useChartTheme();
  const animate = !prefersReducedMotion();

  const data = useMemo(() => {
    const curve: FrontierDatum[] = thinFrontier(frontier).map((p, index) => ({
      vol: p.volatility,
      ret: p.expected_return,
      sharpe: p.sharpe,
      kind: 'frontier',
      label: 'Efficient portfolio',
      index,
      weights: p.weights,
    }));
    const assetPoints: FrontierDatum[] = assets.map((a) => ({
      vol: a.volatility,
      ret: a.expected_return,
      sharpe: 0,
      kind: 'asset',
      label: `${a.ticker} on its own`,
    }));

    const special = (p: FrontierPoint | null, kind: FrontierDatum['kind'], label: string) =>
      p ? [{ vol: p.volatility, ret: p.expected_return, sharpe: p.sharpe, kind, label, weights: p.weights }] : [];
    return {
      curve,
      assetPoints,
      maxSharpe: special(maxSharpe, 'max_sharpe', 'Maximum Sharpe portfolio'),
      minVariance: special(minVariance, 'min_variance', 'Minimum variance portfolio'),
      portfolio: [
        {
          vol: portfolio.volatility,
          ret: portfolio.expected_return,
          sharpe: portfolio.sharpe_ratio,
          kind: 'portfolio' as const,
          label: 'Your optimized portfolio',
          weights: portfolioWeights,
        },
      ],
    };
  }, [frontier, maxSharpe, minVariance, portfolio, portfolioWeights, assets]);

  const selected = selectedIndex !== null ? data.curve[selectedIndex] : undefined;
  const LabelLayer = useMemo(
    () => makeLabelLayer(data.assetPoints, [...data.maxSharpe, ...data.minVariance, ...data.portfolio], data.curve, theme.ink2, theme.font),
    [data, theme.ink2, theme.font],
  );

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ScatterChart margin={{ top: 12, right: 16, bottom: 28, left: 8 }}>
        <CartesianGrid stroke={theme.rule} strokeDasharray="2 4" />
        <XAxis
          type="number"
          dataKey="vol"
          name="Volatility"
          domain={['auto', 'auto']}
          tickFormatter={(v: number) => pct(v, 0)}
          tick={axisTick(theme)}
          stroke={theme.rule}
          label={{ value: 'Volatility (yearly, %)', position: 'insideBottom', offset: -16, fill: theme.ink2, fontSize: 11 }}
        />
        <YAxis
          type="number"
          dataKey="ret"
          name="Expected return"
          domain={['auto', 'auto']}
          tickFormatter={(v: number) => pct(v, 0)}
          tick={axisTick(theme)}
          stroke={theme.rule}
          width={52}
          label={{ value: 'Expected return (yearly, %)', angle: -90, position: 'insideLeft', offset: 10, fill: theme.ink2, fontSize: 11, dy: 70 }}
        />
        <ZAxis range={[36, 36]} />
        <Tooltip
          cursor={{ stroke: theme.rule, strokeDasharray: '3 3' }}
          isAnimationActive={false}
          content={({ active, payload }) =>
            active && payload?.length ? <TooltipBody datum={payload[0].payload as FrontierDatum} /> : null
          }
        />
        <Scatter
          name="Efficient frontier"
          data={data.curve}
          line={{ stroke: theme.intaglio, strokeWidth: 2 }}
          lineType="joint"
          shape={(props: { cx?: number; cy?: number }) => (
            <circle cx={props.cx} cy={props.cy} r={6} fill="transparent" className="cursor-pointer" />
          )}
          isAnimationActive={animate}
          animationDuration={500}
          onClick={(p: { payload?: FrontierDatum }) => p.payload && onSelect?.(p.payload)}
        />
        <Scatter
          name="Assets"
          data={data.assetPoints}
          isAnimationActive={false}
          shape={(props: { cx?: number; cy?: number }) => (
            <circle cx={props.cx} cy={props.cy} r={3.5} fill={theme.plate} stroke={theme.ink2} strokeWidth={1.2} />
          )}
        />
        <Scatter
          name="Minimum variance"
          data={data.minVariance}
          isAnimationActive={false}
          shape={(props: { cx?: number; cy?: number }) => (
            <rect x={(props.cx ?? 0) - 5} y={(props.cy ?? 0) - 5} width={10} height={10} fill={theme.plate} stroke={theme.series[1]} strokeWidth={2} />
          )}
        />
        <Scatter
          name="Maximum Sharpe"
          data={data.maxSharpe}
          isAnimationActive={false}
          shape={(props: { cx?: number; cy?: number }) => (
            <path
              d={`M${props.cx} ${(props.cy ?? 0) - 7} L${(props.cx ?? 0) + 7} ${props.cy} L${props.cx} ${(props.cy ?? 0) + 7} L${(props.cx ?? 0) - 7} ${props.cy} Z`}
              fill={theme.plate}
              stroke={theme.bronze}
              strokeWidth={2}
            />
          )}
        />
        <Scatter
          name="Your portfolio"
          data={data.portfolio}
          isAnimationActive={false}
          shape={(props: { cx?: number; cy?: number }) => (
            <g>
              <circle cx={props.cx} cy={props.cy} r={9} fill="none" stroke={theme.intaglio} strokeWidth={1} />
              <circle cx={props.cx} cy={props.cy} r={4.5} fill={theme.intaglio} />
            </g>
          )}
        />
        <Customized component={LabelLayer} />
        {selected && (
          <Scatter
            name="Selected"
            data={[selected]}
            isAnimationActive={false}
            shape={(props: { cx?: number; cy?: number }) => (
              <circle cx={props.cx} cy={props.cy} r={6} fill={theme.bronze} stroke={theme.plate} strokeWidth={2} />
            )}
          />
        )}
      </ScatterChart>
    </ResponsiveContainer>
  );
}

/** Legend for the frontier markers; shape and text, never colour alone. */
export function FrontierLegend() {
  const item = 'inline-flex items-center gap-1.5';
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-small text-ink-2">
      <li className={item}>
        <svg width="18" height="8" aria-hidden><line x1="0" y1="4" x2="18" y2="4" className="stroke-intaglio" strokeWidth="2" /></svg>
        Efficient frontier
      </li>
      <li className={item}>
        <svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="3" className="fill-intaglio" /><circle cx="6" cy="6" r="5.5" fill="none" className="stroke-intaglio" /></svg>
        Your portfolio
      </li>
      <li className={item}>
        <svg width="12" height="12" aria-hidden><path d="M6 0.5 L11.5 6 L6 11.5 L0.5 6 Z" fill="none" className="stroke-bronze" strokeWidth="1.6" /></svg>
        Maximum Sharpe
      </li>
      <li className={item}>
        <svg width="12" height="12" aria-hidden><rect x="1" y="1" width="10" height="10" fill="none" className="stroke-series-2" strokeWidth="1.6" /></svg>
        Minimum variance
      </li>
      <li className={item}>
        <svg width="12" height="12" aria-hidden><circle cx="6" cy="6" r="3.5" fill="none" className="stroke-ink-2" strokeWidth="1.2" /></svg>
        Single asset
      </li>
    </ul>
  );
}
