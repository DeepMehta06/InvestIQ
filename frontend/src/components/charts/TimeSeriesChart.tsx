import { useMemo } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { axisTick, prefersReducedMotion, useChartTheme } from './useChartTheme';
import { monthYear, readableDate } from '@/utils/format';

export interface SeriesSpec {
  /** Key into each row */
  key: string;
  /** Legend and tooltip label */
  label: string;
  /** Index into the theme's series palette */
  color: number;
  /** Draw as a filled area instead of a line */
  area?: boolean;
  /** Dashed line, used for baselines */
  dashed?: boolean;
}

interface TimeSeriesChartProps {
  /** ISO dates shared by every series */
  dates: string[];
  /** Values keyed by series key, aligned with dates */
  values: Record<string, (number | null)[]>;
  /** Series to draw */
  series: SeriesSpec[];
  /** Formats y values for ticks and tooltip */
  format: (value: number) => string;
  /** Draw a horizontal reference at this y */
  reference?: number;
  /** Chart height */
  height?: number;
  /** Force the y domain */
  domain?: [number | 'auto' | 'dataMin' | 'dataMax', number | 'auto' | 'dataMin' | 'dataMax'];
}

/** Dated line or area chart with a shared, readable tooltip. */
export default function TimeSeriesChart({
  dates,
  values,
  series,
  format,
  reference,
  height = 280,
  domain = ['auto', 'auto'],
}: TimeSeriesChartProps) {
  const theme = useChartTheme();
  const animate = !prefersReducedMotion();
  const rows = useMemo(
    () =>
      dates.map((date, i) => {
        const row: Record<string, string | number | null> = { date };
        for (const s of series) row[s.key] = values[s.key]?.[i] ?? null;
        return row;
      }),
    [dates, values, series],
  );

  return (
    <div className="flex flex-col gap-2">
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke={theme.rule} strokeDasharray="2 4" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={monthYear}
            tick={axisTick(theme)}
            stroke={theme.rule}
            minTickGap={36}
          />
          <YAxis
            tickFormatter={format}
            tick={axisTick(theme)}
            stroke={theme.rule}
            width={56}
            domain={domain}
          />
          {reference !== undefined && <ReferenceLine y={reference} stroke={theme.ink3} strokeDasharray="4 4" />}
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: theme.ink3, strokeDasharray: '3 3' }}
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="rounded-lg border border-rule bg-plate p-3 text-small shadow-lift">
                  <p className="mb-1.5 font-medium text-ink">{readableDate(String(label))}</p>
                  <ul className="space-y-0.5">
                    {payload.map((p) => {
                      const spec = series.find((s) => s.key === p.dataKey);
                      return (
                        <li key={String(p.dataKey)} className="flex items-center justify-between gap-6">
                          <span className="flex items-center gap-1.5 text-ink-2">
                            <span aria-hidden className="size-2 rounded-full" style={{ background: theme.series[(spec?.color ?? 1) - 1] }} />
                            {spec?.label}
                          </span>
                          <span className="font-mono text-ink">
                            {typeof p.value === 'number' ? format(p.value) : 'n/a'}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null
            }
          />
          {series.map((s) => {
            const color = theme.series[s.color - 1];
            return s.area ? (
              <Area
                key={s.key}
                type="monotone"
                dataKey={s.key}
                stroke={color}
                fill={color}
                fillOpacity={0.14}
                strokeWidth={1.5}
                dot={false}
                connectNulls
                isAnimationActive={animate}
                animationDuration={450}
              />
            ) : (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                stroke={color}
                strokeWidth={s.dashed ? 1.25 : 1.75}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                dot={false}
                connectNulls
                isAnimationActive={animate}
                animationDuration={450}
              />
            );
          })}
        </ComposedChart>
      </ResponsiveContainer>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-small text-ink-2">
        {series.map((s) => (
          <li key={s.key} className="inline-flex items-center gap-1.5">
            <svg width="18" height="8" aria-hidden>
              <line x1="0" y1="4" x2="18" y2="4" stroke={theme.series[s.color - 1]} strokeWidth="2" strokeDasharray={s.dashed ? '4 3' : undefined} />
            </svg>
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
