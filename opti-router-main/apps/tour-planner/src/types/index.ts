// Legacy types for backwards compatibility with existing components
export type Permission = 
  | 'VIEW_DASHBOARD'
  | 'MANAGE_USERS'
  | 'MANAGE_ROLES'
  | 'MANAGE_DATA'
  | 'OPTIMIZE_TOURS'
  | 'VIEW_HISTORY'
  | 'MANAGE_SETTINGS';

export interface RoleDef {
  id: string;
  name: string;
  description: string;
  permissions: Permission[];
  isSystem?: boolean;
}

export type Role = string;

export interface User {
  id: string;
  username: string;
  name: string;
  role: Role;
  avatarUrl?: string;
}

// Legacy Retailer (used by existing components)
export interface Retailer {
  id: string;
  name: string;
  address: string;
  priority: 'HIGH' | 'MEDIUM' | 'LOW';
  lat: number;
  lng: number;
  lastVisit?: string;
  contactName?: string;
  contactPhone?: string;
}

// Legacy Staff (used by existing components)
export interface Staff {
  id: string;
  name: string;
  email: string;
  region: string;
  role: Role;
}

// Legacy Visit (used by existing components)
export interface Visit {
  id: string;
  retailerId: string;
  status: 'PENDING' | 'COMPLETED' | 'SKIPPED';
  scheduledTime: string;
  notes?: string;
}

// Legacy DailyRoute (used by existing components)
export interface DailyRoute {
  staffId: string;
  date: string;
  visits: Visit[];
  totalDistanceKm: number;
}

// Legacy TourPlan (used by existing components)
export interface TourPlan {
  id: string;
  name: string;
  createdAt: string;
  createdBy: string;
  startDate: string;
  endDate: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  routes: DailyRoute[];
}

export interface OptimizationParams {
  startDate: string;
  endDate: string;
  selectedStaffIds: string[];
  focusRegion?: string;
}

// Re-export API types for convenience
export * from '../services/api';
