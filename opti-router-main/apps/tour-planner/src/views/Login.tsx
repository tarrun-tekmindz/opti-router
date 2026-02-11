import React, { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/hooks/useAuth';
import { Button, Input } from '@elements';
import { MapPin, CheckCircle } from 'lucide-react';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!username || !password) {
        setError('Please enter both username and password.');
        return;
    }

    setError('');
    setLoading(true);

    const success = await login(username, password);
    setLoading(false);

    if (success) {
      navigate('/');
    } else {
      setError('Invalid credentials. Please check your username and password.');
    }
  };

  const handleDemoFill = (role: string) => {
      setUsername(role);
      setPassword('password');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Left Half: Branding - Hidden on mobile */}
      <div className="hidden md:flex md:w-1/2 bg-brand-600 flex-col items-center justify-center p-12 text-white relative overflow-hidden">
        {/* Abstract Background Shapes */}
        <div className="absolute top-0 left-0 w-64 h-64 bg-white opacity-5 rounded-full -translate-x-1/2 -translate-y-1/2"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-white opacity-5 rounded-full translate-x-1/3 translate-y-1/3"></div>

        <div className="relative z-10 text-center">
          <div className="bg-white/10 p-6 rounded-2xl inline-block mb-8 backdrop-blur-sm">
            <MapPin className="w-16 h-16 text-white" />
          </div>
          <h1 className="text-4xl font-bold mb-4">OptiRoute</h1>
          <p className="text-lg text-brand-100 max-w-md mx-auto mb-8">
            The enterprise-grade tour planning system that optimizes your field operations with AI.
          </p>

          <div className="grid grid-cols-1 gap-4 text-left max-w-xs mx-auto text-brand-50 text-sm">
            <div className="flex items-center space-x-3">
              <CheckCircle className="w-5 h-5 text-brand-200" />
              <span>Smart Route Optimization</span>
            </div>
            <div className="flex items-center space-x-3">
              <CheckCircle className="w-5 h-5 text-brand-200" />
              <span>Real-time Staff Tracking</span>
            </div>
             <div className="flex items-center space-x-3">
              <CheckCircle className="w-5 h-5 text-brand-200" />
              <span>Comprehensive Analytics</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Half: Login Form */}
      <div className="w-full md:w-1/2 flex items-center justify-center p-6 bg-white">
        <div className="w-full max-w-md space-y-8">

          {/* Mobile Header (Visible only on mobile) */}
          <div className="md:hidden text-center mb-8">
            <div className="bg-brand-600 p-3 rounded-xl shadow-lg inline-block mb-4">
              <MapPin className="w-10 h-10 text-white" />
            </div>
            <h1 className="text-3xl font-bold text-slate-900">OptiRoute</h1>
            <p className="text-slate-500">Intelligent Tour Planning System</p>
          </div>

          <div className="text-center md:text-left">
             <h2 className="text-3xl font-bold text-slate-900">Welcome back</h2>
             <p className="mt-2 text-slate-500">Please sign in to your account.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 mt-8">
            <Input
              label="Username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              className="w-full"
            />

            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full"
            />

            {error && (
              <div className="p-3 bg-red-50 text-red-600 text-sm rounded-lg flex items-center animate-in fade-in slide-in-from-top-1">
                 <span className="font-medium">Error:</span>&nbsp;{error}
              </div>
            )}

            <Button
                type="submit"
                className="w-full py-3 text-lg shadow-lg shadow-brand-500/30 flex justify-center items-center"
                disabled={loading}
            >
              {loading ? (
                  <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
              ) : 'Sign In'}
            </Button>

            <div className="mt-6 p-5 bg-slate-50 border border-slate-100 rounded-xl text-sm text-slate-600">
              <p className="font-semibold mb-2 text-slate-800">Demo Credentials:</p>
              <div className="grid grid-cols-3 gap-2 text-center">
                 <div onClick={() => handleDemoFill('admin')} className="cursor-pointer hover:bg-slate-200 p-2 rounded bg-slate-200/50 border border-slate-200 transition-colors">
                    <div className="font-mono font-bold text-xs">admin</div>
                 </div>
                 <div onClick={() => handleDemoFill('manager')} className="cursor-pointer hover:bg-slate-200 p-2 rounded bg-slate-200/50 border border-slate-200 transition-colors">
                    <div className="font-mono font-bold text-xs">manager</div>
                 </div>
                 <div onClick={() => handleDemoFill('staff')} className="cursor-pointer hover:bg-slate-200 p-2 rounded bg-slate-200/50 border border-slate-200 transition-colors">
                    <div className="font-mono font-bold text-xs">staff</div>
                 </div>
              </div>
              <p className="text-xs text-center mt-2 text-slate-400">Click role to auto-fill. Password is <strong>password</strong>.</p>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
