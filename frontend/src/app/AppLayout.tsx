import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Search,
  Sun,
  UserRound,
} from 'lucide-react';
import { APP_NAV } from './navigation';
import CommandMenu from './CommandMenu';
import Wordmark from '@/components/brand/Wordmark';
import Seal from '@/components/brand/Seal';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/auth/AuthContext';
import { useTheme } from '@/theme/ThemeContext';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { readableDate } from '@/utils/format';
import { cn } from '@/lib/utils';

const COLLAPSE_KEY = 'investiq-sidebar-collapsed';

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  return (
    <ul className="flex flex-col gap-0.5">
      {APP_NAV.map(({ to, label, icon: Icon }) => {
        const link = (
          <NavLink
            to={to}
            end={to === '/app'}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'group relative flex h-9 items-center gap-3 rounded-md px-2.5 text-body transition-colors duration-150',
                isActive ? 'bg-plate font-medium text-ink shadow-plate' : 'text-ink-2 hover:bg-tint hover:text-ink',
                collapsed && 'justify-center px-0',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  aria-hidden
                  className={cn(
                    'absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-full bg-intaglio transition-opacity',
                    isActive ? 'opacity-100' : 'opacity-0',
                  )}
                />
                <Icon className="size-4 shrink-0" strokeWidth={1.6} />
                <span className={cn(collapsed && 'sr-only')}>{label}</span>
              </>
            )}
          </NavLink>
        );
        return (
          <li key={to}>
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            ) : (
              link
            )}
          </li>
        );
      })}
    </ul>
  );
}

function ThemeMenu() {
  const { preference, resolved, setPreference } = useTheme();
  const Icon = resolved === 'dark' ? Moon : Sun;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Colour theme">
          <Icon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[10rem]">
        {(
          [
            ['light', 'Light', Sun],
            ['dark', 'Dark', Moon],
            ['system', 'Match system', Monitor],
          ] as const
        ).map(([value, label, ItemIcon]) => (
          <DropdownMenuItem key={value} onSelect={() => setPreference(value)}>
            <ItemIcon />
            {label}
            {preference === value && <span className="ml-auto text-small text-intaglio">On</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AccountMenu() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const initials = (user?.name ?? '?')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account menu"
          className="flex size-8 items-center justify-center rounded-full border border-rule-strong bg-plate text-small font-semibold text-ink transition-colors hover:border-intaglio"
        >
          {initials}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>
          <span className="block truncate text-body font-medium text-ink">{user?.name}</span>
          <span className="block truncate">{user?.email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => navigate('/app/settings')}>
          <UserRound />
          Account settings
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={async () => {
            await signOut();
            navigate('/sign-in', { replace: true });
          }}
        >
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AnalysisContext() {
  const active = usePortfolioStore((s) => s.activeResult);
  if (!active) {
    return (
      <Link to="/app/saved" className="text-small text-ink-2 underline-offset-2 hover:text-ink hover:underline">
        No portfolio open. Reopen one from Saved
      </Link>
    );
  }
  const { details } = active;
  return (
    <span className="flex min-w-0 items-center gap-2 text-small text-ink-2">
      <Seal weights={active.weights} detail="mini" className="size-5 shrink-0" />
      <span className="truncate">
        <span className="font-mono text-ink">{details.assets.length}</span> assets,{' '}
        {readableDate(details.period.start)} to {readableDate(details.period.end)}
      </span>
    </span>
  );
}

/** Authenticated workspace: sidebar, top bar and the routed page. */
export default function AppLayout() {
  const [collapsed, setCollapsed] = useState(() => window.localStorage.getItem(COLLAPSE_KEY) === '1');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const location = useLocation();
  const current = APP_NAV.find((n) =>
    n.to === '/app' ? location.pathname === '/app' : location.pathname.startsWith(n.to),
  );

  useEffect(() => {
    window.localStorage.setItem(COLLAPSE_KEY, collapsed ? '1' : '0');
  }, [collapsed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.title = current ? `${current.label} | InvestIQ` : 'InvestIQ';
  }, [current]);

  return (
    <TooltipProvider delayDuration={250}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded focus:bg-intaglio focus:px-3 focus:py-2 focus:text-on-intaglio"
      >
        Skip to content
      </a>
      <div className="flex min-h-dvh">
        <aside
          className={cn(
            'no-print sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-rule bg-paper py-4 transition-[width] duration-200 ease-out lg:flex',
            collapsed ? 'w-[4.25rem] px-2.5' : 'w-60 px-3',
          )}
        >
          <Link to="/app" className={cn('mb-6 flex h-8 items-center', collapsed ? 'justify-center' : 'px-1.5')}>
            <Wordmark compact={collapsed} />
          </Link>
          <nav aria-label="Workspace" className="flex-1 overflow-y-auto">
            <NavList collapsed={collapsed} />
          </nav>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'mt-4 flex h-9 items-center gap-3 rounded-md px-2.5 text-small text-ink-2 transition-colors hover:bg-tint hover:text-ink',
              collapsed && 'justify-center px-0',
            )}
          >
            {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
            {!collapsed && 'Collapse'}
          </button>
        </aside>

        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent className="px-3 py-4">
            <SheetTitle className="sr-only">Navigation</SheetTitle>
            <SheetDescription className="sr-only">Workspace pages</SheetDescription>
            <Link to="/app" onClick={() => setMobileOpen(false)} className="mb-6 flex h-8 items-center px-1.5">
              <Wordmark />
            </Link>
            <nav aria-label="Workspace">
              <NavList collapsed={false} onNavigate={() => setMobileOpen(false)} />
            </nav>
          </SheetContent>
        </Sheet>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-rule bg-paper/[0.97] px-3 sm:px-6">
            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu />
            </Button>
            <div className="flex min-w-0 flex-1 items-center gap-4">
              <p className="shrink-0 text-body font-medium text-ink">{current?.label ?? 'Workspace'}</p>
              <span aria-hidden className="hidden h-4 w-px bg-rule md:block" />
              <div className="hidden min-w-0 md:block">
                <AnalysisContext />
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden h-8 items-center gap-2 rounded-md border border-rule bg-plate pl-2.5 pr-1.5 text-small text-ink-2 transition-colors hover:border-rule-strong hover:text-ink sm:flex"
            >
              <Search className="size-3.5" />
              Jump to
              <kbd className="ml-3 rounded border border-rule bg-sunk px-1.5 font-sans text-micro text-ink-2">Ctrl K</kbd>
            </button>
            <Button
              variant="ghost"
              size="icon-sm"
              className="sm:hidden"
              aria-label="Open command menu"
              onClick={() => setCommandOpen(true)}
            >
              <Search />
            </Button>
            <ThemeMenu />
            <AccountMenu />
          </header>

          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[90rem] flex-1 px-4 py-6 outline-none sm:px-6 lg:px-8 lg:py-8">
            <Suspense
              fallback={
                <div aria-busy="true" className="flex flex-col gap-4">
                  <div className="skeleton h-10 w-72" />
                  <div className="skeleton h-5 w-96 max-w-full" />
                  <div className="skeleton mt-4 h-64 w-full" />
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
      <CommandMenu open={commandOpen} onOpenChange={setCommandOpen} />
    </TooltipProvider>
  );
}
