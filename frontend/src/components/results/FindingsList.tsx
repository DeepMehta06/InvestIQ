import { cn } from '@/lib/utils';
import type { Finding } from '@/lib/findings';

const EVIDENCE: Record<Finding['evidence'], { label: string; className: string }> = {
  out_of_sample: { label: 'Out of sample', className: 'border-intaglio/40 text-intaglio' },
  in_sample: { label: 'In sample', className: 'border-rule-strong text-ink-2' },
  forecast: { label: 'Forecast', className: 'border-bronze/50 text-bronze' },
  caveat: { label: 'Caveat', className: 'border-loss/40 text-loss' },
};

interface FindingsListProps {
  /** Findings derived from the result */
  findings: Finding[];
  /** Heading text */
  title?: string;
}

/** Findings with the kind of evidence behind each one labelled. */
export default function FindingsList({ findings, title = 'Findings' }: FindingsListProps) {
  return (
    <section className="plate p-4 sm:p-6" aria-labelledby="findings-heading">
      <h3 id="findings-heading" className="font-display text-title text-ink">{title}</h3>
      <ul className="mt-4 flex flex-col divide-y divide-rule">
        {findings.map((f, i) => (
          <li key={i} className="grid gap-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:gap-4">
            <span className={cn('h-fit w-fit rounded border px-1.5 py-0.5 text-micro', EVIDENCE[f.evidence].className)}>
              {EVIDENCE[f.evidence].label}
            </span>
            <p className="text-body text-ink">{f.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
