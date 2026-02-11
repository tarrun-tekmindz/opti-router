import { useEffect, useState } from 'react';
import { Card, Button, Badge } from '@elements';
import { actions } from 'astro:actions';
import { tourPlansApi, exportApi } from '../services/api';
import type { OptimizationResultResponse, StaffSchedule, DaySchedule, StaffSummary } from '../services/api';
import { Download, Calendar, Search, ArrowLeft, User, Clock, BarChart2 } from 'lucide-react';

interface PlanHistoryItem {
  run_id: string;
  month: number;
  year: number;
  created_at: string;
  status: 'draft' | 'active' | 'archived';
  total_retailers: number;
  total_staff: number;
  total_visits: number;
}

export default function History() {
  const [plans, setPlans] = useState<PlanHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<OptimizationResultResponse | null>(null);
  const [summaryData, setSummaryData] = useState<StaffSummary[] | null>(null);
  const [selectedStaffSchedule, setSelectedStaffSchedule] = useState<StaffSchedule | null>(null);
  const [selectedDay, setSelectedDay] = useState<DaySchedule | null>(null);

  useEffect(() => {
    const loadPlans = async () => {
      try {
        const { data } = await actions.getPlanRuns();
        if (data) {
          setPlans(data);
        }
      } finally {
        setLoading(false);
      }
    };
    loadPlans();
  }, []);

  // Filter Logic
  const filteredPlans = plans.filter(p =>
    `${p.month}/${p.year}`.includes(searchTerm) ||
    p.run_id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleViewDetails = async (planId: string) => {
    try {
      const summaryResult = await tourPlansApi.getSummary(planId);

      const planItem = plans.find(p => p.run_id === planId);

      // Store summary data
      setSummaryData(summaryResult.data);

      // Create a skeleton plan object for the header/stats
      const fullResult: OptimizationResultResponse = {
        run_id: planId,
        month: planItem?.month || 0,
        year: planItem?.year || 0,
        created_at: planItem?.created_at || new Date().toISOString(),
        status: (planItem?.status || 'active') as 'draft' | 'active' | 'archived',
        parameters: { month: planItem?.month || 0, year: planItem?.year || 0 },
        schedules: [],
        stats: {
          total_retailers: planItem?.total_retailers || 0,
          total_staff: planItem?.total_staff || summaryResult.totalStaff,
          total_visits: planItem?.total_visits || summaryResult.data.reduce((sum, s) => sum + s.totalVisits, 0),
          coverage_percentage: planItem ? (planItem.total_retailers > 0 ? 100 : 0) : 0,
          class_coverage: { A: 0, B: 0, C: 0 }
        }
      };
      setSelectedPlan(fullResult);
    } catch (e) {
      console.error(e);
      alert('Failed to load plan details');
    }
  };

  const getMonthName = (month: number) => {
    return new Date(2024, month - 1, 1).toLocaleString('default', { month: 'long' });
  };

  if (selectedPlan) {
    return (
      <div className="space-y-4 md:space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Button variant="ghost" onClick={() => setSelectedPlan(null)} className="p-2 hover:bg-slate-200 rounded-full">
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Tour Plan - {getMonthName(selectedPlan.month)} {selectedPlan.year}
              </h1>
              <div className="flex items-center space-x-2 text-slate-500 text-sm mt-1">
                <Calendar className="w-4 h-4" />
                <span>Run ID: {selectedPlan.run_id}</span>
                <span className="text-slate-300">|</span>
                <Badge color={selectedPlan.status === 'active' ? 'green' : 'yellow'}>{selectedPlan.status}</Badge>
              </div>
            </div>
          </div>
          <div className="flex space-x-2">
            <Button variant="secondary" onClick={() => window.open(exportApi.excel(selectedPlan.run_id), '_blank')}>
              <Download className="w-4 h-4 mr-2" />
              Export Excel
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="text-center">
            <p className="text-2xl font-bold text-brand-600">{selectedPlan.stats.total_retailers}</p>
            <p className="text-sm text-slate-600">Retailers</p>
          </Card>
          <Card className="text-center">
            <p className="text-2xl font-bold text-brand-600">{selectedPlan.stats.total_staff}</p>
            <p className="text-sm text-slate-600">Staff</p>
          </Card>
          <Card className="text-center">
            <p className="text-2xl font-bold text-brand-600">{selectedPlan.stats.total_visits}</p>
            <p className="text-sm text-slate-600">Total Visits</p>
          </Card>
          <Card className="text-center">
            <p className="text-2xl font-bold text-brand-600">{selectedPlan.stats.coverage_percentage.toFixed(1)}%</p>
            <p className="text-sm text-slate-600">Coverage</p>
          </Card>
        </div>

        {/* Staff Summary Table */}
        <Card>
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-2">
              <BarChart2 className="w-5 h-5 text-brand-600" />
              <h3 className="text-lg font-bold text-slate-900">Staff Performance Summary</h3>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-slate-900 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Staff Name</th>
                  <th className="px-4 py-3 text-center">Retailers</th>
                  <th className="px-4 py-3 text-center">Total Visits</th>
                  <th className="px-4 py-3 text-center">Avg distance (km)</th>
                  <th className="px-4 py-3 text-center">Max distance (km)</th>
                  <th className="px-4 py-3 text-center">Unserved</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summaryData?.map((staff) => (
                  <tr key={staff.staffId} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900">{staff.staffName}</div>
                      <div className="text-xs text-slate-400 font-mono">{staff.staffId}</div>
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-slate-700">{staff.totalRetailers}</td>
                    <td className="px-4 py-3 text-center">
                      <Badge color="blue">{staff.totalVisits} visits</Badge>
                    </td>
                    <td className="px-4 py-3 text-center text-slate-600">{staff.avgDailyDistanceKm.toFixed(2)}</td>
                    <td className="px-4 py-3 text-center text-slate-600">{staff.maxDailyDistanceKm.toFixed(2)}</td>
                    <td className="px-4 py-3 text-center">
                      {staff.unservedCount > 0 ? (
                        <Badge color="red">{staff.unservedCount}</Badge>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Staff Schedules (if available) */}
        {selectedPlan.schedules.length > 0 && (
          <Card>
            <h3 className="text-lg font-bold mb-4">Detailed Schedules</h3>
            <div className="space-y-4">
              {selectedPlan.schedules.map((schedule) => (
                <div key={schedule.staff_id} className="border border-slate-200 rounded-lg overflow-hidden">
                  {/* ... rest of the existing schedule code ... */}
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Tour Plans</h1>
        <p className="text-slate-500">View and manage optimized tour plans.</p>
      </div>

      <Card>
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by month/year or run ID..."
              className="w-full pl-10 pr-4 py-2 bg-white text-slate-900 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none shadow-sm"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-500 animate-pulse">Loading plans...</div>
        ) : filteredPlans.length === 0 ? (
          <div className="p-12 text-center text-slate-500 bg-slate-50 rounded-lg border border-dashed border-slate-300">
            {searchTerm ? 'No plans match your search.' : 'No plans found. Create one in the Optimizer!'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-slate-900 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">Plan Period</th>
                  <th className="px-4 py-3 whitespace-nowrap">Run ID</th>
                  <th className="px-4 py-3 whitespace-nowrap">Status</th>
                  <th className="px-4 py-3 whitespace-nowrap">Staff</th>
                  <th className="px-4 py-3 whitespace-nowrap">Visits</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPlans.map((plan) => (
                  <tr key={plan.run_id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="bg-blue-100 p-1.5 rounded mr-3">
                          <Calendar className="w-4 h-4 text-blue-600" />
                        </div>
                        {getMonthName(plan.month)} {plan.year}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {plan.run_id.slice(0, 8)}...
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Badge color={plan.status === 'active' ? 'green' : plan.status === 'draft' ? 'yellow' : 'blue'}>
                        {plan.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{plan.total_staff}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{plan.total_visits}</td>
                    <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                      <Button variant="ghost" className="p-2 h-auto text-slate-400 hover:text-brand-600" onClick={() => window.open(exportApi.excel(plan.run_id), '_blank')} title="Download Excel">
                        <Download className="w-4 h-4" />
                      </Button>
                      <Button variant="secondary" className="px-3 py-1.5 h-auto text-xs" onClick={() => handleViewDetails(plan.run_id)}>
                        View Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
