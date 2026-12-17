import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { axisTick, useChartTheme } from './useChartTheme';
import { pct } from '@/utils/format';

interface ReturnHistogramProps {
  /** Bin edges, one more than counts */
  edges: (number | null)[];
  /** Days per bin */
  counts: number[];
  /** Historical VaR threshold (daily, negative) */
  var95: number;
  /** Mean of the days below VaR */
  cvar95: number;
  /** Chart height */
  height?: number;
}

/** Distribution of daily portfolio returns with the VaR and CVaR thresholds marked. */
export default function ReturnHistogram({ edges, counts, var95, cvar95, height = 260 }: ReturnHistogramProps) {
  const theme = useChartTheme();
  const rows = useMemo(
    () =>
      counts.map((count, i) => {
        const lo = edges[i] ?? 0;
        const hi = edges[i + 1] ?? lo;
        return { mid: (lo + hi) / 2, lo, hi, count };
      }),
    [edges, counts],
  );

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 22, right: 12, bottom: 4, left: 0 }} barCategoryGap={1}>
        <CartesianGrid stroke={theme.rule} strokeDasharray="2 4" vertical={false} />
        <XAxis
          dataKey="mid"
          type="number"
          domain={['dataMin', 'dataMax']}
          tickFormatter={(v: number) => pct(v, 1)}
          tick={axisTick(theme)}
          stroke={theme.rule}
        />
        <YAxis tick={axisTick(theme)} stroke={theme.rule} width={40} allowDecimals={false} />
        <Tooltip
          isAnimationActive={false}
          cursor={{ fill: theme.rule, opacity: 0.35 }}
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const row = payload[0].payload as (typeof rows)[number];
            return (
              <div className="rounded-lg border border-rule bg-plate p-2.5 text-small shadow-lift">
                <p className="text-ink">
                  <span className="font-mono">{pct(row.lo, 2)}</span> to <span className="font-mono">{pct(row.hi, 2)}</span>
                </p>
                <p className="text-ink-2">
                  <span className="font-mono text-ink">{row.count}</span> trading days
                </p>
              </div>
            );
          }}
        />
        <Bar dataKey="count" isAnimationActive={false}>
          {rows.map((r) => (
            <Cell key={r.mid} fill={r.hi <= var95 ? theme.loss : theme.engraving} fillOpacity={r.hi <= var95 ? 0.85 : 0.55} />
          ))}
        </Bar>
        <ReferenceLine x={var95} stroke={theme.loss} strokeWidth={1.5} label={{ value: 'VaR 95%', position: 'top', fill: theme.loss, fontSize: 11 }} />
        <ReferenceLine x={cvar95} stroke={theme.loss} strokeDasharray="4 3" label={{ value: 'CVaR', position: 'insideTopLeft', fill: theme.loss, fontSize: 11 }} />
      </BarChart>
    </ResponsiveContainer>
  );
}
