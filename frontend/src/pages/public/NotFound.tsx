import { Link } from 'react-router-dom';
import SiteHeader from '@/components/marketing/SiteHeader';
import { Button } from '@/components/ui/button';

/** Unknown address. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex max-w-2xl flex-col items-start gap-5 px-5 py-24 sm:px-8">
        <p className="font-serial text-small text-bronze">404</p>
        <h1 className="font-display text-display-md font-medium text-ink">This page is not in the ledger</h1>
        <p className="text-base text-ink-2">The address may be mistyped, or the page has moved.</p>
        <div className="flex gap-2">
          <Button asChild><Link to="/">Go to the home page</Link></Button>
          <Button variant="secondary" asChild><Link to="/app">Open the workspace</Link></Button>
        </div>
      </main>
    </>
  );
}
