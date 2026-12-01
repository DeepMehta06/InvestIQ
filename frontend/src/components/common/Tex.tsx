import katex from 'katex';
import 'katex/dist/katex.min.css';

interface TexProps {
  /** LaTeX source to render. Must be built from trusted templates, not raw user input. */
  tex: string;
  /** Render as a centered block (true) or inline with surrounding text (false). */
  block?: boolean;
}

/**
 * Renders a LaTeX formula with KaTeX. Output includes MathML so screen readers
 * can read the formula. Invalid LaTeX is shown as plain text instead of throwing.
 */
export default function Tex({ tex, block = false }: TexProps) {
  const html = katex.renderToString(tex, {
    displayMode: block,
    throwOnError: false,
    strict: 'ignore',
  });
  return (
    <span
      className={block ? 'block overflow-x-auto py-1 text-primary' : 'text-primary'}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
