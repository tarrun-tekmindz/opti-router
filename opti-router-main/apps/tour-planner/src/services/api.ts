const API_BASE_URL = 'http://localhost:8000/api';

async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  const headers = new Headers(options?.headers);

  if (!(options?.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    throw new Error(`API Error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

// Request Types
export interface CreateRetailerRequest {
  name: string;
  city: string;
  state: string;
  class: 'A' | 'B' | 'C';
  latitude: number;
  longitude: number;
}

export interface CreateStaffRequest {
  name: string;
  city: string;
  state: string;
  baseLatitude: number;
  baseLongitude: number;
  monthlyVisitTarget: number;
}

// Staff API
export const staffApi = {
  list: (params?: { page?: number; page_size?: number; city?: string }) => {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.page_size) query.append('page_size', params.page_size.toString());
    if (params?.city) query.append('city', params.city);
    return fetchApi<StaffListResponse>(`/staff?${query.toString()}`);
  },

  get: (staffId: string) => fetchApi<StaffResponse>(`/staff/${staffId}`),

  create: (staff: CreateStaffRequest) =>
    fetchApi<StaffResponse>('/staff', {
      method: 'POST',
      body: JSON.stringify(staff),
    }),
};

// Retailers API
export const retailersApi = {
  list: (params?: { page?: number; page_size?: number; retailer_class?: string; city?: string; staff_id?: string }) => {
    const query = new URLSearchParams();
    if (params?.page) query.append('page', params.page.toString());
    if (params?.page_size) query.append('page_size', params.page_size.toString());
    if (params?.retailer_class) query.append('retailer_class', params.retailer_class);
    if (params?.city) query.append('city', params.city);
    if (params?.staff_id) query.append('staff_id', params.staff_id);
    return fetchApi<RetailerListResponse>(`/retailers?${query.toString()}`);
  },

  get: (retailerId: string) => fetchApi<RetailerResponse>(`/retailers/${retailerId}`),

  create: (retailer: CreateRetailerRequest) =>
    fetchApi<RetailerResponse>('/retailers', {
      method: 'POST',
      body: JSON.stringify(retailer),
    }),

  getGeoJson: (params?: { city?: string; retailer_class?: string; staff_id?: string }) => {
    const query = new URLSearchParams();
    if (params?.city) query.append('city', params.city);
    if (params?.retailer_class) query.append('retailer_class', params.retailer_class);
    if (params?.staff_id) query.append('staff_id', params.staff_id);
    return fetchApi<Record<string, unknown>>(`/map/retailers?${query.toString()}`);
  },
};

// Optimization API
export const optimizeApi = {
  trigger: (request: OptimizationRequest) =>
    fetchApi<{ run_id: string }>('/optimize', {
      method: 'POST',
      body: JSON.stringify(request),
    }),

  getStatus: (runId: string) =>
    fetchApi<OptimizationStatusResponse>(`/optimize/${runId}/status`),

  getResult: (runId: string) =>
    fetchApi<OptimizationResultResponse>(`/optimize/${runId}/result`),
};

// Tour Plans API
export const tourPlansApi = {
  getSummary: (runId: string) =>
    fetchApi<TourPlanSummaryResponse>(`/tour-plans/${runId}/summary`),

  getStaffDash: (runId: string) =>
    fetchApi<StaffDashboardResponse>(`/tour-plans/${runId}/staffdash`),

  getStaffPlan: (runId: string, staffId: string) =>
    fetchApi<StaffScheduleResponse>(`/tour-plans/${runId}/staff/${staffId}`),

  getDayPlan: (runId: string, staffId: string, dayNumber: number) =>
    fetchApi<DayPlanResponse>(`/tour-plans/${runId}/staff/${staffId}/day/${dayNumber}`),

  getStats: (runId: string) =>
    fetchApi<TourPlanStatsResponse>(`/tour-plans/${runId}/stats`),

  getTerritories: (runId: string) =>
    fetchApi<TerritoriesResponse>(`/tour-plans/${runId}/territories`),
};

// Upload API
export const uploadApi = {
  retailers: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return fetchApi<UploadResponse>('/upload/retailers', {
      method: 'POST',
      body: formData,
    });
  },

  staff: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return fetchApi<UploadResponse>('/upload/staff', {
      method: 'POST',
      body: formData,
    });
  },
};

// Export API
export const exportApi = {
  excel: (runId: string) => `${API_BASE_URL}/export/${runId}/excel`,
  staffCsv: (runId: string, staffId: string) => `${API_BASE_URL}/export/${runId}/staff/${staffId}`,
  allStaffZip: (runId: string) => `${API_BASE_URL}/export/${runId}/all-staff-zip`,
};

// Response Types
export interface StaffListResponse {
  success: boolean;
  data: StaffResponse[];
  total: number;
  page: number;
  pageSize: number;
  error?: string;
}

export interface StaffResponse {
  staffId: string;
  name: string;
  baseLatitude: number;
  baseLongitude: number;
  city: string;
  state: string;
  assignedRetailerCount: number;
  totalMonthlyVisits: number;
}

export interface RetailerListResponse {
  success: boolean;
  data: RetailerResponse[];
  total: number;
  page: number;
  pageSize: number;
  error?: string;
}

export interface RetailerResponse {
  retailerId: string;
  name: string;
  latitude: number;
  longitude: number;
  class: 'A' | 'B' | 'C';
  city: string;
  state: string;
  currentStaffId?: string;
  assignedStaffId?: string;
  distanceToBaseKm?: number;
}

export interface OptimizationRequest {
  month: number;
  year: number;
  maxVisitsPerDay?: number;
  maxDistanceKm?: number;
  roadFactor?: number;
}

export interface OptimizationStatusResponse {
  runId: string;
  status: 'running' | 'completed' | 'failed';
  progress: number;
  currentStep: string;
  errorMessage?: string;
}

export interface Visit {
  retailer_id: string;
  retailer_name?: string;
  retailer_class?: 'A' | 'B' | 'C';
  arrival_time?: string;
  distance_from_prev?: number;
  cumulative_distance?: number;
  order: number;
}

export interface DaySchedule {
  day_number: number;
  date: string;
  visits: Visit[];
  total_distance: number;
  estimated_duration?: number;
}

export interface StaffSchedule {
  staff_id: string;
  staff_name?: string;
  days: DaySchedule[];
  total_visits: number;
  total_distance: number;
}

export interface OptimizationResultResponse {
  run_id: string;
  month: number;
  year: number;
  created_at: string;
  status: 'draft' | 'active' | 'archived';
  parameters: OptimizationRequest;
  schedules: StaffSchedule[];
  stats: {
    total_retailers: number;
    total_staff: number;
    total_visits: number;
    coverage_percentage: number;
    class_coverage: {
      A: number;
      B: number;
      C: number;
    };
  };
}

export interface StaffSummary {
  staffId: string;
  staffName: string;
  totalRetailers: number;
  totalVisits: number;
  avgDailyDistanceKm: number;
  maxDailyDistanceKm: number;
  unservedCount: number;
}

export interface TourPlanSummaryResponse {
  success: boolean;
  data: StaffSummary[];
  totalStaff: number;
  error?: string | null;
}

export interface StaffDashboardData {
  staffId: string;
  staffName: string;
  totalVisits: number;
  totalRetailers: number;
  visitsToday: number;
  completedToday: number;
  distanceTodayKm: number;
  nextRetailer: string;
  lastSync: string;
}

export interface StaffDashboardResponse {
  success: boolean;
  data: StaffDashboardData;
  error?: string | null;
}

export interface StaffScheduleResponse extends StaffSchedule {
  run_id: string;
  month: number;
  year: number;
}

export interface DayPlanResponse {
  run_id: string;
  staff_id: string;
  staff_name: string;
  day_number: number;
  date: string;
  visits: Visit[];
  total_distance: number;
  estimated_duration: number;
  route_polyline?: string;
}

export interface TourPlanStatsResponse {
  run_id: string;
  month: number;
  year: number;
  total_retailers: number;
  total_staff: number;
  total_visits: number;
  coverage_percentage: number;
  class_coverage: {
    A: number;
    B: number;
    C: number;
  };
  staff_stats: {
    staff_id: string;
    staff_name: string;
    total_visits: number;
    total_distance: number;
    avg_visits_per_day: number;
  }[];
}

export interface Territory {
  staff_id: string;
  staff_name: string;
  retailers: RetailerResponse[];
  boundary: [number, number][];
  center: [number, number];
  area_km2?: number;
}

export interface TerritoriesResponse {
  run_id: string;
  territories: Territory[];
}

export interface UploadResponse {
  success: boolean;
  message: string;
  totalRecords: number;
  validRecords: number;
  invalidRecords: number;
  errors: string[];
}
