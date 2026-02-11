import { defineAction } from 'astro:actions';
import type { ActionAPIContext } from 'astro:actions';
import { z } from 'astro:schema';
import { eq } from 'drizzle-orm';
import type { D1Database } from '@cloudflare/workers-types';
import {
  getDb,
  hashPassword,
  roles,
  users,
  retailers,
  staff,
  tourPlans,
  planRuns,
} from 'tour-planner-db';
import type { RoleDef, User, Retailer, Staff, TourPlan } from '../types';

const mapRole = (role: typeof roles.$inferSelect): RoleDef => ({
  id: role.id,
  name: role.name,
  description: role.description,
  permissions: JSON.parse(role.permissions) as RoleDef['permissions'],
  isSystem: Boolean(role.isSystem),
});

const mapUser = (user: typeof users.$inferSelect): User => ({
  id: user.id,
  username: user.username,
  name: user.name,
  role: user.role,
  avatarUrl: user.avatarUrl ?? undefined,
});

const mapRetailer = (retailer: typeof retailers.$inferSelect): Retailer => {
  let priority = retailer.priority as Retailer['priority'];
  if (retailer.priority === 'A') priority = 'HIGH';
  if (retailer.priority === 'B') priority = 'MEDIUM';
  if (retailer.priority === 'C') priority = 'LOW';

  return {
    id: retailer.id,
    name: retailer.name,
    address: retailer.address,
    priority,
    lat: retailer.lat,
    lng: retailer.lng,
    lastVisit: retailer.lastVisit ?? undefined,
    contactName: retailer.contactName ?? undefined,
    contactPhone: retailer.contactPhone ?? undefined,
  };
};

const mapStaff = (member: typeof staff.$inferSelect): Staff => ({
  id: member.id,
  name: member.name,
  email: member.email,
  region: member.region,
  role: member.role,
});

const mapTourPlan = (plan: typeof tourPlans.$inferSelect): TourPlan => ({
  id: plan.id,
  name: plan.name,
  createdAt: plan.createdAt,
  createdBy: plan.createdBy,
  startDate: plan.startDate,
  endDate: plan.endDate,
  status: plan.status as TourPlan['status'],
  routes: JSON.parse(plan.routes) as TourPlan['routes'],
});

const getDbFromContext = (context: ActionAPIContext) => {
  const runtime = context.locals.runtime as { env?: { DB?: D1Database } } | undefined;
  return getDb(runtime?.env?.DB ?? null);
};

export const server = {
  getRoles: defineAction({
    handler: async (_input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      const data = await db.select().from(roles);
      return data.map(mapRole);
    },
  }),
  createRole: defineAction({
    input: z.object({
      name: z.string().min(1),
      description: z.string().default(''),
      permissions: z.array(z.string()),
    }),
    handler: async (input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      const id = `role-${crypto.randomUUID()}`;
      await db.insert(roles).values({
        id,
        name: input.name.toUpperCase(),
        description: input.description,
        permissions: JSON.stringify(Array.from(new Set(input.permissions))),
        isSystem: false,
      });
      const created = await db.select().from(roles).where(eq(roles.id, id));
      return mapRole(created[0]);
    },
  }),
  updateRole: defineAction({
    input: z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      description: z.string().default(''),
      permissions: z.array(z.string()),
    }),
    handler: async (input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      await db
        .update(roles)
        .set({
          name: input.name.toUpperCase(),
          description: input.description,
          permissions: JSON.stringify(Array.from(new Set(input.permissions))),
        })
        .where(eq(roles.id, input.id));
      const updated = await db.select().from(roles).where(eq(roles.id, input.id));
      return mapRole(updated[0]);
    },
  }),
  deleteRole: defineAction({
    input: z.object({ id: z.string().min(1) }),
    handler: async (input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      const existing = await db.select().from(roles).where(eq(roles.id, input.id));
      if (existing[0]?.isSystem) {
        throw new Error('System roles cannot be deleted.');
      }
      await db.delete(roles).where(eq(roles.id, input.id));
      return { success: true };
    },
  }),
  getUsers: defineAction({
    handler: async (_input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      const data = await db.select().from(users);
      return data.map(mapUser);
    },
  }),
  createUser: defineAction({
    input: z.object({
      name: z.string().min(1),
      username: z.string().min(1),
      role: z.string().min(1),
      avatarUrl: z.string().optional(),
      password: z.string().optional(),
    }),
    handler: async (input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      const id = `u-${crypto.randomUUID()}`;
      const passwordHash = await hashPassword(input.password ?? 'password');
      await db.insert(users).values({
        id,
        username: input.username,
        name: input.name,
        role: input.role,
        avatarUrl: input.avatarUrl ?? null,
        passwordHash,
      });
      const created = await db.select().from(users).where(eq(users.id, id));
      return mapUser(created[0]);
    },
  }),
  updateUser: defineAction({
    input: z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      username: z.string().min(1),
      role: z.string().min(1),
      avatarUrl: z.string().optional(),
      password: z.string().optional(),
    }),
    handler: async (input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      const updateData: Partial<typeof users.$inferInsert> = {
        name: input.name,
        username: input.username,
        role: input.role,
        avatarUrl: input.avatarUrl ?? null,
      };
      if (input.password) {
        updateData.passwordHash = await hashPassword(input.password);
      }
      await db.update(users).set(updateData).where(eq(users.id, input.id));
      const updated = await db.select().from(users).where(eq(users.id, input.id));
      return mapUser(updated[0]);
    },
  }),
  deleteUser: defineAction({
    input: z.object({ id: z.string().min(1) }),
    handler: async (input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      await db.delete(users).where(eq(users.id, input.id));
      return { success: true };
    },
  }),
  login: defineAction({
    input: z.object({
      username: z.string().min(1),
      password: z.string().min(1),
    }),
    handler: async (input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      const found = await db.select().from(users).where(eq(users.username, input.username));
      const user = found[0];
      if (!user) {
        return null;
      }
      const passwordHash = await hashPassword(input.password);
      if (passwordHash !== user.passwordHash) {
        return null;
      }
      return mapUser(user);
    },
  }),
  getDashboardData: defineAction({
    handler: async (_input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      const [roleRows, userRows, retailerRows, staffRows, planRows, runRows] = await Promise.all([
        db.select().from(roles),
        db.select().from(users),
        db.select().from(retailers),
        db.select().from(staff),
        db.select().from(tourPlans),
        db.select().from(planRuns),
      ]);
      return {
        roles: roleRows.map(mapRole),
        users: userRows.map(mapUser),
        retailers: retailerRows.map(mapRetailer),
        staff: staffRows.map(mapStaff),
        plans: planRows.map(mapTourPlan),
        runs: runRows.map((run: typeof planRuns.$inferSelect) => ({
          runId: run.runId,
          month: run.month,
          year: run.year,
          createdAt: run.createdAt,
          status: run.status,
          totalRetailers: run.totalRetailers,
          totalStaff: run.totalStaff,
          totalVisits: run.totalVisits,
        })),
      };
    },
  }),
  getPlanRuns: defineAction({
    handler: async (_input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      const runs = await db.select().from(planRuns);
      return runs.map((run: typeof planRuns.$inferSelect) => ({
        run_id: run.runId,
        month: run.month,
        year: run.year,
        created_at: run.createdAt,
        status: run.status as 'draft' | 'active' | 'archived',
        total_retailers: run.totalRetailers,
        total_staff: run.totalStaff,
        total_visits: run.totalVisits,
      }));
    },
  }),
  savePlanRun: defineAction({
    input: z.object({
      run_id: z.string().min(1),
      month: z.number().min(1).max(12),
      year: z.number().min(2000),
      created_at: z.string().min(1),
      status: z.enum(['draft', 'active', 'archived']),
      total_retailers: z.number().min(0),
      total_staff: z.number().min(0),
      total_visits: z.number().min(0),
    }),
    handler: async (input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      await db
        .insert(planRuns)
        .values({
          runId: input.run_id,
          month: input.month,
          year: input.year,
          createdAt: input.created_at,
          status: input.status,
          totalRetailers: input.total_retailers,
          totalStaff: input.total_staff,
          totalVisits: input.total_visits,
        })
        .onConflictDoUpdate({
          target: planRuns.runId,
          set: {
            month: input.month,
            year: input.year,
            createdAt: input.created_at,
            status: input.status,
            totalRetailers: input.total_retailers,
            totalStaff: input.total_staff,
            totalVisits: input.total_visits,
          },
        });
      return { success: true };
    },
  }),
  saveTourPlan: defineAction({
    input: z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      createdAt: z.string().min(1),
      createdBy: z.string().min(1),
      startDate: z.string().min(1),
      endDate: z.string().min(1),
      status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']),
      routes: z.array(z.any()),
    }),
    handler: async (input, context: ActionAPIContext) => {
      const db = getDbFromContext(context);
      await db
        .insert(tourPlans)
        .values({
          id: input.id,
          name: input.name,
          createdAt: input.createdAt,
          createdBy: input.createdBy,
          startDate: input.startDate,
          endDate: input.endDate,
          status: input.status,
          routes: JSON.stringify(input.routes),
        })
        .onConflictDoUpdate({
          target: tourPlans.id,
          set: {
            name: input.name,
            createdAt: input.createdAt,
            createdBy: input.createdBy,
            startDate: input.startDate,
            endDate: input.endDate,
            status: input.status,
            routes: JSON.stringify(input.routes),
          },
        });
      return { success: true };
    },
  }),
};
