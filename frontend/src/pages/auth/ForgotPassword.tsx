import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { Loader2, MailCheck } from 'lucide-react';
import AuthLayout from './AuthLayout';
import { Field, Input } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import Notice from '@/components/common/Notice';
import { apiService } from '@/services/apiService';

const schema = z.object({ email: z.string().trim().email('Enter a valid e-mail address.') });
type Values = z.infer<typeof schema>;

/** Requests a password-reset link. The reply never reveals whether an account exists. */
export default function ForgotPassword() {
  const [sent, setSent] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async ({ email }) => {
    setServerError(null);
    try {
      const res = await apiService.forgotPassword({ email });
      setSent(res.message);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not send the link.');
    }
  });

  return (
    <AuthLayout
      title="Reset your password"
      lede="Enter the e-mail you signed up with and we will send a link that works for 30 minutes."
      footer={
        <Link to="/sign-in" className="font-medium text-intaglio underline">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <Notice tone="info" title="Check your e-mail">
          <span className="flex items-start gap-2">
            <MailCheck className="mt-0.5 size-4 shrink-0 text-intaglio" aria-hidden />
            {sent} On a local setup without e-mail, the link is printed in the backend log.
          </span>
        </Notice>
      ) : (
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
          {serverError && <Notice tone="error">{serverError}</Notice>}
          <Field label="E-mail" htmlFor="email" error={formState.errors.email?.message}>
            <Input id="email" type="email" autoComplete="email" aria-invalid={!!formState.errors.email} {...register('email')} />
          </Field>
          <Button type="submit" size="lg" disabled={formState.isSubmitting}>
            {formState.isSubmitting && <Loader2 className="animate-spin" />}
            Send reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
