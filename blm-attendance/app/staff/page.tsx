'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { getSession } from '../lib/auth';
import { UserPlus, Trash2, Shield, CheckCircle, Phone, BookOpen } from 'lucide-react';
import SidebarLayout from '../components/SidebarLayout';

interface StaffMember {
  id: string;
  name: string;
  phone: string;
  role: 'PRINCIPAL' | 'ADMIN' | 'TEACHER';
  assigned_class?: string | null;
}

export default function StaffManagementPage() {
  const [schoolId, setSchoolId] = useState('');
  const [currentUserId, setCurrentUserId] = useState('');
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [availableClasses, setAvailableClasses] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [role, setRole] = useState<'TEACHER' | 'ADMIN' | 'PRINCIPAL'>('TEACHER');
  const [assignedClass, setAssignedClass] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const session = getSession();
    if (session) {
      setSchoolId(session.school_id);
      setCurrentUserId(session.id);
      loadStaff(session.school_id);
      loadClasses(session.school_id);
    }
  }, []);

  async function loadStaff(sid: string) {
    const { data, error } = await supabase
      .from('users')
      .select('id, name, phone, role, assigned_class')
      .eq('school_id', sid)
      .order('name', { ascending: true });

    if (error) {
      setMessage(`Error loading staff: ${error.message}`);
      return;
    }

    if (data) setStaffList(data as StaffMember[]);
  }

  async function loadClasses(sid: string) {
    const { data } = await supabase
      .from('students')
      .select('class_name')
      .eq('school_id', sid);

    if (data) {
      const unique = Array.from(new Set(data.map((d) => d.class_name))).sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true })
      );
      setAvailableClasses(unique);
    }
  }

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    const cleanPhone = phone.trim().replace(/^\+91/, '').replace(/\s+/g, '');

    if (cleanPhone.length !== 10) {
      setMessage('Error: Please enter a valid 10-digit mobile number.');
      return;
    }

    const cleanClass =
      role === 'TEACHER' && assignedClass.trim()
        ? assignedClass.trim().toUpperCase()
        : null;

    const { error } = await supabase.from('users').insert([
      {
        school_id: schoolId,
        name: name.trim(),
        phone: cleanPhone,
        password: pin.trim(),
        role,
        assigned_class: cleanClass,
      },
    ]);

    if (error) {
      setMessage(`Error: ${error.message}`);
    } else {
      const roleLabel =
        role === 'ADMIN' ? 'School Manager / Admin' : role === 'PRINCIPAL' ? 'Principal' : 'Class Teacher';
      const classNote = cleanClass ? ` assigned to Class ${cleanClass}` : '';
      setMessage(`${name} (${roleLabel}${classNote}) added. They can now sign in with ${cleanPhone}.`);
      setName('');
      setPhone('');
      setPin('');
      setAssignedClass('');
      loadStaff(schoolId);
    }
  };

  const handleDelete = async (id: string) => {
    if (id === currentUserId) {
      setMessage('Error: You cannot delete your own active account.');
      return;
    }
    await supabase.from('users').delete().eq('id', id);
    loadStaff(schoolId);
  };

  return (
    <SidebarLayout
      title="Staff, Manager & Teacher Logins"
      subtitle="Create mobile number & PIN access for Principals, School Managers, and Class Teachers"
    >
      {message && (
        <div
          className={`p-4 mb-5 rounded-xl border text-sm font-medium flex items-center gap-2 ${
            message.startsWith('Error')
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Add Staff Form */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs mb-6">
        <h3 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#0f294a]" /> Add New Staff Login
        </h3>
        <form onSubmit={handleAddStaff} className="grid grid-cols-1 sm:grid-cols-6 gap-3">
          <input
            type="text"
            required
            placeholder="Staff / Teacher Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0f294a]"
          />
          <input
            type="text"
            required
            maxLength={10}
            placeholder="10-Digit Mobile No"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0f294a]"
          />
          <input
            type="text"
            required
            maxLength={8}
            placeholder="4-Digit PIN (e.g. 1234)"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0f294a]"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'TEACHER' | 'ADMIN' | 'PRINCIPAL')}
            className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none"
          >
            <option value="TEACHER">Class Teacher</option>
            <option value="ADMIN">School Manager / Admin</option>
            <option value="PRINCIPAL">Principal</option>
          </select>

          {role === 'TEACHER' ? (
            <div>
              <input
                type="text"
                list="school-classes"
                placeholder="Assigned Class (e.g. 10-A)"
                value={assignedClass}
                onChange={(e) => setAssignedClass(e.target.value)}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0f294a]"
              />
              <datalist id="school-classes">
                {availableClasses.map((cls) => (
                  <option key={cls} value={cls} />
                ))}
              </datalist>
            </div>
          ) : (
            <div className="px-3 py-2.5 bg-slate-100 rounded-xl text-xs text-slate-500 flex items-center">
              {role === 'ADMIN' ? 'Fees & Office Portal' : 'Full School Access'}
            </div>
          )}

          <button
            type="submit"
            className="py-2.5 px-4 bg-[#0f294a] hover:bg-[#163a68] text-white text-xs font-bold rounded-xl transition cursor-pointer"
          >
            + Create Login
          </button>
        </form>
      </div>

      {/* Active Staff List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h3 className="font-bold text-slate-900 text-sm">
            Active School Accounts ({staffList.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {staffList.map((member) => (
            <div key={member.id} className="p-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#0f294a] flex items-center justify-center font-bold text-xs shrink-0">
                  {member.name.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="font-bold text-slate-900 text-sm">
                    {member.name}{' '}
                    {member.id === currentUserId && (
                      <span className="text-[10px] font-semibold text-slate-400">(You)</span>
                    )}
                  </p>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3" /> {member.phone || 'Registered Account'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                {member.role === 'TEACHER' && member.assigned_class && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                    <BookOpen className="w-3 h-3" /> Class {member.assigned_class}
                  </span>
                )}
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                    member.role === 'PRINCIPAL'
                      ? 'bg-indigo-50 text-indigo-700'
                      : member.role === 'ADMIN'
                      ? 'bg-purple-50 text-purple-700'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  <Shield className="w-3 h-3" />{' '}
                  {member.role === 'ADMIN' ? 'MANAGER / ADMIN' : member.role}
                </span>
                {member.id !== currentUserId && (
                  <button
                    onClick={() => handleDelete(member.id)}
                    className="text-slate-400 hover:text-rose-600 p-1.5 cursor-pointer"
                    title="Remove access"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </SidebarLayout>
  );
}