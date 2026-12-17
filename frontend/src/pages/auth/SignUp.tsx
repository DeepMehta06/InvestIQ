import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import AuthLayout from './AuthLayout';
import PasswordInput from './PasswordInput';
import { passwordSchema, passwordStrength } from './passwordRules';
import { Field, Input } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import Notice from '@/components/common/Notice';
import { useAuth } from '@/auth/AuthContext';
import { cn } from '@/lib/utils';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(120),
  email: z.string().trim().email('Enter a valid e-mail address.'),
  password: passwordSchema,
});
type Values = z.infer<typeof schema>;

/** Account creation. Signs the user in on success. */
export default function SignUp() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState, watch } = useForm<Values>({ resolver: zodResolver(schema) });
  const strength = passwordStrength(watch('password') ?? '');

  const onSubmit = handleSubmit(async ({ name, email, password }) => {
    setServerError(null);
    try {
      await signUp(name, email, password);
      navigate('/app', { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not create the account.');
    }
  });

  return (
    <AuthLayout
      title="Create your workspace"
      lede="Save portfolios, keep a history of experiments and export reports."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/sign-in" className="font-medium text-intaglio underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
        {serverError && <Notice tone="error">{serverError}</Notice>}
        <Field label="Name" htmlFor="name" error={formState.errors.name?.message}>
          <Input id="name" autoComplete="name" aria-invalid={!!formState.errors.name} {...register('name')} />
        </Field>
        <Field label="E-mail" htmlFor="email" error={formState.errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!formState.errors.email} {...register('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={formState.errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            aria-invalid={!!formState.errors.password}
            aria-describedby="password-strength"
            {...register('password')}
          />
          <div id="password-strength" className="flex items-center gap-2" aria-live="polite">
            <span className="flex flex-1 gap-1" aria-hidden>
              {[1, 2, 3].map((i) => (
                <span
                  key={i}
                  className={cn('h-1 flex-1 rounded-full', strength.score >= i ? 'bg-intaglio' : 'bg-sunk')}
                />
              ))}
            </span>
            <span className="text-small text-ink-2">{strength.label}</span>
          </div>
        </Field>
        <Button type="submit" size="lg" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <Loader2 className="animate-spin" />}
          {formState.isSubmitting ? 'Creating account' : 'Create account'}
        </Button>
        <p className="text-small text-ink-2">
          Passwords are stored as argon2 hashes and the session lives in a secure cookie. InvestIQ
          stores your saved analyses only.
        </p>
      </form>
    </AuthLayout>
  );
}
