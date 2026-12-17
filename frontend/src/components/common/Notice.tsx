import { AlertTriangle, Info, OctagonAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

interface NoticeProps {
  /** Severity: error blocks, caution qualifies, info explains */
  tone?: 'error' | 'caution' | 'info';
  /** Bold first line */
  title?: string;
  /** Explanation and recovery */
  children: React.ReactNode;
  /** Optional action, e.g. a retry button */
  action?: React.ReactNode;
  /** Extra classes */
  className?: string;
}

const TONES = {
  error: { box: 'border-loss/40 bg-negative-dim', icon: OctagonAlert, iconClass: 'text-loss' },
  caution: { box: 'border-bronze/40 bg-plate', icon: AlertTriangle, iconClass: 'text-bronze' },
  info: { box: 'border-rule bg-plate', icon: Info, iconClass: 'text-engraving' },
};

/** Inline message with an icon, never colour alone. */
export default function Notice({ tone = 'info', title, children, action, className }: NoticeProps) {
  const t = TONES[tone];
  const Icon = t.icon;
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex gap-3 rounded-lg border p-4', t.box, className)}
    >
      <Icon className={cn('mt-0.5 size-4 shrink-0', t.iconClass)} aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {title && <p className="text-body font-semibold text-ink">{title}</p>}
        <div className="text-body text-ink-2">{children}</div>
        {action && <div className="mt-2">{action}</div>}
      </div>
    </div>
  );
}
