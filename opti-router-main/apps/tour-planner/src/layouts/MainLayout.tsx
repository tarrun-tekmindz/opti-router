import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../features/auth/hooks/useAuth';
import type { Permission } from '../types';
import { 
  LayoutDashboard, 
  Users, 
  Map, 
  FileText, 
  LogOut, 
  Menu, 
  X,
  Store,
  Shield,
  Settings
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

type NavItemProps = {
  to: string;
  icon: LucideIcon;
  label: string;
  permission?: Permission;
  isActive: (path: string) => boolean;
  hasPermission: (permission: Permission) => boolean;
  onNavigate?: () => void;
};

const NavItem = ({ to, icon: Icon, label, permission, isActive, hasPermission, onNavigate }: NavItemProps) => {
  if (permission && !hasPermission(permission)) return null;

  return (
    <Link
      to={to}
      onClick={onNavigate}
      className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors ${
        isActive(to)
          ? 'bg-brand-50 text-brand-700 font-medium'
          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
      }`}
    >
      <Icon className={`w-5 h-5 ${isActive(to) ? 'text-brand-600' : 'text-slate-400'}`} />
      <span>{label}</span>
    </Link>
  );
};

const Layout = ({ children }: { children?: React.ReactNode }) => {
  const { user, logout, hasPermission } = useAuth();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);

  const isActive = (path: string) => location.pathname === path;

  const navProps = {
    isActive,
    hasPermission,
    onNavigate: () => setIsMobileMenuOpen(false),
  };

  // Check if user has any permission required for the System section
  const showSystemSection = hasPermission('MANAGE_USERS') || hasPermission('MANAGE_ROLES') || hasPermission('MANAGE_SETTINGS');

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      {/* Sidebar for Desktop */}
      <aside className="hidden md:flex flex-col w-64 bg-white border-r border-slate-200">
        <div className="p-6 border-b border-slate-100 flex items-center space-x-2">
          <div className="bg-brand-600 p-1.5 rounded-lg">
            <Map className="w-6 h-6 text-white" />
          </div>
          <span className="text-xl font-bold text-slate-900">OptiRoute</span>
        </div>
        
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <NavItem to="/" icon={LayoutDashboard} label="Dashboard" permission="VIEW_DASHBOARD" {...navProps} />
          <NavItem to="/plan" icon={Map} label="Tour Optimizer" permission="OPTIMIZE_TOURS" {...navProps} />
          <NavItem to="/history" icon={FileText} label="Plans" permission="VIEW_HISTORY" {...navProps} />
          <NavItem to="/data" icon={Store} label="Data Management" permission="MANAGE_DATA" {...navProps} />
          
          {showSystemSection && (
            <div className="pt-4 mt-4 border-t border-slate-100">
               <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">System</p>
               <NavItem to="/users" icon={Users} label="Users" permission="MANAGE_USERS" {...navProps} />
               <NavItem to="/roles" icon={Shield} label="Roles & Permissions" permission="MANAGE_ROLES" {...navProps} />
               <NavItem to="/settings" icon={Settings} label="Settings" permission="MANAGE_SETTINGS" {...navProps} />
            </div>
          )}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="flex items-center space-x-3 mb-4 px-2">
            <img 
              src={user?.avatarUrl} 
              alt="Profile" 
              className="w-8 h-8 rounded-full bg-slate-200"
            />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900 truncate">{user?.name}</p>
              <p className="text-xs text-slate-500 truncate capitalize">{user?.role.toLowerCase()}</p>
            </div>
          </div>
          <button 
            onClick={logout}
            className="flex items-center space-x-2 text-slate-600 hover:text-red-600 w-full px-2 py-2 rounded-lg hover:bg-red-50 transition-colors text-sm font-medium"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="md:hidden bg-white border-b border-slate-200 p-4 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Map className="w-6 h-6 text-brand-600" />
            <span className="text-lg font-bold text-slate-900">OptiRoute</span>
          </div>
          <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </header>

        {/* Mobile Menu Overlay */}
        {isMobileMenuOpen && (
          <div className="md:hidden absolute top-16 inset-x-0 bottom-0 bg-white z-50 p-4 space-y-2 border-t border-slate-200 flex flex-col">
             <NavItem to="/" icon={LayoutDashboard} label="Dashboard" permission="VIEW_DASHBOARD" {...navProps} />
             <NavItem to="/plan" icon={Map} label="Tour Optimizer" permission="OPTIMIZE_TOURS" {...navProps} />
             <NavItem to="/history" icon={FileText} label="Plans" permission="VIEW_HISTORY" {...navProps} />
             <NavItem to="/data" icon={Store} label="Data Management" permission="MANAGE_DATA" {...navProps} />
             
             {showSystemSection && (
               <div className="border-t border-slate-100 my-2 pt-2">
                   <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">System</p>
                   <NavItem to="/users" icon={Users} label="Users" permission="MANAGE_USERS" {...navProps} />
                   <NavItem to="/roles" icon={Shield} label="Roles & Permissions" permission="MANAGE_ROLES" {...navProps} />
                   <NavItem to="/settings" icon={Settings} label="Settings" permission="MANAGE_SETTINGS" {...navProps} />
               </div>
             )}
             
             <div className="mt-auto border-t border-slate-200 pt-4">
                <button 
                  onClick={logout}
                  className="flex items-center space-x-3 px-4 py-3 text-red-600 w-full font-medium"
                >
                  <LogOut className="w-5 h-5" />
                  <span>Sign Out</span>
                </button>
             </div>
          </div>
        )}

        <main className="flex-1 overflow-y-auto p-3 md:p-6">
          {children}
        </main>
      </div>
    </div>
  );
};

export default Layout;
