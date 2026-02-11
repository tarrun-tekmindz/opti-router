import React, { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Card, Button, Badge } from '@elements';
import { staffApi, retailersApi, optimizeApi, uploadApi } from '../services/api';
import type { StaffResponse, RetailerResponse, CreateRetailerRequest, CreateStaffRequest } from '../services/api';
import { Plus, Search, X, MapPin, Users, Upload } from 'lucide-react';

interface RetailerFormData {
  name: string;
  city: string;
  state: string;
  class: 'A' | 'B' | 'C';
  latitude: string;
  longitude: string;
}

interface StaffFormData {
  name: string;
  city: string;
  state: string;
  baseLatitude: string;
  baseLongitude: string;
  monthlyVisitTarget: string;
}

const initialRetailerForm: RetailerFormData = {
  name: '',
  city: '',
  state: '',
  class: 'A',
  latitude: '',
  longitude: '',
};

const initialStaffForm: StaffFormData = {
  name: '',
  city: '',
  state: '',
  baseLatitude: '',
  baseLongitude: '',
  monthlyVisitTarget: '',
};

export default function DataManagement() {
  const [activeTab, setActiveTab] = useState<'retailers' | 'staff'>('retailers');
  const [retailers, setRetailers] = useState<RetailerResponse[]>([]);
  const [staff, setStaff] = useState<StaffResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [retailerPage, setRetailerPage] = useState(1);
  const [staffPage, setStaffPage] = useState(1);
  const [retailerTotal, setRetailerTotal] = useState(0);
  const [staffTotal, setStaffTotal] = useState(0);
  const pageSize = 100;

  // Drawer state
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [retailerForm, setRetailerForm] = useState<RetailerFormData>(initialRetailerForm);
  const [staffForm, setStaffForm] = useState<StaffFormData>(initialStaffForm);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        if (activeTab === 'retailers') {
          const response = await retailersApi.list({
            page: retailerPage,
            page_size: pageSize
          });
          if (response.success) {
            setRetailers(response.data);
            setRetailerTotal(response.total || 0);
          }
        } else {
          const response = await staffApi.list({
            page: staffPage,
            page_size: pageSize
          });
          if (response.success) {
            setStaff(response.data);
            setStaffTotal(response.total || 0);
          }
        }
      } catch {
        setError('Failed to load data. Please ensure the backend API is running at localhost:8000');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [activeTab, retailerPage, staffPage]);

  const filteredRetailers = retailers.filter(r =>
    r.name.toLowerCase().includes(search.toLowerCase()) ||
    r.city.toLowerCase().includes(search.toLowerCase()) ||
    r.state.toLowerCase().includes(search.toLowerCase())
  );

  const filteredStaff = staff.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.city.toLowerCase().includes(search.toLowerCase()) ||
    s.state.toLowerCase().includes(search.toLowerCase())
  );

  const tabs: Array<'retailers' | 'staff'> = ['retailers', 'staff'];

  const handleOpenDrawer = () => {
    setIsDrawerOpen(true);
    setFormError(null);
    if (activeTab === 'retailers') {
      setRetailerForm(initialRetailerForm);
    } else {
      setStaffForm(initialStaffForm);
    }
  };

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false);
    setFormError(null);
  };

  const handleRetailerFormChange = (field: keyof RetailerFormData, value: string) => {
    setRetailerForm(prev => ({ ...prev, [field]: value }));
  };

  const handleStaffFormChange = (field: keyof StaffFormData, value: string) => {
    setStaffForm(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmitRetailer = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    try {
      const payload: CreateRetailerRequest = {
        name: retailerForm.name.trim(),
        city: retailerForm.city.trim(),
        state: retailerForm.state.trim(),
        class: retailerForm.class,
        latitude: parseFloat(retailerForm.latitude),
        longitude: parseFloat(retailerForm.longitude),
      };

      if (!payload.name || !payload.city || !payload.state) {
        throw new Error('Please fill in all required fields');
      }

      if (isNaN(payload.latitude) || isNaN(payload.longitude)) {
        throw new Error('Please enter valid latitude and longitude values');
      }

      const response = await retailersApi.create(payload);
      setRetailers(prev => [...prev, response]);
      handleCloseDrawer();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create retailer';
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitStaff = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);

    try {
      const payload: CreateStaffRequest = {
        name: staffForm.name.trim(),
        city: staffForm.city.trim(),
        state: staffForm.state.trim(),
        baseLatitude: parseFloat(staffForm.baseLatitude),
        baseLongitude: parseFloat(staffForm.baseLongitude),
        monthlyVisitTarget: parseInt(staffForm.monthlyVisitTarget, 10),
      };

      if (!payload.name || !payload.city || !payload.state) {
        throw new Error('Please fill in all required fields');
      }

      if (isNaN(payload.baseLatitude) || isNaN(payload.baseLongitude)) {
        throw new Error('Please enter valid latitude and longitude values');
      }

      if (isNaN(payload.monthlyVisitTarget) || payload.monthlyVisitTarget <= 0) {
        throw new Error('Please enter a valid monthly visit target');
      }

      const response = await staffApi.create(payload);
      setStaff(prev => [...prev, response]);
      handleCloseDrawer();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create staff member';
      setFormError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Data Management</h1>
          <p className="text-slate-500">Manage retailers and staff from the database.</p>
        </div>
        <div className="flex items-center space-x-2 text-sm text-slate-500">
          <span>Data loaded from API</span>
          <span className="w-2 h-2 bg-green-500 rounded-full"></span>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg flex items-center">
          <X className="w-5 h-5 mr-2" />
          {error}
        </div>
      )}

      <div className="flex space-x-1 border-b border-slate-200 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 transition-colors whitespace-nowrap ${activeTab === tab
              ? 'border-brand-600 text-brand-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
          >
            {tab === 'retailers' ? (
              <span className="flex items-center"><MapPin className="w-4 h-4 mr-2" /> Retailers</span>
            ) : (
              <span className="flex items-center"><Users className="w-4 h-4 mr-2" /> Staff</span>
            )}
          </button>
        ))}
      </div>

      <Card>
        <div className="mb-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder={`Search ${activeTab}...`}
              className="w-full pl-10 pr-4 py-2 bg-white text-slate-900 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            <input
              type="file"
              id="csv-upload"
              className="hidden"
              accept=".csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;

                setLoading(true);
                setError(null);
                try {
                  const response = activeTab === 'retailers'
                    ? await uploadApi.retailers(file)
                    : await uploadApi.staff(file);

                  if (response.success) {
                    // Refresh data after upload and reset to page 1
                    if (activeTab === 'retailers') {
                      setRetailerPage(1);
                      const res = await retailersApi.list({ page: 1, page_size: pageSize });
                      if (res.success) {
                        setRetailers(res.data);
                        setRetailerTotal(res.total || 0);
                      }
                    } else {
                      setStaffPage(1);
                      const res = await staffApi.list({ page: 1, page_size: pageSize });
                      if (res.success) {
                        setStaff(res.data);
                        setStaffTotal(res.total || 0);
                      }
                    }
                  } else {
                    setError(response.message || 'Upload failed');
                  }
                } catch (err) {
                  setError('Failed to upload file. Please ensure it is a valid CSV.');
                } finally {
                  setLoading(false);
                  e.target.value = ''; // Reset input
                }
              }}
            />
            <Button
              variant="secondary"
              onClick={() => document.getElementById('csv-upload')?.click()}
              className="flex items-center justify-center whitespace-nowrap"
            >
              <Upload className="w-4 h-4 mr-2" />
              Import CSV
            </Button>
            <Button
              onClick={handleOpenDrawer}
              className="flex items-center justify-center whitespace-nowrap"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add {activeTab === 'retailers' ? 'Retailer' : 'Staff'}
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-500 animate-pulse">
            Loading {activeTab}...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-slate-900 font-semibold border-b border-slate-200">
                <tr>
                  {activeTab === 'retailers' ? (
                    <>
                      <th className="px-4 py-3 whitespace-nowrap">Name</th>
                      <th className="px-4 py-3 whitespace-nowrap">Location</th>
                      <th className="px-4 py-3 whitespace-nowrap">Class</th>
                      <th className="px-4 py-3 whitespace-nowrap">Coordinates</th>
                      <th className="px-4 py-3 whitespace-nowrap">Assigned Staff</th>
                    </>
                  ) : (
                    <>
                      <th className="px-4 py-3 whitespace-nowrap">Name</th>
                      <th className="px-4 py-3 whitespace-nowrap">Location</th>
                      <th className="px-4 py-3 whitespace-nowrap">Base Coordinates</th>
                      <th className="px-4 py-3 whitespace-nowrap">Assigned Retailers</th>
                      <th className="px-4 py-3 whitespace-nowrap">Est. Monthly Visits</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeTab === 'retailers' ? (
                  filteredRetailers.map(r => (
                    <tr key={r.retailerId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">{r.name}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{r.city}, {r.state}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge color={r.class === 'A' ? 'red' : r.class === 'B' ? 'yellow' : 'blue'}>
                          Class {r.class}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                        {r.latitude.toFixed(4)}, {r.longitude.toFixed(4)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {r.assignedStaffId ? (
                          <span className="text-brand-600 font-medium">{r.assignedStaffId}</span>
                        ) : (
                          <span className="text-slate-400">Unassigned</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  filteredStaff.map(s => (
                    <tr key={s.staffId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">{s.name}</td>
                      <td className="px-4 py-3 whitespace-nowrap">{s.city}, {s.state}</td>
                      <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                        {s.baseLatitude.toFixed(4)}, {s.baseLongitude.toFixed(4)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="bg-brand-100 text-brand-800 px-2 py-1 rounded-full text-xs font-medium">
                          {s.assignedRetailerCount}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="text-slate-600">{s.totalMonthlyVisits.toFixed(0)}</span>
                      </td>
                    </tr>
                  ))
                )}
                {((activeTab === 'retailers' && filteredRetailers.length === 0) || (activeTab === 'staff' && filteredStaff.length === 0)) && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      No {activeTab} found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {!loading && (
          <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div className="text-sm text-slate-500">
              Showing {activeTab === 'retailers' ? filteredRetailers.length : filteredStaff.length}
              {search ? ' matching search' : ''} of {activeTab === 'retailers' ? retailerTotal : staffTotal} {activeTab}
            </div>

            <div className="flex items-center space-x-2">
              <Button
                variant="secondary"
                disabled={(activeTab === 'retailers' ? retailerPage : staffPage) === 1}
                onClick={() => {
                  if (activeTab === 'retailers') setRetailerPage(p => Math.max(1, p - 1));
                  else setStaffPage(p => Math.max(1, p - 1));
                }}
              >
                Previous
              </Button>
              <span className="text-sm font-medium text-slate-700">
                Page {activeTab === 'retailers' ? retailerPage : staffPage} of {Math.ceil((activeTab === 'retailers' ? retailerTotal : staffTotal) / pageSize)}
              </span>
              <Button
                variant="secondary"
                disabled={(activeTab === 'retailers' ? retailerPage : staffPage) >= Math.ceil((activeTab === 'retailers' ? retailerTotal : staffTotal) / pageSize)}
                onClick={() => {
                  if (activeTab === 'retailers') setRetailerPage(p => p + 1);
                  else setStaffPage(p => p + 1);
                }}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Right Side Drawer */}
      {isDrawerOpen && (
        <div className="relative z-50" aria-labelledby="slide-over-title" role="dialog" aria-modal="true">
          <div className="fixed inset-0 bg-gray-500/75 transition-opacity" onClick={() => setIsDrawerOpen(false)}></div>
          <div className="fixed inset-0 overflow-hidden">
            <div className="absolute inset-0 overflow-hidden">
              <div className="pointer-events-none fixed inset-y-0 right-0 flex max-w-full pl-10">
                <div className="pointer-events-auto w-screen max-w-md">
                  <div className="flex h-full flex-col overflow-y-scroll bg-white shadow-xl">
                    <div className="bg-slate-50 px-4 py-6 sm:px-6 border-b border-slate-200">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center space-x-2">
                          <div className="bg-brand-100 p-2 rounded-lg">
                            {activeTab === 'retailers' ? <MapPin className="w-5 h-5 text-brand-600" /> : <Users className="w-5 h-5 text-brand-600" />}
                          </div>
                          <div>
                            <h2 className="text-lg font-bold leading-6 text-slate-900" id="slide-over-title">
                              Add {activeTab === 'retailers' ? 'Retailer' : 'Staff Member'}
                            </h2>
                            <p className="text-xs text-slate-500">
                              Create a new {activeTab === 'retailers' ? 'retailer' : 'staff member'} in the database
                            </p>
                          </div>
                        </div>
                        <div className="ml-3 flex h-7 items-center">
                          <button
                            type="button"
                            className="relative rounded-md bg-transparent text-slate-400 hover:text-slate-500 focus:outline-none"
                            onClick={() => setIsDrawerOpen(false)}
                          >
                            <span className="sr-only">Close panel</span>
                            <X className="h-6 w-6" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <form onSubmit={activeTab === 'retailers' ? handleSubmitRetailer : handleSubmitStaff} className="relative flex-1 px-4 py-6 sm:px-6 space-y-6">
                      {formError && (
                        <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg text-sm">
                          {formError}
                        </div>
                      )}

                      {activeTab === 'retailers' ? (
                        <>
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                              Name <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              value={retailerForm.name}
                              onChange={(e) => handleRetailerFormChange('name', e.target.value)}
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                              placeholder="Enter retailer name"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                City <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={retailerForm.city}
                                onChange={(e) => handleRetailerFormChange('city', e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                                placeholder="City"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                State <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={retailerForm.state}
                                onChange={(e) => handleRetailerFormChange('state', e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                                placeholder="State"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                              Class <span className="text-red-500">*</span>
                            </label>
                            <select
                              value={retailerForm.class}
                              onChange={(e) => handleRetailerFormChange('class', e.target.value as 'A' | 'B' | 'C')}
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                            >
                              <option value="A">Class A</option>
                              <option value="B">Class B</option>
                              <option value="C">Class C</option>
                            </select>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Latitude <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="number"
                                step="any"
                                required
                                value={retailerForm.latitude}
                                onChange={(e) => handleRetailerFormChange('latitude', e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                                placeholder="e.g., 28.6139"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Longitude <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="number"
                                step="any"
                                required
                                value={retailerForm.longitude}
                                onChange={(e) => handleRetailerFormChange('longitude', e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                                placeholder="e.g., 77.2090"
                              />
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                              Name <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              required
                              value={staffForm.name}
                              onChange={(e) => handleStaffFormChange('name', e.target.value)}
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                              placeholder="Enter staff name"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                City <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={staffForm.city}
                                onChange={(e) => handleStaffFormChange('city', e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                                placeholder="City"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                State <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={staffForm.state}
                                onChange={(e) => handleStaffFormChange('state', e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                                placeholder="State"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Base Latitude <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="number"
                                step="any"
                                required
                                value={staffForm.baseLatitude}
                                onChange={(e) => handleStaffFormChange('baseLatitude', e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                                placeholder="e.g., 28.6139"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-slate-700 mb-1">
                                Base Longitude <span className="text-red-500">*</span>
                              </label>
                              <input
                                type="number"
                                step="any"
                                required
                                value={staffForm.baseLongitude}
                                onChange={(e) => handleStaffFormChange('baseLongitude', e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                                placeholder="e.g., 77.2090"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">
                              Monthly Visit Target <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="number"
                              min="1"
                              required
                              value={staffForm.monthlyVisitTarget}
                              onChange={(e) => handleStaffFormChange('monthlyVisitTarget', e.target.value)}
                              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
                              placeholder="e.g., 100"
                            />
                          </div>
                        </>
                      )}
                    </form>

                    <div className="border-t border-slate-200 px-4 py-6 sm:px-6">
                      <div className="flex justify-end space-x-3">
                        <Button type="button" variant="secondary" onClick={() => setIsDrawerOpen(false)} disabled={isSubmitting}>Cancel</Button>
                        <Button type="submit" disabled={isSubmitting}>
                          {isSubmitting ? 'Creating...' : 'Create'}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
