import React from 'react';
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './features/auth/hooks/useAuth';
import type { Permission } from './types';
import MainLayout from './layouts/MainLayout';
import Login from './views/Login';
import Dashboard from './views/Dashboard';
import DataManagement from './views/DataManagement';
import TourOptimizer from './views/TourOptimizer';
import History from './views/History';
import UserManagement from './views/UserManagement';
import RoleManagement from './views/RoleManagement';
import Settings from './views/Settings';

const ProtectedRoute = ({ children, requiredPermission }: { children?: React.ReactNode, requiredPermission?: Permission }) => {
  const { user, isLoading, hasPermission } = useAuth();

  if (isLoading) return <div className="flex items-center justify-center h-screen">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (requiredPermission && !hasPermission(requiredPermission)) return <Navigate to="/" replace />;

  return <MainLayout>{children}</MainLayout>;
};

const AppRoutes = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      
      <Route path="/" element={
        <ProtectedRoute requiredPermission="VIEW_DASHBOARD">
          <Dashboard />
        </ProtectedRoute>
      } />
      
      <Route path="/data" element={
        <ProtectedRoute requiredPermission="MANAGE_DATA">
          <DataManagement />
        </ProtectedRoute>
      } />
      
      <Route path="/plan" element={
        <ProtectedRoute requiredPermission="OPTIMIZE_TOURS">
          <TourOptimizer />
        </ProtectedRoute>
      } />
      
      <Route path="/history" element={
        <ProtectedRoute requiredPermission="VIEW_HISTORY">
          <History />
        </ProtectedRoute>
      } />

      <Route path="/users" element={
        <ProtectedRoute requiredPermission="MANAGE_USERS">
          <UserManagement />
        </ProtectedRoute>
      } />

      <Route path="/roles" element={
        <ProtectedRoute requiredPermission="MANAGE_ROLES">
          <RoleManagement />
        </ProtectedRoute>
      } />

      <Route path="/settings" element={
        <ProtectedRoute requiredPermission="MANAGE_SETTINGS">
          <Settings />
        </ProtectedRoute>
      } />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}
