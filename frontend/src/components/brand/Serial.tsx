import { cn } from '@/lib/utils';

interface SerialProps {
  /** Serial text, e.g. from serialFor() */
  value: string;
  /** Extra classes */
  className?: string;
}

/** A serial number set in the engraved bronze mono. */
export default function Serial({ value, className }: SerialProps) {
  return (
    <span className={cn('font-serial text-small tracking-[0.04em] text-bronze', className)}>{value}</span>
  );
}
