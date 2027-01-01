import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  role: text('role').notNull().default('owner'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const brandProfiles = pgTable('brand_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const aiSettings = pgTable('ai_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const stackCosts = pgTable('stack_costs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  data: jsonb('data').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const products = pgTable(
  'products',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    externalId: text('external_id').notNull(),
    name: text('name').notNull(),
    category: text('category').notNull().default('Accounting'),
    currency: text('currency').notNull().default('NGN'),
    price: doublePrecision('price').notNull(),
    cohortDate: text('cohort_date').notNull(),
    durationWeeks: integer('duration_weeks').notNull().default(4),
    checkoutUrl: text('checkout_url').notNull(),
    active: boolean('active').notNull().default(true),
    data: jsonb('data').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('products_user_external_idx').on(table.userId, table.externalId),
  ]
);

export const campaigns = pgTable(
  'campaigns',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    externalId: text('external_id').notNull(),
    name: text('name').notNull(),
    status: text('status').notNull().default('active'),
    postsPublished: integer('posts_published').notNull().default(0),
    data: jsonb('data').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('campaigns_user_external_idx').on(table.userId, table.externalId),
  ]
);

export const aiModelPool = pgTable(
  'ai_model_pool',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    externalId: text('external_id').notNull(),
    label: text('label').notNull(),
    provider: text('provider').notNull(),
    enabled: boolean('enabled').notNull().default(true),
    data: jsonb('data').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('ai_model_pool_user_external_idx').on(table.userId, table.externalId),
  ]
);

export const factCheckLogs = pgTable(
  'fact_check_logs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    externalId: text('external_id').notNull(),
    softwareName: text('software_name').notNull(),
    platform: text('platform').notNull(),
    passed: boolean('passed').notNull(),
    issueCount: integer('issue_count').notNull().default(0),
    retried: boolean('retried').notNull().default(false),
    summary: text('summary').notNull(),
    data: jsonb('data').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('fact_check_logs_user_external_idx').on(table.userId, table.externalId),
  ]
);

export const usersRelations = relations(users, ({ one, many }) => ({
  brandProfile: one(brandProfiles, {
    fields: [users.id],
    references: [brandProfiles.userId],
  }),
  aiSetting: one(aiSettings, {
    fields: [users.id],
    references: [aiSettings.userId],
  }),
  stackCost: one(stackCosts, {
    fields: [users.id],
    references: [stackCosts.userId],
  }),
  products: many(products),
  campaigns: many(campaigns),
  aiModels: many(aiModelPool),
  factCheckLogs: many(factCheckLogs),
}));

export const productsRelations = relations(products, ({ one }) => ({
  owner: one(users, {
    fields: [products.userId],
    references: [users.id],
  }),
}));

export const campaignsRelations = relations(campaigns, ({ one }) => ({
  owner: one(users, {
    fields: [campaigns.userId],
    references: [users.id],
  }),
}));

export const aiModelPoolRelations = relations(aiModelPool, ({ one }) => ({
  owner: one(users, {
    fields: [aiModelPool.userId],
    references: [users.id],
  }),
}));

export const factCheckLogsRelations = relations(factCheckLogs, ({ one }) => ({
  owner: one(users, {
    fields: [factCheckLogs.userId],
    references: [users.id],
  }),
}));
