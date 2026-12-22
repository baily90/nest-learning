import { z } from 'zod';

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  PORT: z.coerce.number().default(3000),
});

export function validateConfig(c: Record<string, unknown>) {
  const r = envSchema.safeParse(c);
  if (!r.success) throw new Error(r.error.message);
  return r.data;
}
