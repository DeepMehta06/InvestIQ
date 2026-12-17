import { useEffect, useState } from 'react';
import { useTheme } from '@/theme/ThemeContext';

export interface ChartTheme {
  ink: string;
  ink2: string;
  ink3: string;
  rule: string;
  plate: string;
  paper: string;
  intaglio: string;
  engraving: string;
  bronze: string;
  gain: string;
  loss: string;
  series: string[];
  font: string;
}

function read(): ChartTheme {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string) => `rgb(${css.getPropertyValue(`--${name}`).trim().split(/\s+/).join(',')})`;
  return {
    ink: v('ink'),
    ink2: v('ink-2'),
    ink3: v('ink-3'),
    rule: v('rule'),
    plate: v('plate'),
    paper: v('paper'),
    intaglio: v('intaglio'),
    engraving: v('engraving'),
    bronze: v('bronze'),
    gain: v('gain'),
    loss: v('loss'),
    series: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => v(`series-${i}`)),
    font: '"Public Sans Variable", system-ui, sans-serif',
  };
}

/** Resolved chart colours for the active theme (SVG attributes cannot read CSS variables). */
export function useChartTheme(): ChartTheme {
  const { resolved } = useTheme();
  const [theme, setTheme] = useState<ChartTheme>(read);
  useEffect(() => {
    setTheme(read());
  }, [resolved]);
  return theme;
}

/** Whether the user asked the system to reduce motion. */
export function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Axis tick styling shared by every Recharts chart. */
export function axisTick(theme: ChartTheme) {
  return { fill: theme.ink2, fontSize: 11, fontFamily: theme.font };
}
