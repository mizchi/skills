import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  schema: ['./auth/auth-schema.ts', './auth/app-schema.ts'],
  out: './drizzle',
});
