'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { getSession } from '../lib/auth';
import {
  IndianRupee,
  Send,
  CheckCircle2,
  AlertCircle,
  Search,
  BellRing,
  Download,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import SidebarLayout from '../components/SidebarLayout';

interface StudentFeeRow {
  id: string;
  roll_no: string;
  student_name: string;
  class_name: string;
  parent_name: string;
  parent_phone: string;
  fee_status: 'PAID' | 'PENDING';
  pending_fee_amount: number;
  fee_due_month: string;
  last_fee_reminder_at?: string | null;
}

export default function FeeManagementPortal() {
  const [schoolId, setSchoolId] = useState('');
  const [schoolName, setSchoolName] = useState('');
  const [students, setStudents] = useState<StudentFeeRow[]>([]);
  const [allClasses, setAllClasses] = useState<string[]>([]);
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'PAID'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [sendingBulk, setSendingBulk] = useState(false);
  const [sendingSingleId, setSendingSingleId] = useState<string | null>(null);
  const [banner, setBanner] = useState('');

  // Inline Fee Edit State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editAmount, setEditAmount] = useState<number>(0);
  const [editMonth, setEditMonth] = useState<string>('December 2026');

  useEffect(() => {
    const session = getSession();
    if (session) {
      setSchoolId(session.school_id);
      setSchoolName(session.school_name);
      loadFeeRecords(session.school_id);
    }
  }, []);

  async function loadFeeRecords(sid: string) {
    setLoading(true);
    const { data } = await supabase
      .from('students')
      .select('id, roll_no, student_name, class_name, parent_name, parent_phone, fee_status, pending_fee_amount, fee_due_month, last_fee_reminder_at')
      .eq('school_id', sid)
      .order('class_name', { ascending: true })
      .order('roll_no', { ascending: true });

    if (data) {
      const typed = data.map((d) => ({
        ...d,
        fee_status: (d.fee_status || 'PAID') as 'PAID' | 'PENDING',
        pending_fee_amount: Number(d.pending_fee_amount || 0),
        fee_due_month: d.fee_due_month || 'December 2026',
      }));
      setStudents(typed);

      const uniqueClasses = Array.from(new Set(typed.map((s) => s.class_name))).sort((a, b) =>
        a.localeCompare(b, undefined, { numeric: true })
      );
      setAllClasses(uniqueClasses);
    }
    setLoading(false);
  }

  const toggleFeePaidStatus = async (student: StudentFeeRow) => {
    const nextStatus = student.fee_status === 'PAID' ? 'PENDING' : 'PAID';
    const nextAmount = nextStatus === 'PAID' ? 0 : student.pending_fee_amount || 2000;

    const { error } = await supabase
      .from('students')
      .update({
        fee_status: nextStatus,
        pending_fee_amount: nextAmount,
      })
      .eq('id', student.id);

    if (!error) {
      setStudents((prev) =>
        prev.map((s) =>
          s.id === student.id
            ? { ...s, fee_status: nextStatus, pending_fee_amount: nextAmount }
            : s
        )
      );
      setBanner(
        nextStatus === 'PAID'
          ? `Fee marked PAID for ${student.student_name} (Class ${student.class_name}).`
          : `Fee marked PENDING (₹${nextAmount}) for ${student.student_name}.`
      );
    }
  };

  const startEditFee = (student: StudentFeeRow) => {
    setEditingId(student.id);
    setEditAmount(student.pending_fee_amount || 2000);
    setEditMonth(student.fee_due_month || 'December 2026');
  };

  const saveEditFee = async (id: string) => {
    const newStatus = editAmount > 0 ? 'PENDING' : 'PAID';
    const { error } = await supabase
      .from('students')
      .update({
        pending_fee_amount: editAmount,
        fee_due_month: editMonth,
        fee_status: newStatus,
      })
      .eq('id', id);

    if (!error) {
      setEditingId(null);
      setBanner('Student fee details updated.');
      loadFeeRecords(schoolId);
    }
  };

  const sendSingleReminder = async (student: StudentFeeRow) => {
    setSendingSingleId(student.id);
    setBanner('');

    const res = await fetch('/api/send-fee-reminder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        students: [student],
        schoolName,
        schoolId,
      }),
    });

    const result = await res.json();
    setSendingSingleId(null);

    if (result.success) {
      setBanner(`WhatsApp fee reminder sent to ${student.parent_name} (${student.parent_phone}) for ${student.student_name}.`);
      loadFeeRecords(schoolId);
    }
  };

  const filteredStudents = students
    .filter((s) => classFilter === 'ALL' || s.class_name === classFilter)
    .filter((s) => statusFilter === 'ALL' || s.fee_status === statusFilter)
    .filter(
      (s) =>
        s.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.roll_no.toLowerCase().includes(searchQuery.toLowerCase())
    );

  const pendingList = filteredStudents.filter((s) => s.fee_status === 'PENDING');
  const totalPendingStudents = students.filter((s) => s.fee_status === 'PENDING').length;
  const totalPaidStudents = students.filter((s) => s.fee_status === 'PAID').length;
  const totalPendingAmount = students
    .filter((s) => s.fee_status === 'PENDING')
    .reduce((sum, s) => sum + s.pending_fee_amount, 0);

  const sendBulkReminders = async () => {
    if (pendingList.length === 0) {
      setBanner('No pending fee students in the current filter.');
      return;
    }

    setSendingBulk(true);
    setBanner('');

    const res = await fetch('/api/send-fee-reminder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        students: pendingList,
        schoolName,
        schoolId,
      }),
    });

    const result = await res.json();
    setSendingBulk(false);

    if (result.success) {
      setBanner(
        `Bulk Fee Reminder triggered for ${result.total} pending student(s) (${result.sentCount} delivered via WhatsApp).`
      );
      loadFeeRecords(schoolId);
    }
  };

  const exportDefaultersCSV = () => {
    const rows = [
      ['Class', 'Roll No', 'Student Name', 'Parent Name', 'Parent Phone', 'Status', 'Pending Amount (INR)', 'Due Month'],
      ...pendingList.map((s) => [
        s.class_name,
        s.roll_no,
        s.student_name,
        s.parent_name,
        s.parent_phone,
        s.fee_status,
        s.pending_fee_amount,
        s.fee_due_month,
      ]),
    ];

    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pending_fees_report.csv`;
    a.click();
  };

  return (
    <SidebarLayout
      title="Fees & Parent Reminders"
      subtitle="Track pending tuition fees, update payment status, and send automated WhatsApp fee reminders"
    >
      {banner && (
        <div className="p-4 mb-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {/* Fee Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-6">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">Total Pending Dues</span>
            <IndianRupee className="w-4 h-4 text-rose-600" />
          </div>
          <p className="text-2xl font-bold text-rose-600">
            ₹{totalPendingAmount.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">Pending Fee Students</span>
            <AlertCircle className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{totalPendingStudents}</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500">Fees Cleared (Paid)</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-emerald-600">{totalPaidStudents}</p>
        </div>
      </div>

      {/* Filters & Bulk WhatsApp Reminder Action Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search student or roll no..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0f294a]"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="text-xs font-bold bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:outline-none"
          >
            <option value="ALL">All Classes</option>
            {allClasses.map((cls) => (
              <option key={cls} value={cls}>
                Class {cls}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'PENDING' | 'PAID')}
            className="text-xs font-bold bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:outline-none"
          >
            <option value="ALL">All Status ({students.length})</option>
            <option value="PENDING">Pending Dues ({totalPendingStudents})</option>
            <option value="PAID">Paid ({totalPaidStudents})</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pendingList.length > 0 && (
            <button
              onClick={exportDefaultersCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Export Dues
            </button>
          )}

          <button
            onClick={sendBulkReminders}
            disabled={sendingBulk || pendingList.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#0f294a] hover:bg-[#163a68] text-white text-xs font-bold rounded-xl shadow-2xs transition cursor-pointer disabled:opacity-50"
          >
            <Send className="w-3.5 h-3.5" />
            {sendingBulk
              ? 'Sending Reminders...'
              : `Send Fee Reminder (${pendingList.length} Pending)`}
          </button>
        </div>
      </div>

      {/* Student Fee Register Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading fee register...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-500">
                  <th className="p-3.5">Class</th>
                  <th className="p-3.5">Student &amp; Parent</th>
                  <th className="p-3.5">Due Month</th>
                  <th className="p-3.5">Pending Amount</th>
                  <th className="p-3.5">Fee Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredStudents.map((st) => {
                  const isEditing = editingId === st.id;
                  return (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="p-3.5 font-bold text-[#0f294a]">{st.class_name}</td>
                      <td className="p-3.5">
                        <p className="font-bold text-slate-900">
                          {st.student_name}{' '}
                          <span className="text-slate-400 font-normal">(#{st.roll_no})</span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {st.parent_name} • {st.parent_phone}
                        </p>
                      </td>

                      {isEditing ? (
                        <>
                          <td className="p-2.5">
                            <input
                              value={editMonth}
                              onChange={(e) => setEditMonth(e.target.value)}
                              className="w-28 px-2 py-1 border border-slate-300 rounded-md"
                            />
                          </td>
                          <td className="p-2.5">
                            <input
                              type="number"
                              value={editAmount}
                              onChange={(e) => setEditAmount(Number(e.target.value))}
                              className="w-24 px-2 py-1 border border-slate-300 rounded-md"
                            />
                          </td>
                          <td className="p-2.5 text-slate-500">Editing...</td>
                          <td className="p-2.5 text-right space-x-1">
                            <button
                              onClick={() => saveEditFee(st.id)}
                              className="text-emerald-600 hover:bg-emerald-50 p-1.5 rounded cursor-pointer"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setEditingId(null)}
                              className="text-slate-500 hover:bg-slate-100 p-1.5 rounded cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="p-3.5 text-slate-600">{st.fee_due_month}</td>
                          <td className="p-3.5 font-bold text-slate-900">
                            {st.fee_status === 'PENDING'
                              ? `₹${st.pending_fee_amount.toLocaleString('en-IN')}`
                              : '₹0'}
                          </td>
                          <td className="p-3.5">
                            <button
                              onClick={() => toggleFeePaidStatus(st)}
                              title="Click to toggle Paid / Pending"
                              className={`px-2.5 py-1 rounded-full font-bold cursor-pointer transition ${
                                st.fee_status === 'PAID'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                              }`}
                            >
                              {st.fee_status}
                            </button>
                          </td>
                          <td className="p-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {st.fee_status === 'PENDING' && (
                                <button
                                  onClick={() => sendSingleReminder(st)}
                                  disabled={sendingSingleId === st.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-bold transition cursor-pointer"
                                  title="Send WhatsApp Fee Reminder"
                                >
                                  <BellRing className="w-3 h-3" />
                                  {sendingSingleId === st.id ? 'Sending...' : 'Remind'}
                                </button>
                              )}
                              <button
                                onClick={() => startEditFee(st)}
                                className="text-slate-400 hover:text-[#0f294a] p-1.5 cursor-pointer"
                                title="Edit fee amount"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </SidebarLayout>
  );
}