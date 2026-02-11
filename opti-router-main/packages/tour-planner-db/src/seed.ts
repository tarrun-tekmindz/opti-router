import { sql } from 'drizzle-orm';
import type { Db } from './db';
import { roles, users, retailers, staff, tourPlans } from './schema';

const defaultRoles = [
  {
    id: 'admin',
    name: 'ADMIN',
    description: 'Full system access',
    permissions: [
      'VIEW_DASHBOARD',
      'MANAGE_USERS',
      'MANAGE_ROLES',
      'MANAGE_DATA',
      'OPTIMIZE_TOURS',
      'VIEW_HISTORY',
      'MANAGE_SETTINGS',
    ],
    isSystem: true,
  },
  {
    id: 'manager',
    name: 'MANAGER',
    description: 'Can manage data and optimize tours',
    permissions: ['VIEW_DASHBOARD', 'MANAGE_DATA', 'OPTIMIZE_TOURS', 'VIEW_HISTORY'],
    isSystem: true,
  },
  {
    id: 'staff',
    name: 'STAFF',
    description: 'Can view assigned plans',
    permissions: ['VIEW_DASHBOARD', 'VIEW_HISTORY'],
    isSystem: true,
  },
];

const defaultUsers = [
  {
    id: 'u1',
    username: 'admin',
    name: 'Alice Admin',
    role: 'ADMIN',
    avatarUrl: 'https://ui-avatars.com/api/?name=Alice+Admin&background=0ea5e9&color=fff',
  },
  {
    id: 'u2',
    username: 'manager',
    name: 'Bob Manager',
    role: 'MANAGER',
    avatarUrl: 'https://ui-avatars.com/api/?name=Bob+Manager&background=8b5cf6&color=fff',
  },
  {
    id: 'u3',
    username: 'staff',
    name: 'Charlie Staff',
    role: 'STAFF',
    avatarUrl: 'https://ui-avatars.com/api/?name=Charlie+Staff&background=10b981&color=fff',
  },
];

const defaultRetailers = [
  {
    id: 'r1',
    name: 'Downtown Supermarket',
    address: '123 Main St',
    priority: 'HIGH',
    lat: 40.7128,
    lng: -74.006,
    lastVisit: '2023-10-01',
    contactName: 'David Storeman',
    contactPhone: '(555) 123-4567',
  },
  {
    id: 'r2',
    name: 'Westside Grocers',
    address: '456 West Ave',
    priority: 'MEDIUM',
    lat: 40.73,
    lng: -74.01,
    lastVisit: '2023-10-05',
    contactName: 'Sarah West',
    contactPhone: '(555) 987-6543',
  },
  {
    id: 'r3',
    name: 'East Village Mart',
    address: '789 East Blvd',
    priority: 'LOW',
    lat: 40.72,
    lng: -73.99,
    contactName: 'Ed East',
    contactPhone: '(555) 555-5555',
  },
  {
    id: 'r4',
    name: 'Harlem Bodega',
    address: '101 Harlem Way',
    priority: 'HIGH',
    lat: 40.8115,
    lng: -73.9465,
    lastVisit: '2023-09-20',
    contactName: 'Harry Harlem',
    contactPhone: '(555) 111-2222',
  },
  {
    id: 'r5',
    name: 'Brooklyn Heights Deli',
    address: '202 Bridge St',
    priority: 'MEDIUM',
    lat: 40.696,
    lng: -73.9933,
    contactName: 'Brooke Lynn',
    contactPhone: '(555) 333-4444',
  },
];

const defaultStaff = [
  { id: 's1', name: 'John Doe', email: 'john@example.com', region: 'Downtown', role: 'STAFF' },
  { id: 's2', name: 'Jane Smith', email: 'jane@example.com', region: 'Uptown', role: 'STAFF' },
  { id: 's3', name: 'Mike Johnson', email: 'mike@example.com', region: 'Brooklyn', role: 'STAFF' },
];

const defaultPlans = [
  {
    id: 'p1',
    name: 'Q4 Kickoff Plan',
    createdAt: new Date().toISOString(),
    createdBy: 'u2',
    startDate: '2023-11-01',
    endDate: '2023-11-07',
    status: 'PUBLISHED',
    routes: '[]',
  },
];

const toHex = (buffer: ArrayBuffer) => {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

export const hashPassword = async (password: string) => {
  const data = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return toHex(digest);
};

export const ensureSeed = async (db: Db) => {
  const result = await db.select().from(roles).limit(1);
  if (result.length > 0) {
    return;
  }

  await db.insert(roles).values(
    defaultRoles.map((role) => ({
      ...role,
      permissions: JSON.stringify(role.permissions),
    }))
  );

  const passwordHash = await hashPassword('password');
  await db.insert(users).values(
    defaultUsers.map((user) => ({
      ...user,
      passwordHash,
    }))
  );

  await db.insert(retailers).values(defaultRetailers);
  await db.insert(staff).values(defaultStaff);
  await db.insert(tourPlans).values(defaultPlans);
};
