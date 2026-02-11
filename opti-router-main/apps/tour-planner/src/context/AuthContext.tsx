import React, { useState, useEffect } from 'react';
import type { User, Permission, RoleDef } from '../types';
import { actions } from 'astro:actions';
import { AuthContext } from './authContextBase';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<RoleDef[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const refreshRoles = async () => {
    const { data } = await actions.getRoles();
    if (data) {
      setRoles(data);
    }
  };

  useEffect(() => {
    const init = async () => {
      await refreshRoles();
      // Check local storage
      const storedUser = localStorage.getItem('optiroute_user');
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
      setIsLoading(false);
    };
    init();
  }, []);

  const login = async (username: string, password?: string) => {
    setIsLoading(true);
    try {
      await refreshRoles(); // Ensure roles are up to date
      const { data: foundUser } = await actions.login({ username, password: password ?? '' });
      if (foundUser) {
        setUser(foundUser);
        localStorage.setItem('optiroute_user', JSON.stringify(foundUser));
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('optiroute_user');
  };

  const hasPermission = (permission: Permission) => {
    if (!user) return false;
    const userRole = roles.find(r => r.name === user.role);
    if (!userRole) return false;
    return userRole.permissions.includes(permission);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
};
