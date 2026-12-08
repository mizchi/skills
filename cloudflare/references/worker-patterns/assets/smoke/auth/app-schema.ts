import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';
import { user } from './auth-schema';

export const privateCounter = sqliteTable('private_counter', {
  ownerId: text('owner_id').primaryKey().notNull().references(() => user.id, { onDelete: 'cascade' }),
  value: integer('value').notNull().default(0),
  label: text('label').notNull().default('counter'),
});
