'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../lib/supabase';
import { saveSession } from '../lib/auth';
import { ShieldCheck, Building2, User, Phone, Lock, MapPin, ArrowRight } from 'lucide-react';

export default function RegisterSchoolPage() {
  const router = useRouter();
  const [schoolName, setSchoolName] = useState('');
  const [city, setCity] = useState('Kanpur');
  const [principalName, setPrincipalName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const cleanPhone = phone.trim().replace(/^\+91/, '').replace(/\s+/g, '');
    if (cleanPhone.length !== 10) {
      setLoading(false);
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }

    // Generate clean unique institutional code (e.g., BLM-4821)
    const prefix =
      schoolName
        .trim()
        .replace(/[^a-zA-Z]/g, '')
        .slice(0, 3)
        .toUpperCase() || 'SCH';
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const schoolCode = `${prefix}-${randomDigits}`;

    const { data: schoolData, error: schoolError } = await supabase
      .from('schools')
      .insert([
        {
          name: schoolName.trim(),
          code: schoolCode,
          city: city.trim(),
        },
      ])
      .select('id, name')
      .single();

    if (schoolError || !schoolData) {
      setLoading(false);
      setError(schoolError?.message || 'Unable to register school.');
      return;
    }

    const { data: userData, error: userError } = await supabase
      .from('users')
      .insert([
        {
          school_id: schoolData.id,
          name: principalName.trim(),
          phone: cleanPhone,
          password: pin.trim(),
          role: 'PRINCIPAL',
        },
      ])
      .select('id, name, phone, role, school_id')
      .single();

    if (userError || !userData) {
      setLoading(false);
      setError(userError?.message || 'Mobile number already registered.');
      return;
    }

    saveSession({
      id: userData.id,
      name: userData.name,
      email: userData.phone,
      role: 'PRINCIPAL',
      school_id: schoolData.id,
      school_name: schoolData.name,
    });

    setLoading(false);
    router.push('/upload');
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200/90 shadow-md p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-[#0f294a] text-white flex items-center justify-center shadow-xs">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 leading-tight">SchoolPulse</h1>
            <p className="text-xs text-slate-500">Create Institutional Workspace</p>
          </div>
        </div>

        <h2 className="text-xl font-bold text-slate-900 mb-1">Register your school</h2>
        <p className="text-xs text-slate-500 mb-6">
          Set up your dedicated PG–12th attendance &amp; parent alert portal in 30 seconds
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              School / College Name
            </label>
            <div className="relative">
              <Building2 className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                placeholder="e.g. B.L.M. Inter College"
                value={schoolName}
                onChange={(e) => setSchoolName(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f294a] focus:border-[#0f294a]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">City</label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                placeholder="Kanpur"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f294a] focus:border-[#0f294a]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Principal / Admin Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                placeholder="J.P. Maurya"
                value={principalName}
                onChange={(e) => setPrincipalName(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f294a] focus:border-[#0f294a]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Admin Mobile No
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  maxLength={10}
                  placeholder="9876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f294a] focus:border-[#0f294a]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Create 4-Digit PIN
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  maxLength={8}
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 tracking-widest placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0f294a] focus:border-[#0f294a]"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-[#0f294a] hover:bg-[#163a68] text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 mt-2 shadow-xs"
          >
            {loading ? 'Creating Workspace...' : 'Create School Account'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-center text-xs text-slate-500 mt-5">
          Already registered?{' '}
          <Link href="/login" className="font-bold text-[#0f294a] hover:underline">
            Sign in here
          </Link>
        </p>
      </div>
    </div>
  );
}