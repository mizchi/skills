import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { drizzle } from 'drizzle-orm/d1';

// The schema CLI reads the adapter and options without a live D1 binding.
export const auth = betterAuth({
  baseURL: 'https://schema.example.invalid',
  database: drizzleAdapter(drizzle({} as Parameters<typeof drizzle>[0]), { provider: 'sqlite' }),
  emailAndPassword: { enabled: true },
});
