import Seal from '../brand/Seal';

interface EmptyStateProps {
  /** What is missing, as a heading */
  title: string;
  /** What to do next */
  children: React.ReactNode;
  /** Primary next action */
  action?: React.ReactNode;
}

const BLANK = { A: 0.25, B: 0.25, C: 0.25, D: 0.25 };

/** An invitation to act, with an unengraved seal as the blank certificate. */
export default function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="plate flex flex-col items-center gap-4 px-6 py-12 text-center">
      <Seal weights={BLANK} detail="mini" className="size-20 opacity-50" />
      <h2 className="font-display text-title text-ink">{title}</h2>
      <div className="max-w-md text-body text-ink-2">{children}</div>
      {action}
    </div>
  );
}
