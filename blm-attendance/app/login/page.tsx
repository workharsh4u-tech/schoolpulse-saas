'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../lib/supabase';
import { saveSession } from '../lib/auth';
import { ShieldCheck, Lock, Phone, ArrowRight, Building2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const cleanId = identifier.trim().toLowerCase().replace(/^\+91/, '').replace(/\s+/g, '');

    const { data: user, error: userError } = await supabase
      .from('users')
      .select(`
        id,
        name,
        email,
        phone,
        role,
        assigned_class,
        school_id,
        schools ( name )
      `)
      .or(`phone.eq.${cleanId},email.eq.${cleanId}`)
      .eq('password', pin.trim())
      .single();

    if (userError || !user) {
      setLoading(false);
      setError('Invalid mobile number or security PIN. Please check your credentials.');
      return;
    }

    const schoolName = (user.schools as any)?.name || 'School Workspace';

    saveSession({
      id: user.id,
      name: user.name,
      email: user.phone || user.email || '',
      role: user.role as 'PRINCIPAL' | 'ADMIN' | 'TEACHER',
      school_id: user.school_id,
      school_name: schoolName,
      assigned_class: user.assigned_class || null,
    });

    setLoading(false);

    if (user.role === 'PRINCIPAL') {
      router.push('/dashboard');
    } else if (user.role === 'ADMIN') {
      router.push('/fees');
    } else {
      router.push('/');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#0f294a] text-white flex items-center justify-center shadow-xs">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 leading-tight">SchoolPulse</h1>
            <p className="text-xs text-slate-500">Institutional Attendance &amp; Parent Alert Cloud</p>
          </div>
        </div>

        <h2 className="text-xl font-bold text-slate-900 mb-1">Sign in to your institution</h2>
        <p className="text-xs text-slate-500 mb-6">
          Enter your registered 10-digit mobile number and security PIN
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Registered Mobile Number
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                placeholder="Enter 10-digit mobile number"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0f294a] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Security PIN
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                maxLength={12}
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 tracking-widest focus:outline-none focus:ring-2 focus:ring-[#0f294a] focus:bg-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#0f294a] hover:bg-[#163a68] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Authenticating...' : 'Sign In'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-500 mb-2.5">Setting up a new school or branch?</p>
          <Link
            href="/register"
            className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:border-[#0f294a] hover:bg-slate-50 text-xs font-bold text-slate-800 inline-flex items-center justify-center gap-2 transition"
          >
            <Building2 className="w-4 h-4 text-[#0f294a]" />
            Register New School Workspace
          </Link>
        </div>
      </div>

      <p className="text-[11px] text-slate-400 mt-6">
        Powered by DigitallyU • Enterprise School Cloud
      </p>
    </div>
  );
}