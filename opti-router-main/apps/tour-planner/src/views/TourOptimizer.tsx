import { useState, useEffect } from 'react';
import { Card, Button, Input, Badge } from '@elements';
import { actions } from 'astro:actions';
import { staffApi, retailersApi, optimizeApi } from '../services/api';
import type { StaffResponse, RetailerResponse, OptimizationResultResponse, StaffSchedule, DaySchedule } from '../services/api';
import { Sparkles, AlertCircle, CheckCircle, X, User, Calendar, Clock } from 'lucide-react';

export default function TourOptimizer() {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Data State
  const [retailers, setRetailers] = useState<RetailerResponse[]>([]);
  const [staffList, setStaffList] = useState<StaffResponse[]>([]);

  // Form State
  const [planName, setPlanName] = useState('');
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());
  const [maxVisitsPerDay, setMaxVisitsPerDay] = useState(10);
  const [maxDistanceKm, setMaxDistanceKm] = useState(50);
  const [roadFactor, setRoadFactor] = useState(1.4);

  // Optimization State
  const [runId, setRunId] = useState<string | null>(null);
  const [optimizationStatus, setOptimizationStatus] = useState<{ status: string; progress: number; currentStep: string } | null>(null);
  const [optimizationResult, setOptimizationResult] = useState<OptimizationResultResponse | null>(null);
  const [selectedStaffSchedule, setSelectedStaffSchedule] = useState<StaffSchedule | null>(null);
  const [selectedDay, setSelectedDay] = useState<DaySchedule | null>(null);

  // Load initial data
  useEffect(() => {
    const loadData = async () => {
      try {
        const [retailersRes, staffRes] = await Promise.all([
          retailersApi.list({ page_size: 100 }),
          staffApi.list({ page_size: 100 })
        ]);

        if (retailersRes.success) {
          setRetailers(retailersRes.data);
        }
        if (staffRes.success) {
          setStaffList(staffRes.data);
        }
      } catch {
        setError('Failed to load data. Please ensure the backend API is running.');
      }
    };
    loadData();
  }, []);

  // Poll optimization status
  useEffect(() => {
    if (!runId || optimizationStatus?.status === 'completed' || optimizationStatus?.status === 'failed') {
      return;
    }

    const pollInterval = setInterval(async () => {
      try {
        const status = await optimizeApi.getStatus(runId);
        setOptimizationStatus({
          status: status.status,
          progress: status.progress,
          currentStep: status.currentStep
        });

        if (status.status === 'completed') {
          clearInterval(pollInterval);
          const result = await optimizeApi.getResult(runId);
          setOptimizationResult(result);
          setStep(2);
          setLoading(false);
        } else if (status.status === 'failed') {
          clearInterval(pollInterval);
          setError(`Optimization failed: ${status.errorMessage || 'Unknown error'}`);
          setLoading(false);
        }
      } catch {
        clearInterval(pollInterval);
        setError('Failed to check optimization status');
        setLoading(false);
      }
    }, 2000);

    return () => clearInterval(pollInterval);
  }, [runId, optimizationStatus?.status]);

  const handleGenerate = async () => {
    if (!planName) return;

    setLoading(true);
    setError(null);

    try {
      const response = await optimizeApi.trigger({
        month,
        year,
        maxVisitsPerDay,
        maxDistanceKm,
        roadFactor
      });

      setRunId(response.run_id);
      setOptimizationStatus({ status: 'running', progress: 0, currentStep: 'Initializing' });
    } catch {
      setError('Failed to start optimization. Please try again.');
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (optimizationResult) {
      try {
        const { error: runError } = await actions.savePlanRun({
          run_id: optimizationResult.run_id,
          month: optimizationResult.month,
          year: optimizationResult.year,
          created_at: optimizationResult.created_at,
          status: 'active',
          total_retailers: optimizationResult.stats.total_retailers,
          total_staff: optimizationResult.stats.total_staff,
          total_visits: optimizationResult.stats.total_visits,
        });
        if (runError) throw runError;

        // Also save detailed routes to tour_plans
        const allRoutes = (optimizationResult.schedules || []).flatMap((staffSched: any) =>
          (staffSched.days || []).map((day: any) => ({
            staffId: staffSched.staff_id,
            date: day.date || `${optimizationResult.year}-${optimizationResult.month}-${day.day_number}`,
            visits: (day.visits || []).map((v: any, idx: number) => ({
              id: `v-${staffSched.staff_id}-${day.day_number}-${idx}`,
              retailerId: v.retailer_id,
              status: 'PENDING',
              scheduledTime: v.arrival_time || '',
              notes: ''
            })),
            totalDistanceKm: day.total_distance || 0
          }))
        );

        const { error: planError } = await actions.saveTourPlan({
          id: optimizationResult.run_id,
          name: `Plan for ${optimizationResult.month}/${optimizationResult.year}`,
          createdAt: optimizationResult.created_at,
          createdBy: 'system',
          startDate: `${optimizationResult.year}-${optimizationResult.month}-01`,
          endDate: `${optimizationResult.year}-${optimizationResult.month}-28`,
          status: 'PUBLISHED',
          routes: allRoutes,
        });
        if (planError) throw planError;

        setStep(3);
      } catch {
        setError('Failed to save plan history. Please try again.');
      }
      return;
    }
    setStep(3);
  };

  const getRetailerName = (retailerId: string) => {
    return retailers.find(r => r.retailerId === retailerId)?.name || retailerId;
  };

  const getRetailerClass = (retailerId: string) => {
    return retailers.find(r => r.retailerId === retailerId)?.class || 'C';
  };

  const getRetailerLocation = (retailerId: string) => {
    const retailer = retailers.find(r => r.retailerId === retailerId);
    return retailer ? `${retailer.city}, ${retailer.state}` : '';
  };

  return (
    <div className="w-full space-y-4 md:space-y-6 relative">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center">
          <Sparkles className="w-6 h-6 text-brand-500 mr-2" />
          AI Tour Optimizer
        </h1>
        <p className="text-slate-500">Generate optimized monthly tour plans using advanced routing algorithms.</p>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center">
          <AlertCircle className="w-5 h-5 mr-2" />
          {error}
          <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Progress Steps */}
      <div className="flex items-center justify-center space-x-2 md:space-x-4 mb-6 md:mb-8">
        {[1, 2, 3].map((s) => (
          <div key={s} className="flex items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold ${step >= s ? 'bg-brand-600 text-white' : 'bg-slate-200 text-slate-500'
              }`}>
              {s}
            </div>
            {s < 3 && <div className={`w-12 h-1 ${step > s ? 'bg-brand-600' : 'bg-slate-200'}`} />}
          </div>
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-6">
          <Card>
            <h2 className="text-lg font-bold mb-4">Plan Configuration</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
              <div className="md:col-span-2">
                <Input
                  label="Plan Name"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="e.g. November 2024 Tour Plan"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Month</label>
                <select
                  className="w-full px-3 py-2 bg-white text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                  value={month}
                  onChange={(e) => setMonth(parseInt(e.target.value))}
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {new Date(2024, i, 1).toLocaleString('default', { month: 'long' })}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Year</label>
                <select
                  className="w-full px-3 py-2 bg-white text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
                  value={year}
                  onChange={(e) => setYear(parseInt(e.target.value))}
                >
                  {[2024, 2025, 2026].map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
          </Card>

          <Card>
            <h2 className="text-lg font-bold mb-4">Optimization Parameters</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Input
                  label="Max Visits Per Day"
                  type="number"
                  min={1}
                  max={20}
                  value={maxVisitsPerDay.toString()}
                  onChange={(e) => setMaxVisitsPerDay(parseInt(e.target.value) || 10)}
                />
                <p className="text-xs text-slate-500 mt-1">Maximum retailer visits per day per staff</p>
              </div>
              <div>
                <Input
                  label="Max Distance (km)"
                  type="number"
                  min={10}
                  max={200}
                  value={maxDistanceKm.toString()}
                  onChange={(e) => setMaxDistanceKm(parseInt(e.target.value) || 50)}
                />
                <p className="text-xs text-slate-500 mt-1">Maximum daily travel distance</p>
              </div>
              <div>
                <Input
                  label="Road Factor"
                  type="number"
                  step={0.1}
                  min={1}
                  max={2}
                  value={roadFactor.toString()}
                  onChange={(e) => setRoadFactor(parseFloat(e.target.value) || 1.4)}
                />
                <p className="text-xs text-slate-500 mt-1">Multiplier for actual road distance vs straight-line</p>
              </div>
            </div>
          </Card>

          <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-blue-600 mt-0.5" />
            <div className="text-sm text-blue-800">
              <p className="font-semibold">Optimization Scope:</p>
              <p>The AI will distribute <strong>{retailers.length} retailers</strong> across <strong>{staffList.length} staff members</strong> for {new Date(year, month - 1).toLocaleString('default', { month: 'long', year: 'numeric' })}. Priority will be given to Class A retailers.</p>
            </div>
          </div>

          {optimizationStatus && optimizationStatus.status === 'running' && (
            <Card className="bg-brand-50 border-brand-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold text-brand-900">Optimizing Tour Plan...</h3>
                <span className="text-sm text-brand-700">{optimizationStatus.progress}%</span>
              </div>
              <div className="w-full bg-brand-200 rounded-full h-2 mb-2">
                <div
                  className="bg-brand-600 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${optimizationStatus.progress}%` }}
                />
              </div>
              <p className="text-sm text-brand-700">{optimizationStatus.currentStep}</p>
            </Card>
          )}

          <div className="flex justify-end">
            <Button
              onClick={handleGenerate}
              disabled={loading || !planName || optimizationStatus?.status === 'running'}
            >
              {loading || optimizationStatus?.status === 'running' ? 'Optimizing...' : 'Generate Plan'}
            </Button>
          </div>
        </div>
      )}

      {step === 2 && optimizationResult && (
        <div className="space-y-4 md:space-y-6">
          <Card>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-lg font-bold">Optimization Result</h2>
              <div className="flex items-center space-x-2">
                <span className="text-xs text-slate-500 italic">Review before publishing</span>
                <Badge color="green">Ready</Badge>
              </div>
            </div>

            {/* Stats Summary */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="bg-slate-50 p-4 rounded-lg text-center">
                <p className="text-2xl font-bold text-brand-600">{optimizationResult.stats.total_retailers}</p>
                <p className="text-sm text-slate-600">Total Retailers</p>
              </div>
              <div className="bg-slate-50 p-4 rounded-lg text-center">
                <p className="text-2xl font-bold text-brand-600">{optimizationResult.stats.total_staff}</p>
                <p className="text-sm text-slate-600">Staff Assigned</p>
              </div>
              <div className="bg-slate-50 p-4 rounded-lg text-center">
                <p className="text-2xl font-bold text-brand-600">{optimizationResult.stats.total_visits}</p>
                <p className="text-sm text-slate-600">Total Visits</p>
              </div>
              <div className="bg-slate-50 p-4 rounded-lg text-center">
                <p className="text-2xl font-bold text-brand-600">{optimizationResult.stats.coverage_percentage.toFixed(1)}%</p>
                <p className="text-sm text-slate-600">Coverage</p>
              </div>
            </div>

            {/* Staff Schedules */}
            <div className="space-y-4">
              <h3 className="font-semibold text-slate-900">Staff Schedules</h3>
              {optimizationResult.schedules.map((schedule) => (
                <div key={schedule.staff_id} className="border border-slate-200 rounded-lg overflow-hidden">
                  <div
                    className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex justify-between items-center cursor-pointer hover:bg-slate-100"
                    onClick={() => setSelectedStaffSchedule(selectedStaffSchedule?.staff_id === schedule.staff_id ? null : schedule)}
                  >
                    <div className="flex items-center space-x-3">
                      <User className="w-5 h-5 text-brand-600" />
                      <span className="font-medium text-slate-900">{schedule.staff_name || schedule.staff_id}</span>
                    </div>
                    <div className="flex items-center space-x-4 text-sm text-slate-600">
                      <span>{schedule.total_visits} visits</span>
                      <span>{schedule.total_distance.toFixed(1)} km</span>
                      <span>{schedule.days.length} days</span>
                    </div>
                  </div>

                  {selectedStaffSchedule?.staff_id === schedule.staff_id && (
                    <div className="p-4 space-y-3">
                      {schedule.days.map((day) => (
                        <div
                          key={day.day_number}
                          className="border border-slate-100 rounded-lg p-3 cursor-pointer hover:border-brand-300"
                          onClick={() => setSelectedDay(selectedDay?.day_number === day.day_number ? null : day)}
                        >
                          <div className="flex justify-between items-center mb-2">
                            <div className="flex items-center space-x-2">
                              <Calendar className="w-4 h-4 text-slate-400" />
                              <span className="font-medium text-slate-900">Day {day.day_number}</span>
                              <span className="text-sm text-slate-500">{day.date}</span>
                            </div>
                            <div className="flex items-center space-x-4 text-sm text-slate-600">
                              <span>{day.visits.length} visits</span>
                              <span>{day.total_distance.toFixed(1)} km</span>
                            </div>
                          </div>

                          {selectedDay?.day_number === day.day_number && (
                            <div className="mt-3 space-y-2 pl-6">
                              {day.visits.map((visit, idx) => (
                                <div key={idx} className="flex items-start space-x-3 text-sm">
                                  <div className="w-6 h-6 rounded-full bg-brand-100 flex items-center justify-center text-xs font-bold text-brand-600 flex-shrink-0">
                                    {visit.order}
                                  </div>
                                  <div className="flex-1">
                                    <div className="flex justify-between items-start">
                                      <span className="font-medium text-slate-900">{getRetailerName(visit.retailer_id)}</span>
                                      <Badge color={getRetailerClass(visit.retailer_id) === 'A' ? 'red' : getRetailerClass(visit.retailer_id) === 'B' ? 'yellow' : 'blue'}>
                                        Class {getRetailerClass(visit.retailer_id)}
                                      </Badge>
                                    </div>
                                    <p className="text-slate-500 text-xs">{getRetailerLocation(visit.retailer_id)}</p>
                                    {visit.arrival_time && (
                                      <p className="text-slate-400 text-xs flex items-center mt-1">
                                        <Clock className="w-3 h-3 mr-1" />
                                        {visit.arrival_time}
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <div className="flex justify-between">
            <Button variant="secondary" onClick={() => setStep(1)}>Back</Button>
            <Button onClick={handleSave} disabled={loading}>
              {loading ? 'Publishing...' : 'Publish Plan'}
            </Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-6">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Plan Published Successfully!</h2>
          <p className="text-slate-500 max-w-md mb-8">
            The tour plan has been optimized and saved. Staff can now view their assigned routes.
          </p>
          <div className="flex space-x-4">
            <Button onClick={() => {
              setStep(1);
              setPlanName('');
              setOptimizationResult(null);
              setOptimizationStatus(null);
              setRunId(null);
            }} variant="secondary">Create Another</Button>
            <Button onClick={() => window.location.hash = '#/history'}>View All Plans</Button>
          </div>
        </div>
      )}
    </div>
  );
}
