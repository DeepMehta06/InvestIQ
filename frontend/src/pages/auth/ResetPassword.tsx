import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import AuthLayout from './AuthLayout';
import PasswordInput from './PasswordInput';
import { passwordSchema } from './passwordRules';
import { Field } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import Notice from '@/components/common/Notice';
import { apiService } from '@/services/apiService';
import { useAuth } from '@/auth/AuthContext';

const schema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: 'The two passwords differ.', path: ['confirm'] });
type Values = z.infer<typeof schema>;

/** Sets a new password from the one-time token in the link's fragment (never sent in a URL query). */
export default function ResetPassword() {
  const token = useMemo(() => window.location.hash.replace(/^#/, ''), []);
  const navigate = useNavigate();
  const { clear } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async ({ password }) => {
    setServerError(null);
    try {
      await apiService.resetPassword({ token, password });
      clear();
      window.history.replaceState(null, '', '/reset-password');
      toast.success('Password changed. Sign in with your new password.');
      navigate('/sign-in', { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not reset the password.');
    }
  });

  return (
    <AuthLayout
      title="Choose a new password"
      lede="Every device signed in to this account will be signed out."
      footer={
        <Link to="/forgot-password" className="font-medium text-intaglio underline">
          Request a new link
        </Link>
      }
    >
      {token.length < 20 ? (
        <Notice tone="error" title="This link is incomplete">
          Open the full link from your e-mail, or request a new one.
        </Notice>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          {serverError && <Notice tone="error">{serverError}</Notice>}
          <Field label="New password" htmlFor="password" error={formState.errors.password?.message}>
            <PasswordInput id="password" autoComplete="new-password" {...register('password')} />
          </Field>
          <Field label="Repeat new password" htmlFor="confirm" error={formState.errors.confirm?.message}>
            <PasswordInput id="confirm" autoComplete="new-password" {...register('confirm')} />
          </Field>
          <Button type="submit" size="lg" disabled={formState.isSubmitting}>
            {formState.isSubmitting && <Loader2 className="animate-spin" />}
            Change password
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
