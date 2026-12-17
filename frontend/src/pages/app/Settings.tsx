import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Monitor, Moon, Sun, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import PageHeader from '@/components/common/PageHeader';
import Notice from '@/components/common/Notice';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import PasswordInput from '../auth/PasswordInput';
import { passwordSchema } from '../auth/passwordRules';
import { useAuth } from '@/auth/AuthContext';
import { useTheme } from '@/theme/ThemeContext';
import { apiService } from '@/services/apiService';
import { readableDate } from '@/utils/format';
import { cn } from '@/lib/utils';

function SettingsSection({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-rule py-8 first:border-t-0 first:pt-0 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-10">
      <div>
        <h2 className="text-subheading text-ink">{title}</h2>
        <p className="mt-1 text-body text-ink-2">{description}</p>
      </div>
      <div className="max-w-xl">{children}</div>
    </section>
  );
}

function Profile() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return setError('Enter your name.');
        setBusy(true);
        setError(null);
        try {
          const res = await apiService.updateProfile({ name: name.trim() });
          setUser(res.user);
          toast.success('Profile updated');
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not update.');
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field label="Name" htmlFor="profile-name" error={error ?? undefined}>
        <Input id="profile-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="E-mail" htmlFor="profile-email" hint={`Member since ${user ? readableDate(user.created_at.slice(0, 10)) : ''}`}>
        <Input id="profile-email" value={user?.email ?? ''} readOnly disabled />
      </Field>
      <div>
        <Button type="submit" disabled={busy || name.trim() === user?.name}>
          {busy && <Loader2 className="animate-spin" />}
          Save name
        </Button>
      </div>
    </form>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const check = passwordSchema.safeParse(next);
        if (!check.success) return setError(check.error.issues[0]?.message ?? 'Choose a stronger password.');
        setBusy(true);
        setError(null);
        try {
          await apiService.changePassword({ current_password: current, new_password: next });
          setCurrent('');
          setNext('');
          toast.success('Password changed', { description: 'Other devices have been signed out.' });
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Could not change the password.');
        } finally {
          setBusy(false);
        }
      }}
    >
      {error && <Notice tone="error">{error}</Notice>}
      <Field label="Current password" htmlFor="pw-current">
        <PasswordInput id="pw-current" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
      </Field>
      <Field label="New password" htmlFor="pw-new" hint="At least 10 characters.">
        <PasswordInput id="pw-new" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
      </Field>
      <div>
        <Button type="submit" disabled={busy || !current || !next}>
          {busy && <Loader2 className="animate-spin" />}
          Change password
        </Button>
      </div>
    </form>
  );
}

function Appearance() {
  const { preference, setPreference } = useTheme();
  const options = [
    ['light', 'Light', Sun],
    ['dark', 'Dark', Moon],
    ['system', 'Match system', Monitor],
  ] as const;
  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2">
      {options.map(([value, label, Icon]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={preference === value}
          onClick={() => setPreference(value)}
          className={cn(
            'flex flex-col items-center gap-2 rounded-lg border px-3 py-4 text-body transition-colors',
            preference === value ? 'border-intaglio bg-tint text-ink' : 'border-rule bg-plate text-ink-2 hover:border-rule-strong',
          )}
        >
          <Icon className="size-5" strokeWidth={1.5} />
          {label}
        </button>
      ))}
    </div>
  );
}

function DangerZone() {
  const { clear } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyBusy, setHistoryBusy] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rule bg-plate p-4">
        <div>
          <p className="text-body font-medium text-ink">Clear run history</p>
          <p className="text-small text-ink-2">Removes the automatic log of runs. Saved analyses stay.</p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          disabled={historyBusy}
          onClick={async () => {
            setHistoryBusy(true);
            try {
              await apiService.clearHistory();
              toast.success('Run history cleared');
            } catch (err) {
              toast.error(err instanceof Error ? err.message : 'Could not clear history.');
            } finally {
              setHistoryBusy(false);
            }
          }}
        >
          Clear history
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-loss/40 bg-plate p-4">
        <div>
          <p className="text-body font-medium text-ink">Delete account</p>
          <p className="text-small text-ink-2">Permanently deletes your account, saved analyses and history.</p>
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="danger" size="sm">
              <Trash2 />
              Delete account
            </Button>
          </DialogTrigger>
          <DialogContent>
            <form
              className="flex flex-col gap-5"
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError(null);
                try {
                  await apiService.deleteAccount({ password });
                  clear();
                  toast.success('Account deleted');
                  navigate('/', { replace: true });
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Could not delete the account.');
                  setBusy(false);
                }
              }}
            >
              <DialogHeader>
                <DialogTitle>Delete your account?</DialogTitle>
                <DialogDescription>
                  This permanently removes the account, every saved analysis and the run history. It
                  cannot be undone.
                </DialogDescription>
              </DialogHeader>
              <Field label="Confirm with your password" htmlFor="delete-pw" error={error ?? undefined}>
                <PasswordInput id="delete-pw" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </Field>
              <DialogFooter>
                <Button type="submit" variant="danger" disabled={busy || !password}>
                  {busy && <Loader2 className="animate-spin" />}
                  Delete permanently
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

/** Account settings: profile, password, theme and deletion. */
export default function Settings() {
  return (
    <>
      <PageHeader title="Settings" lede="Your profile, password, appearance and data." />
      <div className="plate px-4 py-8 sm:px-8">
        <SettingsSection title="Profile" description="How you appear in the workspace.">
          <Profile />
        </SettingsSection>
        <SettingsSection title="Password" description="Changing it signs out every other device.">
          <ChangePassword />
        </SettingsSection>
        <SettingsSection title="Appearance" description="Light certificate paper or the dark night proof.">
          <Appearance />
        </SettingsSection>
        <SettingsSection title="Data" description="Remove history or the whole account.">
          <DangerZone />
        </SettingsSection>
      </div>
    </>
  );
}
