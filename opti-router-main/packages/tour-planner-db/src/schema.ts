import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

export const roles = sqliteTable('roles', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  permissions: text('permissions').notNull(),
  isSystem: integer('is_system', { mode: 'boolean' }).notNull().default(false),
});

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  username: text('username').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  avatarUrl: text('avatar_url'),
  passwordHash: text('password_hash').notNull(),
});

export const retailers = sqliteTable('retailers', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  address: text('address').notNull(),
  priority: text('priority').notNull(),
  lat: real('lat').notNull(),
  lng: real('lng').notNull(),
  lastVisit: text('last_visit'),
  contactName: text('contact_name'),
  contactPhone: text('contact_phone'),
});

export const staff = sqliteTable('staff', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  region: text('region').notNull(),
  role: text('role').notNull(),
});

export const tourPlans = sqliteTable('tour_plans', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  createdAt: text('created_at').notNull(),
  createdBy: text('created_by').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  status: text('status').notNull(),
  routes: text('routes').notNull(),
});

export const planRuns = sqliteTable('plan_runs', {
  runId: text('run_id').primaryKey(),
  month: integer('month').notNull(),
  year: integer('year').notNull(),
  createdAt: text('created_at').notNull(),
  status: text('status').notNull(),
  totalRetailers: integer('total_retailers').notNull(),
  totalStaff: integer('total_staff').notNull(),
  totalVisits: integer('total_visits').notNull(),
});
