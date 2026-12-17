import { Link } from 'react-router-dom';
import Wordmark from '@/components/brand/Wordmark';
import Seal from '@/components/brand/Seal';
import Microprint from '@/components/brand/Microprint';
import Serial from '@/components/brand/Serial';

const SPECIMEN = { AAPL: 0.18, JNJ: 0.22, KO: 0.2, MSFT: 0.24, XOM: 0.16 };

interface AuthLayoutProps {
  /** Form heading */
  title: string;
  /** One line under the heading */
  lede: React.ReactNode;
  /** The form */
  children: React.ReactNode;
  /** Links under the form */
  footer?: React.ReactNode;
}

/** Two-column account screen: the form, and a specimen certificate. */
export default function AuthLayout({ title, lede, children, footer }: AuthLayoutProps) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-6 py-6 sm:px-10">
        <Link to="/" className="self-start" aria-label="InvestIQ home">
          <Wordmark />
        </Link>
        <main className="flex flex-1 items-center py-10">
          <div className="w-full max-w-sm">
            <h1 className="font-display text-display-sm font-medium text-ink">{title}</h1>
            <p className="mt-2 text-base text-ink-2">{lede}</p>
            <div className="mt-8">{children}</div>
            {footer && <div className="mt-8 border-t border-rule pt-5 text-body text-ink-2">{footer}</div>}
          </div>
        </main>
        <p className="text-small text-ink-3">An educational research tool. Not financial advice.</p>
      </div>
      <aside aria-hidden className="relative hidden overflow-hidden border-l border-rule bg-sunk lg:block">
        <div className="absolute inset-10 flex flex-col rounded-xl border border-rule bg-plate p-8 shadow-plate">
          <div className="flex items-start justify-between">
            <p className="font-display text-[1.6rem] italic leading-tight text-ink">
              Certificate of
              <br />
              allocation
            </p>
            <Serial value="IQ 0000 SPEC" />
          </div>
          <div className="flex flex-1 items-center justify-center">
            <Seal weights={SPECIMEN} className="aspect-square w-full max-w-[26rem]" />
          </div>
          <Microprint />
          <p className="mt-3 text-small text-ink-2">
            Specimen. Every saved portfolio receives a seal engraved from its own weights.
          </p>
        </div>
      </aside>
    </div>
  );
}
