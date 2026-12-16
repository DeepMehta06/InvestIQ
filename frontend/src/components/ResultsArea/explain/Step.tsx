interface StepProps {
  /** Position in the calculation sequence, starting at 1 */
  n: number;
  /** Short plain-language name of what this step works out */
  title: string;
  /** Explanation, formula, and worked numbers for the step */
  children: React.ReactNode;
}

/** One numbered stage of the calculation. The order matters, so numbering carries meaning. */
export default function Step({ n, title, children }: StepProps) {
  return (
    <li className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 border-t border-border py-5 first:border-t-0">
      <span className="font-mono text-body text-secondary">{n}</span>
      <div className="flex max-w-3xl flex-col gap-3">
        <h3 className="text-body font-semibold text-primary">{title}</h3>
        {children}
      </div>
    </li>
  );
}
