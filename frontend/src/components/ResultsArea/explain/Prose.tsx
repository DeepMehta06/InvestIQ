interface ProseProps {
  /** Plain-language sentence content */
  children: React.ReactNode;
}

/** Plain-language paragraph with a readable line length. */
export default function Prose({ children }: ProseProps) {
  return <p className="text-body text-secondary">{children}</p>;
}
