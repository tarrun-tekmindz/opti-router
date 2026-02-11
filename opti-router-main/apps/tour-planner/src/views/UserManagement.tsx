import React, { useEffect, useState } from 'react';
import { Card, Button, Input, Badge } from '@elements';
import { actions } from 'astro:actions';
import type { User, RoleDef } from '../types';
import { Plus, Trash2, Search, X, Edit2, User as UserIcon } from 'lucide-react';
import { useAuth } from '../features/auth/hooks/useAuth';

export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<RoleDef[]>([]);
  const [search, setSearch] = useState('');

  // Drawer State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<Partial<User>>({ role: 'STAFF' });
  const [isEditMode, setIsEditMode] = useState(false);

  const fetchData = async () => {
    const [userRes, roleRes] = await Promise.all([actions.getUsers(), actions.getRoles()]);

    if (userRes.data) setUsers(userRes.data);
    if (roleRes.data) setRoles(roleRes.data);

    if (userRes.error) console.error("Failed to fetch users:", userRes.error);
    if (roleRes.error) console.error("Failed to fetch roles:", roleRes.error);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchData();
  }, []);

  const handleSave = async () => {
    if (!editingUser.name || !editingUser.username) return;

    // Simple avatar generation if empty
    const avatar = editingUser.avatarUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(editingUser.name)}&background=random&color=fff`;

    try {
      let error;
      if (isEditMode && editingUser.id) {
        const res = await actions.updateUser({
          id: editingUser.id,
          name: editingUser.name,
          username: editingUser.username,
          role: editingUser.role || 'STAFF',
          avatarUrl: avatar,
        });
        if (res.error) error = res.error;
      } else {
        const res = await actions.createUser({
          name: editingUser.name,
          username: editingUser.username,
          role: editingUser.role || 'STAFF',
          avatarUrl: avatar,
        });
        if (res.error) error = res.error;
      }

      if (error) throw new Error(error.message);

      setIsDrawerOpen(false);
      setEditingUser({ role: 'STAFF' });
      setIsEditMode(false);
      fetchData();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to save user.';
      alert(message);
    }
  };

  const handleEdit = (user: User) => {
    setEditingUser({ ...user });
    setIsEditMode(true);
    setIsDrawerOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (id === currentUser?.id) {
      alert("You cannot delete your own account.");
      return;
    }
    if (confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      try {
        const { error } = await actions.deleteUser({ id });
        if (error) throw new Error(error.message);
        fetchData();
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to delete user.';
        alert(message);
      }
    }
  };

  const handleOpenAdd = () => {
    setEditingUser({ role: 'STAFF' });
    setIsEditMode(false);
    setIsDrawerOpen(true);
  }

  const filteredUsers = users.filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.username.toLowerCase().includes(search.toLowerCase())
  );

  const inputClass = "w-full px-3 py-2 bg-white text-slate-900 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-shadow";

  return (
    <div className="space-y-4 md:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User Management</h1>
          <p className="text-slate-500">Create users, assign roles, and manage system access.</p>
        </div>
        <Button onClick={handleOpenAdd} className="w-full sm:w-auto">
          <Plus className="w-4 h-4 mr-2 inline" />
          Add User
        </Button>
      </div>

      <Card>
        <div className="mb-4">
          <div className="relative">
            <Search className="absolute left-3 top-3 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search users by name or username..."
              className="w-full pl-10 pr-4 py-2 bg-white text-slate-900 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:outline-none"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-slate-900 font-semibold border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 whitespace-nowrap w-12"></th>
                <th className="px-4 py-3 whitespace-nowrap">Name</th>
                <th className="px-4 py-3 whitespace-nowrap">Username</th>
                <th className="px-4 py-3 whitespace-nowrap">Role</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map(user => (
                <tr key={user.id} className="hover:bg-slate-50 group">
                  <td className="px-4 py-3">
                    <img src={user.avatarUrl} alt={user.name} className="w-8 h-8 rounded-full bg-slate-200" />
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">{user.name}</td>
                  <td className="px-4 py-3 whitespace-nowrap font-mono text-xs">{user.username}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Badge color="blue">{user.role}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    <button
                      onClick={() => handleEdit(user)}
                      className="text-slate-400 hover:text-brand-600 transition-colors"
                      title="Edit User"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(user.id)}
                      className={`text-slate-400 hover:text-red-600 transition-colors ${user.id === currentUser?.id ? 'opacity-50 cursor-not-allowed' : ''}`}
                      title="Delete User"
                      disabled={user.id === currentUser?.id}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    No users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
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
                            <UserIcon className="w-5 h-5 text-brand-600" />
                          </div>
                          <h2 className="text-lg font-bold leading-6 text-slate-900" id="slide-over-title">
                            {isEditMode ? 'Edit User' : 'Add New User'}
                          </h2>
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
                      <Input label="Full Name" value={editingUser.name || ''} onChange={e => setEditingUser({ ...editingUser, name: e.target.value })} placeholder="e.g. John Doe" />
                      <Input label="Username" value={editingUser.username || ''} onChange={e => setEditingUser({ ...editingUser, username: e.target.value })} placeholder="e.g. jdoe" />

                      <div className="flex flex-col">
                        <label className="mb-1 text-sm font-semibold text-slate-700">Role</label>
                        <select
                          className={inputClass}
                          value={editingUser.role}
                          onChange={e => setEditingUser({ ...editingUser, role: e.target.value })}
                        >
                          {roles.map(r => (
                            <option key={r.id} value={r.name}>{r.name} - {r.description}</option>
                          ))}
                        </select>
                      </div>

                      <Input label="Avatar URL (Optional)" value={editingUser.avatarUrl || ''} onChange={e => setEditingUser({ ...editingUser, avatarUrl: e.target.value })} placeholder="https://..." />
                    </div>

                    <div className="border-t border-slate-200 px-4 py-6 sm:px-6">
                      <div className="flex justify-end space-x-3">
                        <Button variant="secondary" onClick={() => setIsDrawerOpen(false)}>Cancel</Button>
                        <Button onClick={handleSave}>Save User</Button>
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
