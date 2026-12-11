import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, Sparkles, ArrowLeft, UserCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function StaffLoginView({ title = 'Staff Sign In', subtitle = 'Sign in to access 3168 House POS & Backend' }) {
  const { login, settings } = useApp();
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(username, password);
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (u, p) => {
    setUsername(u);
    setPassword(p);
    setError('');
    setLoading(true);
    try {
      await login(u, p);
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-stone-200/80 overflow-hidden">
        <div className="bg-[#1C1917] text-white px-7 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#C89B6E]/20 border border-[#C89B6E]/40 flex items-center justify-center text-[#E5C199]">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <div className="font-display text-lg font-bold tracking-wide">{settings.store_name}</div>
                <div className="text-[11px] text-stone-400 font-khmer">{settings.store_subtitle_km}</div>
              </div>
            </div>
            <Link
              to="/"
              className="text-xs text-stone-300 hover:text-white flex items-center gap-1 bg-white/10 px-2.5 py-1.5 rounded-lg"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Store
            </Link>
          </div>
          <h1 className="mt-5 text-xl font-bold">{title}</h1>
          <p className="text-xs text-stone-400 mt-1">{subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="p-7 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-600 uppercase tracking-wider mb-1.5">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-[#C89B6E] focus:ring-2 focus:ring-[#C89B6E]/20 outline-none text-sm"
              placeholder="admin"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-600 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-[#C89B6E] focus:ring-2 focus:ring-[#C89B6E]/20 outline-none text-sm"
              placeholder="••••••••"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#1C1917] hover:bg-stone-800 text-white font-semibold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            <Lock className="w-4 h-4" />
            {loading ? 'Signing in...' : 'Sign In'}
          </button>

          <div className="pt-4 border-t border-stone-100">
            <div className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-2.5">
              Quick Demo Access
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => quickLogin('admin', 'admin123')}
                className="p-2.5 rounded-xl border border-stone-200 hover:border-[#C89B6E] hover:bg-[#FAF7F2] text-left transition cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                  <UserCheck className="w-3.5 h-3.5 text-[#A67B4E]" /> Admin Owner
                </div>
                <div className="text-[11px] text-stone-500 mt-0.5">admin / admin123</div>
              </button>
              <button
                type="button"
                onClick={() => quickLogin('cashier', 'cashier123')}
                className="p-2.5 rounded-xl border border-stone-200 hover:border-[#C89B6E] hover:bg-[#FAF7F2] text-left transition cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-600" /> POS Cashier
                </div>
                <div className="text-[11px] text-stone-500 mt-0.5">cashier / cashier123</div>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
