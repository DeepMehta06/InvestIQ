import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import Wordmark from '@/components/brand/Wordmark';

/** Error boundary for routes: unknown pages and unexpected crashes. */
export default function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-6 text-center">
      <Wordmark />
      <h1 className="font-display text-display-sm text-ink">{notFound ? 'This page does not exist' : 'Something broke on this page'}</h1>
      <p className="max-w-md text-base text-ink-2">
        {notFound
          ? 'The address may be mistyped or the page may have moved.'
          : 'The page hit an unexpected error. Your saved analyses are safe on the server. Reload, or go back to the workspace.'}
      </p>
      <div className="flex gap-2">
        <Button asChild>
          <Link to="/app">Open the workspace</Link>
        </Button>
        {!notFound && (
          <Button variant="secondary" onClick={() => window.location.reload()}>
            Reload
          </Button>
        )}
      </div>
    </div>
  );
}
