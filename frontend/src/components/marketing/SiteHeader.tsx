import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu } from 'lucide-react';
import Wordmark from '../brand/Wordmark';
import { Button } from '../ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../ui/sheet';
import { useAuth } from '@/auth/AuthContext';
import { cn } from '@/lib/utils';

const LINKS = [
  { to: '/#product', label: 'Product' },
  { to: '/methodology', label: 'Methodology' },
  { to: '/#research', label: 'Research' },
];

/** Public navigation. Gains a hairline and a solid ground once the page scrolls. */
export default function SiteHeader() {
  const { status } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const signedIn = status === 'signed-in';
  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-[background-color,border-color] duration-200',
        scrolled ? 'border-b border-rule bg-paper/[0.97]' : 'border-b border-transparent',
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-5 sm:px-8">
        <Link to="/" aria-label="InvestIQ home">
          <Wordmark />
        </Link>
        <nav aria-label="Main" className="hidden flex-1 md:block">
          <ul className="flex items-center gap-1">
            {LINKS.map((l) => (
              <li key={l.to}>
                <NavLink to={l.to} className="rounded-md px-3 py-2 text-body text-ink-2 transition-colors hover:text-ink">
                  {l.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          {signedIn ? (
            <Button asChild>
              <Link to="/app">Open workspace</Link>
            </Button>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link to="/sign-in">Sign in</Link>
              </Button>
              <Button asChild>
                <Link to="/sign-up">Open a workspace</Link>
              </Button>
            </>
          )}
        </div>
        <Button variant="ghost" size="icon" className="ml-auto md:hidden" aria-label="Open menu" onClick={() => setOpen(true)}>
          <Menu />
        </Button>
      </div>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="px-5 py-5">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Site navigation</SheetDescription>
          <Wordmark />
          <nav aria-label="Main" className="mt-8">
            <ul className="flex flex-col">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} onClick={() => setOpen(false)} className="block border-b border-rule py-3 text-base text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-8 flex flex-col gap-2">
            {signedIn ? (
              <Button asChild size="lg"><Link to="/app">Open workspace</Link></Button>
            ) : (
              <>
                <Button asChild size="lg"><Link to="/sign-up">Open a workspace</Link></Button>
                <Button asChild size="lg" variant="secondary"><Link to="/sign-in">Sign in</Link></Button>
              </>
            )}
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
