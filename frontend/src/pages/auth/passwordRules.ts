import { z } from 'zod';

export const PASSWORD_MIN = 10;

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters.`)
  .max(256, 'Use at most 256 characters.')
  .refine((v) => new Set(v).size >= 4, 'Use a wider variety of characters.');

/** Rough strength from length and character variety; guidance only, the server enforces the rules. */
export function passwordStrength(value: string): { score: 0 | 1 | 2 | 3; label: string } {
  if (value.length < PASSWORD_MIN) return { score: 0, label: `At least ${PASSWORD_MIN} characters` };
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(value)).length;
  if (value.length >= 16 || (value.length >= 12 && classes >= 3)) return { score: 3, label: 'Strong' };
  if (classes >= 2) return { score: 2, label: 'Good' };
  return { score: 1, label: 'Acceptable, longer is better' };
}
