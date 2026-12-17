import { cn } from '@/lib/utils';

interface ChartFrameProps {
  /** Literal name of the quantity shown, with units */
  title: string;
  /** One line on how to read the chart or where the data comes from */
  caption?: React.ReactNode;
  /** Label for the evidence type: fitted on the same history, or genuinely unseen */
  sample?: 'in_sample' | 'out_of_sample' | 'forecast';
  /** Controls aligned to the right of the title */
  actions?: React.ReactNode;
  /** Text alternative for screen readers */
  description: string;
  /** The chart */
  children: React.ReactNode;
  /** Extra classes */
  className?: string;
}

const SAMPLE_TEXT = {
  in_sample: 'In-sample: measured on the history the weights were fitted to',
  out_of_sample: 'Out-of-sample: measured on days the model had not seen',
  forecast: 'Forecast: a model estimate, not an observation',
};

/** Plate that titles a chart, labels its evidence type and gives it a text alternative. */
export default function ChartFrame({
  title,
  caption,
  sample,
  actions,
  description,
  children,
  className,
}: ChartFrameProps) {
  return (
    <figure className={cn('plate flex min-w-0 flex-col gap-3 p-4 sm:p-5', className)}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h3 className="text-subheading text-ink">{title}</h3>
          {sample && <p className="mt-0.5 text-small text-ink-2">{SAMPLE_TEXT[sample]}</p>}
        </div>
        {actions}
      </div>
      <div role="img" aria-label={description} className="min-w-0">
        {children}
      </div>
      {caption && <figcaption className="text-small text-ink-2">{caption}</figcaption>}
    </figure>
  );
}
