import { Link } from 'react-router-dom';
import Wordmark from '../brand/Wordmark';
import Microprint from '../brand/Microprint';

/** Public footer: navigation, disclosure and credits. */
export default function SiteFooter() {
  return (
    <footer className="border-t border-rule bg-sunk/50">
      <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,1fr))]">
        <div className="flex flex-col gap-4">
          <Wordmark />
          <p className="max-w-sm text-body text-ink-2">
            A quantitative portfolio research platform. Educational and research use only; nothing here
            is financial advice, and past performance does not predict future returns.
          </p>
        </div>
        <nav aria-label="Product">
          <p className="text-small font-semibold text-ink">Product</p>
          <ul className="mt-3 space-y-2 text-body text-ink-2">
            <li><Link to="/#product" className="hover:text-ink">Optimizer</Link></li>
            <li><Link to="/methodology" className="hover:text-ink">Methodology</Link></li>
            <li><Link to="/#research" className="hover:text-ink">Research and limitations</Link></li>
          </ul>
        </nav>
        <nav aria-label="Account">
          <p className="text-small font-semibold text-ink">Account</p>
          <ul className="mt-3 space-y-2 text-body text-ink-2">
            <li><Link to="/sign-in" className="hover:text-ink">Sign in</Link></li>
            <li><Link to="/sign-up" className="hover:text-ink">Create an account</Link></li>
            <li><Link to="/forgot-password" className="hover:text-ink">Reset password</Link></li>
          </ul>
        </nav>
      </div>
      <div className="mx-auto max-w-7xl px-5 pb-8 sm:px-8">
        <Microprint />
        <p className="mt-4 text-small text-ink-3">
          Prices from Yahoo Finance via yfinance. Typefaces: Bodoni Moda, Public Sans and Azeret Mono (SIL Open Font License).
          Icons: Lucide (ISC). Components adapted from shadcn/ui (MIT). Hero 3D: Metallic material study, Spline Community (CC0), built with Spline.
        </p>
      </div>
    </footer>
  );
}
