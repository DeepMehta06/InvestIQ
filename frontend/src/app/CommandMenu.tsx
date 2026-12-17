import { useNavigate } from 'react-router-dom';
import { LogOut, Moon, Play, Sun } from 'lucide-react';
import { APP_NAV } from './navigation';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useTheme } from '@/theme/ThemeContext';
import { useAuth } from '@/auth/AuthContext';
import { useOptimize } from '@/hooks/useOptimize';

interface CommandMenuProps {
  /** Whether the palette is open */
  open: boolean;
  /** Open state setter */
  onOpenChange: (open: boolean) => void;
}

/** Keyboard palette (Ctrl/Cmd K) for jumping between pages and common actions. */
export default function CommandMenu({ open, onOpenChange }: CommandMenuProps) {
  const navigate = useNavigate();
  const { resolved, setPreference } = useTheme();
  const { signOut } = useAuth();
  const { runOptimization } = useOptimize();

  const run = (action: () => void) => {
    onOpenChange(false);
    action();
  };

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Go to a page or run an action" />
      <CommandList>
        <CommandEmpty>Nothing matches. Try a page name such as Backtesting.</CommandEmpty>
        <CommandGroup heading="Pages">
          {APP_NAV.map(({ to, label, icon: Icon, description }) => (
            <CommandItem key={to} value={`${label} ${description}`} onSelect={() => run(() => navigate(to))}>
              <Icon />
              <span className="flex flex-col">
                <span>{label}</span>
                <span className="text-small text-ink-2">{description}</span>
              </span>
            </CommandItem>
          ))}
        </CommandGroup>
        <CommandGroup heading="Actions">
          <CommandItem
            value="Run optimization with current settings"
            onSelect={() =>
              run(() => {
                navigate('/app/optimize');
                void runOptimization();
              })
            }
          >
            <Play />
            Run optimization with current settings
          </CommandItem>
          <CommandItem
            value="Switch theme dark light"
            onSelect={() => run(() => setPreference(resolved === 'dark' ? 'light' : 'dark'))}
          >
            {resolved === 'dark' ? <Sun /> : <Moon />}
            Switch to {resolved === 'dark' ? 'light' : 'dark'} theme
          </CommandItem>
          <CommandItem
            value="Sign out"
            onSelect={() =>
              run(async () => {
                await signOut();
                navigate('/sign-in', { replace: true });
              })
            }
          >
            <LogOut />
            Sign out
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
