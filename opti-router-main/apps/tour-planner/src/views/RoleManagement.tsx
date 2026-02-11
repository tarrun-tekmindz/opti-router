import React, { useEffect, useState } from 'react';
import { Card, Button, Input, Badge } from '@elements';
import { actions } from 'astro:actions';
import type { RoleDef, Permission } from '../types';
import { Plus, Shield, X, CheckSquare, Square } from 'lucide-react';

const AVAILABLE_PERMISSIONS: { id: Permission, label: string, description: string }[] = [
  { id: 'VIEW_DASHBOARD', label: 'View Dashboard', description: 'Access the main dashboard overview.' },
  { id: 'MANAGE_USERS', label: 'Manage Users', description: 'Create, edit, and delete user accounts.' },
  { id: 'MANAGE_ROLES', label: 'Manage Roles', description: 'Create and modify user roles and permissions.' },
  { id: 'MANAGE_DATA', label: 'Manage Data', description: 'Edit retailers and staff data.' },
  { id: 'OPTIMIZE_TOURS', label: 'Optimize Tours', description: 'Run the AI Tour Optimization engine.' },
  { id: 'VIEW_HISTORY', label: 'View Plans', description: 'Access tour plans and routes.' },
  { id: 'MANAGE_SETTINGS', label: 'Manage Settings', description: 'Access application system settings.' },
];

export default function RoleManagement() {
  const [roles, setRoles] = useState<RoleDef[]>([]);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Partial<RoleDef>>({ permissions: [] });
  const [isEditMode, setIsEditMode] = useState(false);

  const fetchData = async () => {
    const { data, error } = await actions.getRoles();
    if (error) {
      console.error("Failed to fetch roles:", error);
      return;
    }
    if (data) {
      setRoles(data);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, []);

  const handleSave = async () => {
    if (!editingRole.name) return;

    // Ensure permissions array is unique
    const uniquePermissions = Array.from(new Set(editingRole.permissions || []));

    try {
      let error;
      if (isEditMode && editingRole.id) {
        const res = await actions.updateRole({
          id: editingRole.id,
          name: editingRole.name,
          description: editingRole.description || '',
          permissions: uniquePermissions,
        });
        if (res.error) error = res.error;
      } else {
        const res = await actions.createRole({
          name: editingRole.name.toUpperCase(),
          description: editingRole.description || '',
          permissions: uniquePermissions,
        });
        if (res.error) error = res.error;
      }

      if (error) throw new Error(error.message);

      setIsDrawerOpen(false);
      setEditingRole({ permissions: [] });
      setIsEditMode(false);
      fetchData();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save role.';
      alert(message);
    }
  };

  const handleEdit = (role: RoleDef) => {
    setEditingRole({ ...role });
    setIsEditMode(true);
    setIsDrawerOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm('Are you sure you want to delete this role? Users with this role may lose access.')) {
      try {
        const { error } = await actions.deleteRole({ id });
        if (error) throw new Error(error.message);
        fetchData();
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete role.';
        alert(message);
      }
    }
  };

  const handleOpenAdd = () => {
    setEditingRole({ permissions: [] });
    setIsEditMode(false);
    setIsDrawerOpen(true);
  }

  const togglePermission = (permId: Permission) => {
    const currentPerms = editingRole.permissions || [];
    if (currentPerms.includes(permId)) {
      setEditingRole({ ...editingRole, permissions: currentPerms.filter(p => p !== permId) });
    } else {
      setEditingRole({ ...editingRole, permissions: [...currentPerms, permId] });
    }
  };

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Roles & Permissions</h1>
          <p className="text-slate-500">Define roles and assign fine-grained access permissions.</p>
        </div>
        <Button onClick={handleOpenAdd} className="w-full sm:w-auto">
          <Plus className="w-4 h-4 mr-2 inline" />
          Create Role
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {roles.map(role => (
          <Card key={role.id} className="flex flex-col h-full">
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center space-x-2">
                <Shield className="w-5 h-5 text-brand-600" />
                <h3 className="text-lg font-bold text-slate-900">{role.name}</h3>
              </div>
              {role.isSystem && (
                <Badge color="yellow">System</Badge>
              )}
            </div>
            <p className="text-sm text-slate-500 mb-4 flex-1">{role.description}</p>

            <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 mb-4">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Permissions</p>
              <div className="flex flex-wrap gap-1">
                {role.permissions.slice(0, 5).map(p => (
                  <span key={p} className="text-xs px-2 py-1 bg-white border border-slate-200 rounded text-slate-600">
                    {p.split('_')[1]}
                  </span>
                ))}
                {role.permissions.length > 5 && (
                  <span className="text-xs px-2 py-1 bg-slate-200 rounded text-slate-600">
                    +{role.permissions.length - 5} more
                  </span>
                )}
                {role.permissions.length === 0 && <span className="text-xs text-slate-400 italic">No permissions</span>}
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                onClick={() => handleEdit(role)}
                className="text-sm font-medium text-brand-600 hover:text-brand-700 px-3 py-1.5 rounded hover:bg-brand-50 transition-colors"
              >
                Edit Access
              </button>
              {!role.isSystem && (
                <button
                  onClick={() => handleDelete(role.id)}
                  className="text-sm font-medium text-red-600 hover:text-red-700 px-3 py-1.5 rounded hover:bg-red-50 transition-colors"
                >
                  Delete
                </button>
              )}
            </div>
          </Card>
        ))}
      </div>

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
                            <Shield className="w-5 h-5 text-brand-600" />
                          </div>
                          <div>
                            <h2 className="text-lg font-bold leading-6 text-slate-900" id="slide-over-title">
                              {isEditMode ? 'Edit Role' : 'Create New Role'}
                            </h2>
                            <p className="text-xs text-slate-500">
                              {isEditMode ? 'Modify role permissions' : 'Define a new role and its scope'}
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

                    <div className="relative flex-1 px-4 py-6 sm:px-6 space-y-6">
                      <div>
                        <Input
                          label="Role Name"
                          value={editingRole.name || ''}
                          onChange={e => setEditingRole({ ...editingRole, name: e.target.value })}
                          placeholder="e.g. REGIONAL_MANAGER"
                        />
                        {editingRole.isSystem && <p className="text-xs text-orange-600 mt-1">System role names usually cannot be changed.</p>}
                      </div>

                      <Input
                        label="Description"
                        value={editingRole.description || ''}
                        onChange={e => setEditingRole({ ...editingRole, description: e.target.value })}
                        placeholder="Describe what this role is for..."
                      />

                      <div>
                        <label className="mb-3 block text-sm font-semibold text-slate-700">Access Permissions</label>
                        <div className="space-y-3">
                          {AVAILABLE_PERMISSIONS.map(perm => {
                            const isSelected = editingRole.permissions?.includes(perm.id);
                            return (
                              <div
                                key={perm.id}
                                className={`flex items-start p-3 rounded-lg border cursor-pointer transition-all ${isSelected
                                    ? 'bg-brand-50 border-brand-200'
                                    : 'bg-white border-slate-200 hover:border-slate-300'
                                  }`}
                                onClick={() => togglePermission(perm.id)}
                              >
                                <div className={`mt-0.5 mr-3 flex-shrink-0 ${isSelected ? 'text-brand-600' : 'text-slate-300'}`}>
                                  {isSelected ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
                                </div>
                                <div>
                                  <p className={`text-sm font-medium ${isSelected ? 'text-brand-900' : 'text-slate-700'}`}>
                                    {perm.label}
                                  </p>
                                  <p className="text-xs text-slate-500 mt-0.5">{perm.description}</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-slate-200 px-4 py-6 sm:px-6">
                      <div className="flex justify-end space-x-3">
                        <Button variant="secondary" onClick={() => setIsDrawerOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave}>Save Role Configuration</Button>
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
