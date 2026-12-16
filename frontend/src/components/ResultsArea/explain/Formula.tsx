import Tex from '../../common/Tex';

interface FormulaProps {
  /** LaTeX for the formula and its worked numbers */
  tex: string;
}

/** Shaded block that holds one formula so it stands apart from the prose. */
export default function Formula({ tex }: FormulaProps) {
  return (
    <div className="overflow-x-auto rounded-md border border-border bg-surface-raised px-4 py-2">
      <Tex tex={tex} block />
    </div>
  );
}
