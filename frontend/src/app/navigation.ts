import {
  Archive,
  ChartSpline,
  FileText,
  FlaskConical,
  History,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  type LucideIcon,
} from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  description: string;
}

/** Authenticated navigation, in sidebar order. */
export const APP_NAV: NavItem[] = [
  { to: '/app', label: 'Overview', icon: LayoutDashboard, description: 'Your latest portfolio and research status' },
  { to: '/app/optimize', label: 'Optimize', icon: ChartSpline, description: 'Build a portfolio from assets and a goal' },
  { to: '/app/strategy-lab', label: 'Strategy Lab', icon: FlaskConical, description: 'How each estimation method works' },
  { to: '/app/risk', label: 'Risk Analytics', icon: ShieldAlert, description: 'Correlation, drawdown, VaR and risk shares' },
  { to: '/app/backtest', label: 'Backtesting', icon: History, description: 'Walk-forward, out-of-sample comparison' },
  { to: '/app/reports', label: 'Reports', icon: FileText, description: 'Research reports and exports' },
  { to: '/app/saved', label: 'Saved', icon: Archive, description: 'Saved analyses and run history' },
  { to: '/app/settings', label: 'Settings', icon: Settings, description: 'Profile, password, theme and account' },
];
