import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Card, Button, Badge } from '@elements';
import { actions } from 'astro:actions';
import { useAuth } from '../features/auth/hooks/useAuth';
import type { Retailer, TourPlan, Staff, User, RoleDef } from '../types';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area
} from 'recharts';
import {
  Users, Store, Map, TrendingUp, Activity, Shield, Server,
  CheckCircle, Navigation, AlertCircle
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type StatCardProps = {
  title: string;
  value: ReactNode;
  icon: LucideIcon;
  color: string;
  subtext?: string;
};

const StatCard = ({ title, value, icon: Icon, color, subtext }: StatCardProps) => (
  <Card className="flex items-start space-x-4 transition-all hover:shadow-md">
    <div className={`p-3 rounded-xl ${color} shadow-sm`}>
      <Icon className="w-6 h-6 text-white" />
    </div>
    <div className="flex-1">
      <p className="text-sm text-slate-500 font-medium">{title}</p>
      <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
      {subtext && <p className="text-xs text-slate-400 mt-1">{subtext}</p>}
    </div>
  </Card>
);

const WelcomeHeader = ({ user }: { user: User | null }) => (
  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
    <div>
      <h1 className="text-2xl font-bold text-slate-900">
        Welcome back, {user?.name.split(' ')[0]} 👋
      </h1>
      <p className="text-slate-500">
        Here is what's happening with your {user?.role === 'STAFF' ? 'assignments' : 'operations'} today.
      </p>
    </div>
    <div className="text-right hidden md:block">
      <p className="text-sm font-medium text-slate-900">
        {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
      </p>
      <p className="text-xs text-slate-500">System Status: <span className="text-green-600 font-bold">Operational</span></p>
    </div>
  </div>
);

const AdminDashboard = ({ users, roles, runs }: { users: User[]; roles: RoleDef[]; runs: any[] }) => {
  const activityData = runs.length > 0
    ? runs.slice(-10).map(r => ({
      name: `Run ${r.runId.substring(0, 4)}`,
      visits: r.totalVisits,
      staff: r.totalStaff
    }))
    : [
      { name: 'Mon', visits: 450, staff: 15 },
      { name: 'Tue', visits: 510, staff: 18 },
      { name: 'Wed', visits: 390, staff: 14 },
      { name: 'Thu', visits: 560, staff: 20 },
      { name: 'Fri', visits: 620, staff: 22 },
      { name: 'Sat', visits: 210, staff: 8 },
      { name: 'Sun', visits: 180, staff: 6 },
    ];

  const logs = runs.slice(0, 5).map(r => ({
    id: r.runId,
    action: 'Optimization Run',
    user: 'SYSTEM',
    detail: `Run ${r.runId} completed with ${r.totalVisits} visits`,
    time: r.createdAt
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Users" value={users.length} icon={Users} color="bg-indigo-600" subtext="+0 this week" />
        <StatCard title="System Roles" value={roles.length} icon={Shield} color="bg-purple-600" subtext="Policy Active" />
        <StatCard title="Recent Runs" value={runs.length} icon={Server} color="bg-emerald-600" subtext="Optimization History" />
        <StatCard title="Total Visits" value={runs.reduce((acc, r) => acc + (r.totalVisits || 0), 0)} icon={Activity} color="bg-blue-600" subtext="Accumulated" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 min-h-[400px]">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-slate-900">Optimization Activity (Visits)</h3>
            <div className="flex items-center space-x-2 text-xs text-slate-500">
              <span className="flex items-center"><div className="w-3 h-3 bg-sky-500 rounded-full mr-1"></div> Visits</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={300}>
            <AreaChart data={activityData}>
              <defs>
                <linearGradient id="colorVisits" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.1} />
                  <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
              <RechartsTooltip
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              />
              <Area type="monotone" dataKey="visits" stroke="#0ea5e9" strokeWidth={2} fillOpacity={1} fill="url(#colorVisits)" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card>
          <h3 className="text-lg font-bold text-slate-900 mb-4">Audit Logs</h3>
          <div className="space-y-4">
            {logs.map((log) => (
              <div key={log.id} className="flex items-start space-x-3 pb-3 border-b border-slate-50 last:border-0 last:pb-0">
                <div className="w-2 h-2 mt-2 rounded-full bg-slate-300 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium text-slate-900">{log.action}</p>
                  <p className="text-xs text-slate-500">{log.detail}</p>
                  <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-wide">{log.time} • {log.user}</p>
                </div>
              </div>
            ))}
          </div>
          <Button variant="ghost" className="w-full mt-4 text-sm text-brand-600">View All Logs</Button>
        </Card>
      </div>
    </div>
  );
};

const ManagerDashboard = ({ retailers, staff, plans }: { retailers: Retailer[]; staff: Staff[]; plans: TourPlan[] }) => {
  const totalRetailers = retailers.length;
  const highPriority = retailers.filter(r => r.priority === 'HIGH' || r.priority === 'A').length;
  const activePlansCount = plans.filter(p => p.status === 'PUBLISHED').length;

  const priorityData = [
    { name: 'High (A)', value: retailers.filter(r => String(r.priority) === 'HIGH' || String(r.priority) === 'A').length, color: '#ef4444' },
    { name: 'Medium (B)', value: retailers.filter(r => String(r.priority) === 'MEDIUM' || String(r.priority) === 'B').length, color: '#f59e0b' },
    { name: 'Low (C)', value: retailers.filter(r => String(r.priority) === 'LOW' || String(r.priority) === 'C').length, color: '#3b82f6' },
  ];

  const staffWorkload = staff.map((s) => {
    // Sum visits across all published plans for this staff member
    const visits = plans
      .filter(p => p.status === 'PUBLISHED')
      .flatMap(p => p.routes)
      .filter(r => r.staffId === s.id)
      .reduce((acc, r) => acc + r.visits.length, 0);

    return {
      name: s.name.split(' ')[0],
      visits: visits,
      capacity: 25
    };
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Active Plans" value={activePlansCount} icon={Map} color="bg-brand-600" subtext="Currently running" />
        <StatCard title="Total Retailers" value={totalRetailers} icon={Store} color="bg-slate-600" subtext="Across all regions" />
        <StatCard title="Field Staff" value={staff.length} icon={Users} color="bg-emerald-600" subtext="Active today" />
        <StatCard title="Priority Attention" value={highPriority} icon={AlertCircle} color="bg-rose-500" subtext="High priority stores" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="min-h-[350px]">
          <h3 className="text-lg font-bold text-slate-900 mb-2">Staff Workload (Projected)</h3>
          <p className="text-sm text-slate-500 mb-6">Estimated visits per staff member for current plans.</p>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={staffWorkload} layout="vertical" margin={{ left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" hide />
              <YAxis dataKey="name" type="category" width={60} tick={{ fontSize: 12 }} />
              <RechartsTooltip cursor={{ fill: 'transparent' }} />
              <Bar dataKey="visits" fill="#6366f1" radius={[0, 4, 4, 0]} barSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="min-h-[350px] flex flex-col">
          <h3 className="text-lg font-bold text-slate-900 mb-2">Retailer Priority Mix</h3>
          <p className="text-sm text-slate-500 mb-4">Distribution of store priorities.</p>
          <div className="flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={priorityData}
                  innerRadius={60}
                  outerRadius={90}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {priorityData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex justify-center space-x-6 pb-4">
            {priorityData.map((d, i) => (
              <div key={i} className="flex items-center text-xs text-slate-600">
                <span className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: d.color }}></span>
                {d.name}
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-bold text-slate-900">Recent Plans</h3>
            <Button variant="ghost" onClick={() => window.location.hash = '#/history'}>View All</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-slate-700 font-semibold">
                <tr>
                  <th className="px-4 py-2 rounded-l-lg">Plan Name</th>
                  <th className="px-4 py-2">Dates</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2 rounded-r-lg">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {plans.slice(0, 3).map(p => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-medium text-slate-900">{p.name}</td>
                    <td className="px-4 py-3">{p.startDate}</td>
                    <td className="px-4 py-3"><Badge color={p.status === 'PUBLISHED' ? 'green' : 'yellow'}>{p.status}</Badge></td>
                    <td className="px-4 py-3 text-brand-600 cursor-pointer hover:underline">Details</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card className="bg-brand-600 text-white flex flex-col justify-between">
          <div>
            <h3 className="text-xl font-bold mb-2">Create New Plan</h3>
            <p className="text-brand-100 text-sm mb-6">Launch the tour optimizer to generate new routes for your team.</p>
          </div>
          <Button variant="secondary" onClick={() => window.location.hash = '#/plan'} className="w-full justify-center">
            <TrendingUp className="w-4 h-4 mr-2" />
            Start Optimizer
          </Button>
        </Card>
      </div>
    </div>
  );
};

import { tourPlansApi } from '../services/api';
import type { StaffDashboardData } from '../services/api';

const StaffDashboard = ({ plans, retailers, user, runs }: { plans: TourPlan[]; retailers: Retailer[]; user: User | null; runs: any[] }) => {
  const [dashData, setDashData] = useState<StaffDashboardData | null>(null);

  useEffect(() => {
    const fetchDash = async () => {
      // Find the most recent run ID from history to call the dash API
      const latestRun = runs[runs.length - 1]; // Assuming runs are sorted by date or appended
      const runId = latestRun?.runId;

      if (runId) {
        try {
          const res = await tourPlansApi.getStaffDash(runId);
          if (res.success) {
            setDashData(res.data);
          }
        } catch (e) {
          console.error("Failed to load staff dashboard api", e);
        }
      }
    };
    fetchDash();
  }, [runs]);

  // Filter routes for the current user (local fallback)
  const myRoutes = plans
    .filter(p => p.status === 'PUBLISHED')
    .flatMap(p => p.routes)
    .filter(r => r.staffId === user?.id || r.staffId === user?.username); // Match by ID or username

  const todayRoute = myRoutes[0];

  const stats = [
    { label: 'Visits Today', value: dashData?.visitsToday ?? (todayRoute?.visits.length || 0), icon: Map },
    { label: 'Completed', value: dashData?.completedToday ?? (todayRoute?.visits.filter(v => v.status === 'COMPLETED').length || 0), icon: CheckCircle },
    { label: 'Distance', value: `${dashData?.distanceTodayKm ?? (todayRoute?.totalDistanceKm || 0)} km`, icon: Navigation },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3 md:gap-6">
        {stats.map((s, i) => (
          <Card key={i} className="flex flex-col items-center justify-center p-4 text-center">
            <div className="bg-brand-50 p-2 rounded-full mb-2">
              <s.icon className="w-5 h-5 text-brand-600" />
            </div>
            <p className="text-2xl font-bold text-slate-900">{s.value}</p>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wide">{s.label}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Today's Schedule</h3>
              <p className="text-sm text-slate-500">{new Date().toLocaleDateString()}</p>
            </div>
            <Badge color="green">Active</Badge>
          </div>

          {!todayRoute ? (
            <div className="text-center py-12 text-slate-500 bg-slate-50 rounded-lg">
              No route assigned for today. Enjoy your day off!
            </div>
          ) : (
            <div className="space-y-4 relative">
              <div className="absolute left-6 top-4 bottom-4 w-0.5 bg-slate-200 hidden md:block"></div>

              {todayRoute.visits.map((visit, idx) => {
                const store = retailers.find(r => r.id === visit.retailerId);
                const time = visit.scheduledTime.split('T')[1]?.substring(0, 5) || '09:00';
                return (
                  <div key={idx} className="relative flex flex-col md:flex-row md:items-start group">
                    <div className="hidden md:flex absolute left-6 -translate-x-1/2 mt-1.5 w-3 h-3 rounded-full border-2 border-white bg-brand-500 shadow-sm z-10"></div>

                    <div className="md:w-20 pt-0.5 md:text-right md:pr-8 text-sm font-semibold text-slate-500 mb-1 md:mb-0">
                      {time}
                    </div>

                    <div className="flex-1 bg-white border border-slate-200 rounded-xl p-4 ml-0 md:ml-4 hover:border-brand-300 hover:shadow-md transition-all">
                      <div className="flex justify-between items-start mb-1">
                        <h4 className="font-bold text-slate-900">{store?.name}</h4>
                        <Badge color={store?.priority === 'HIGH' ? 'red' : 'blue'}>{store?.priority}</Badge>
                      </div>
                      <p className="text-sm text-slate-600 mb-2 flex items-center">
                        <Map className="w-3 h-3 mr-1" /> {store?.address}
                      </p>
                      {visit.notes && (
                        <div className="text-xs bg-amber-50 text-amber-800 px-2 py-1.5 rounded mb-3">
                          Note: {visit.notes}
                        </div>
                      )}
                      <div className="flex items-center gap-2 pt-2 border-t border-slate-50">
                        <Button variant="secondary" className="text-xs px-3 py-1.5 h-auto">Navigate</Button>
                        <Button className="text-xs px-3 py-1.5 h-auto ml-auto">Check In</Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="space-y-6">
          <Card className="bg-gradient-to-br from-slate-900 to-slate-800 text-white">
            <h3 className="font-bold mb-2 flex items-center">
              <Navigation className="w-4 h-4 mr-2" /> Route Progress
            </h3>
            <div className="mb-4">
              <div className="flex justify-between text-xs text-slate-300 mb-1">
                <span>{dashData?.completedToday ? Math.round((dashData.completedToday / dashData.visitsToday) * 100) : 0}% Completed</span>
                <span>{dashData?.visitsToday || todayRoute?.visits.length || 0} Stops</span>
              </div>
              <div className="w-full bg-slate-700 rounded-full h-2">
                <div
                  className="bg-brand-500 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${dashData?.completedToday ? (dashData.completedToday / dashData.visitsToday) * 100 : 0}%` }}
                ></div>
              </div>
            </div>
            <p className="text-xs text-slate-400">
              {dashData?.nextRetailer ? `Next: ${dashData.nextRetailer}` : 'You are on track to finish by 5:00 PM.'}
            </p>
          </Card>

          <Card>
            <h3 className="font-bold text-slate-900 mb-4">Messages</h3>
            <div className="space-y-3">
              <div className="flex items-start space-x-3 text-sm">
                <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center font-bold text-xs">M</div>
                <div>
                  <p className="font-medium text-slate-900">Manager</p>
                  <p className="text-slate-500 text-xs">Added a new stop at Westside Grocers.</p>
                </div>
              </div>
              <div className="flex items-start space-x-3 text-sm">
                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center font-bold text-xs">S</div>
                <div>
                  <p className="font-medium text-slate-900">System</p>
                  <p className="text-slate-500 text-xs">Route optimized for traffic.</p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default function Dashboard() {
  const { user } = useAuth();
  const [retailers, setRetailers] = useState<Retailer[]>([]);
  const [plans, setPlans] = useState<TourPlan[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<RoleDef[]>([]);
  const [runs, setRuns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const { data } = await actions.getDashboardData();
        if (data) {
          setRetailers(data.retailers);
          setPlans(data.plans);
          setStaff(data.staff);
          setUsers(data.users);
          setRoles(data.roles);
          setRuns(data.runs || []);
        }
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64 text-slate-500">
      <div className="flex flex-col items-center animate-pulse">
        <Activity className="w-8 h-8 mb-2 text-brand-400" />
        <span>Loading dashboard analytics...</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-4 md:space-y-6 w-full animate-in fade-in duration-500">
      <WelcomeHeader user={user} />

      {/* Role Based Content Switcher */}
      {user?.role === 'ADMIN' && <AdminDashboard users={users} roles={roles} runs={runs} />}
      {user?.role === 'MANAGER' && <ManagerDashboard retailers={retailers} staff={staff} plans={plans} />}
      {user?.role === 'STAFF' && <StaffDashboard retailers={retailers} plans={plans} user={user} runs={runs} />}

      {/* Fallback for undefined roles */}
      {!['ADMIN', 'MANAGER', 'STAFF'].includes(user?.role || '') && (
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
          <p className="text-slate-500">No dashboard configuration found for your role.</p>
        </div>
      )}
    </div>
  );
}
