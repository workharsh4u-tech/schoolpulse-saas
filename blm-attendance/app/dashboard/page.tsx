'use client';

import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { getSession } from '../lib/auth';
import {
  PhoneCall,
  MessageSquare,
  Users,
  UserX,
  UserCheck,
  Clock,
  Percent,
  CheckCircle2,
  AlertCircle,
  Download,
  Calendar,
  Send,
  Search,
  Eye,
  X,
  AlertTriangle,
} from 'lucide-react';
import SidebarLayout from '../components/SidebarLayout';

interface StudentRecord {
  id: string;
  roll_no: string;
  student_name: string;
  class_name: string;
  parent_name: string;
  parent_phone: string;
}

interface AttendanceLogItem {
  id: string;
  student_id: string;
  date: string;
  status: 'PRESENT' | 'ABSENT';
  call_status: string;
  whatsapp_status: string;
  students?: StudentRecord;
}

export default function PrincipalDashboard() {
  const [schoolId, setSchoolId] = useState<string>('');
  const [schoolName, setSchoolName] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'DAILY' | 'STUDENT_MONTHLY'>('DAILY');

  const [todayStr, setTodayStr] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [dailyLogs, setDailyLogs] = useState<AttendanceLogItem[]>([]);
  const [allStudents, setAllStudents] = useState<StudentRecord[]>([]);
  const [allClasses, setAllClasses] = useState<string[]>([]);
  const [submittedClasses, setSubmittedClasses] = useState<string[]>([]);
  const [filterClass, setFilterClass] = useState<string>('ALL');
  const [loadingDaily, setLoadingDaily] = useState<boolean>(true);

  const [selectedMonth, setSelectedMonth] = useState<string>('');
  const [monthlyLogs, setMonthlyLogs] = useState<AttendanceLogItem[]>([]);
  const [monthlyClassFilter, setMonthlyClassFilter] = useState<string>('ALL');
  const [onlyLowAttendance, setOnlyLowAttendance] = useState<boolean>(false);
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [sendingReports, setSendingReports] = useState<boolean>(false);
  const [reportBanner, setReportBanner] = useState<string>('');

  const [inspectedStudent, setInspectedStudent] = useState<StudentRecord | null>(null);

  useEffect(() => {
    const now = new Date();
    const isoDate = now.toISOString().split('T')[0];
    setTodayStr(isoDate);
    setSelectedDate(isoDate);
    setSelectedMonth(isoDate.slice(0, 7));

    const session = getSession();
    if (session) {
      setSchoolId(session.school_id);
      setSchoolName(session.school_name);
    }
  }, []);

  useEffect(() => {
    if (!schoolId) return;

    async function loadStudents() {
      const { data } = await supabase
        .from('students')
        .select('*')
        .eq('school_id', schoolId)
        .order('class_name', { ascending: true })
        .order('roll_no', { ascending: true });

      if (data) {
        setAllStudents(data as StudentRecord[]);
        const uniqueClasses = Array.from(new Set(data.map((s) => s.class_name))).sort((a, b) =>
          a.localeCompare(b, undefined, { numeric: true })
        );
        setAllClasses(uniqueClasses);
      }
    }
    loadStudents();
  }, [schoolId]);

  useEffect(() => {
    if (!schoolId || !selectedDate) return;

    async function loadDayLogs() {
      setLoadingDaily(true);
      const { data, error } = await supabase
        .from('attendance_logs')
        .select(`
          id,
          student_id,
          date,
          status,
          call_status,
          whatsapp_status,
          students (
            id,
            roll_no,
            student_name,
            class_name,
            parent_name,
            parent_phone
          )
        `)
        .eq('school_id', schoolId)
        .eq('date', selectedDate);

      if (!error && data) {
        const typedLogs = data as unknown as AttendanceLogItem[];
        setDailyLogs(typedLogs);
        const done = Array.from(
          new Set(typedLogs.map((d) => d.students?.class_name).filter(Boolean))
        ) as string[];
        setSubmittedClasses(done);
      }
      setLoadingDaily(false);
    }

    loadDayLogs();
  }, [schoolId, selectedDate]);

  useEffect(() => {
    if (!schoolId || !selectedMonth) return;

    async function loadMonthLogs() {
      const startDate = `${selectedMonth}-01`;
      const [year, month] = selectedMonth.split('-').map(Number);
      const lastDay = new Date(year, month, 0).getDate();
      const endDate = `${selectedMonth}-${String(lastDay).padStart(2, '0')}`;

      const { data } = await supabase
        .from('attendance_logs')
        .select('id, student_id, date, status, call_status, whatsapp_status')
        .eq('school_id', schoolId)
        .gte('date', startDate)
        .lte('date', endDate)
        .order('date', { ascending: false });

      if (data) {
        setMonthlyLogs(data as AttendanceLogItem[]);
      }
    }

    loadMonthLogs();
  }, [schoolId, selectedMonth]);

  const presentCount = dailyLogs.filter((l) => l.status === 'PRESENT').length;
  const allAbsentLogs = dailyLogs.filter((l) => l.status === 'ABSENT');
  const displayedAbsentLogs =
    filterClass === 'ALL'
      ? allAbsentLogs
      : allAbsentLogs.filter((l) => l.students?.class_name === filterClass);

  const attendanceRate =
    dailyLogs.length > 0 ? Math.round((presentCount / dailyLogs.length) * 100) : 0;

  const studentMonthlyStats = allStudents
    .filter((s) => monthlyClassFilter === 'ALL' || s.class_name === monthlyClassFilter)
    .filter(
      (s) =>
        s.student_name.toLowerCase().includes(studentSearch.toLowerCase()) ||
        s.roll_no.toLowerCase().includes(studentSearch.toLowerCase())
    )
    .map((student) => {
      const logsForStudent = monthlyLogs.filter((l) => l.student_id === student.id);
      const totalDays = logsForStudent.length;
      const presentDays = logsForStudent.filter((l) => l.status === 'PRESENT').length;
      const absentDays = logsForStudent.filter((l) => l.status === 'ABSENT').length;
      const percentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

      return {
        ...student,
        total_days: totalDays,
        present_days: presentDays,
        absent_days: absentDays,
        percentage,
        logs: logsForStudent,
      };
    })
    .filter((st) => (!onlyLowAttendance ? true : st.total_days > 0 && st.percentage < 75));

  const exportAbsentReport = () => {
    const rows = [
      ['Date', 'Class', 'Roll No', 'Student Name', 'Parent Name', 'Parent Phone', 'IVR Call', 'WhatsApp'],
      ...displayedAbsentLogs.map((l) => [
        selectedDate,
        l.students?.class_name || '',
        l.students?.roll_no || '',
        l.students?.student_name || '',
        l.students?.parent_name || '',
        l.students?.parent_phone || '',
        l.call_status || '',
        l.whatsapp_status || '',
      ]),
    ];

    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `absent_report_${selectedDate}.csv`;
    a.click();
  };

  const exportMonthlyRegisterCSV = () => {
    const rows = [
      ['Month', 'Class', 'Roll No', 'Student Name', 'Parent Name', 'Parent Phone', 'Working Days', 'Present', 'Absent', 'Attendance %'],
      ...studentMonthlyStats.map((st) => [
        selectedMonth,
        st.class_name,
        st.roll_no,
        st.student_name,
        st.parent_name,
        st.parent_phone,
        st.total_days,
        st.present_days,
        st.absent_days,
        `${st.percentage}%`,
      ]),
    ];

    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monthly_attendance_register_${selectedMonth}.csv`;
    a.click();
  };

  const handleSendMonthlyWhatsApp = async () => {
    const eligibleStudents = studentMonthlyStats.filter((s) => s.total_days > 0);
    if (eligibleStudents.length === 0) {
      setReportBanner('No recorded attendance found for the selected month/class.');
      return;
    }

    setSendingReports(true);
    setReportBanner('');

    const monthDate = new Date(`${selectedMonth}-01`);
    const monthLabel = monthDate.toLocaleDateString('en-IN', {
      month: 'long',
      year: 'numeric',
    });

    const res = await fetch('/api/send-monthly-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reports: eligibleStudents,
        schoolName,
        schoolId,
        monthLabel,
      }),
    });

    const result = await res.json();
    setSendingReports(false);

    if (result.success) {
      setReportBanner(
        `Monthly attendance percentage report dispatched to ${result.sentCount} parent(s) on WhatsApp for ${monthLabel}.`
      );
    } else {
      setReportBanner(`Error: ${result.error || 'Failed to dispatch monthly reports.'}`);
    }
  };

  const inspectedLogs = inspectedStudent
    ? monthlyLogs.filter((l) => l.student_id === inspectedStudent.id)
    : [];

  return (
    <SidebarLayout
      title="Principal Command Center"
      subtitle="Day-by-day attendance tracking, individual student history, and monthly WhatsApp reports"
    >
      {/* Top Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 shadow-2xs">
          <button
            onClick={() => setActiveTab('DAILY')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === 'DAILY'
                ? 'bg-[#0f294a] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Day-by-Day Attendance
          </button>
          <button
            onClick={() => setActiveTab('STUDENT_MONTHLY')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition cursor-pointer ${
              activeTab === 'STUDENT_MONTHLY'
                ? 'bg-[#0f294a] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Student-Wise &amp; Monthly % Report
          </button>
        </div>

        {activeTab === 'DAILY' ? (
          <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-2xs">
            <Calendar className="w-4 h-4 text-[#0f294a]" />
            <span className="text-xs font-bold text-slate-600">Select Date:</span>
            <input
              type="date"
              value={selectedDate}
              max={todayStr || undefined}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
            />
          </div>
        ) : (
          <div className="flex items-center gap-2 bg-white px-3.5 py-2 rounded-xl border border-slate-200 shadow-2xs">
            <Calendar className="w-4 h-4 text-[#0f294a]" />
            <span className="text-xs font-bold text-slate-600">Report Month:</span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="text-xs font-bold text-slate-900 focus:outline-none cursor-pointer"
            />
          </div>
        )}
      </div>

      {/* TAB 1: DAY-BY-DAY ATTENDANCE */}
      {activeTab === 'DAILY' && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-6">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-500">Total Enrolled</span>
                <Users className="w-4 h-4 text-[#0f294a]" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{allStudents.length}</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-500">Present ({selectedDate})</span>
                <UserCheck className="w-4 h-4 text-emerald-600" />
              </div>
              <p className="text-2xl font-bold text-emerald-600">{presentCount}</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-500">Absent ({selectedDate})</span>
                <UserX className="w-4 h-4 text-rose-600" />
              </div>
              <p className="text-2xl font-bold text-rose-600">{allAbsentLogs.length}</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-500">Attendance Rate</span>
                <Percent className="w-4 h-4 text-amber-600" />
              </div>
              <p className="text-2xl font-bold text-slate-900">{attendanceRate}%</p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs mb-6">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Class-Wise Roll Call Status ({selectedDate})
                </h3>
                <p className="text-xs text-slate-500">
                  {submittedClasses.length} of {allClasses.length} classes submitted
                </p>
              </div>
              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <span className="flex items-center gap-1 text-emerald-700">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Submitted
                </span>
                <span className="flex items-center gap-1 text-amber-700">
                  <AlertCircle className="w-3.5 h-3.5" /> Pending
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {allClasses.map((cls) => {
                const isSubmitted = submittedClasses.includes(cls);
                return (
                  <span
                    key={cls}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border ${
                      isSubmitted
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {isSubmitted ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
                    )}
                    {cls}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-wrap justify-between items-center gap-3">
              <div>
                <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                  Absentee &amp; Alert Log ({selectedDate})
                </h3>
                <p className="text-xs text-slate-500">
                  Parent WhatsApp &amp; automated call records for selected date
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  className="text-xs font-bold bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:outline-none"
                >
                  <option value="ALL">All Classes ({allAbsentLogs.length})</option>
                  {allClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Class {cls}
                    </option>
                  ))}
                </select>

                {displayedAbsentLogs.length > 0 && (
                  <button
                    onClick={exportAbsentReport}
                    className="inline-flex items-center gap-1.5 text-xs font-bold bg-[#0f294a] text-white px-3 py-2 rounded-xl hover:bg-[#163a68] transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                )}
              </div>
            </div>

            {loadingDaily ? (
              <div className="p-8 text-center text-sm text-slate-500">Loading attendance records...</div>
            ) : displayedAbsentLogs.length === 0 ? (
              <div className="p-10 text-center">
                <Clock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-600">
                  No absent records found for {selectedDate}.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Parent Contact</th>
                      <th className="py-3 px-4">IVR Call</th>
                      <th className="py-3 px-4">WhatsApp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {displayedAbsentLogs.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/80 transition">
                        <td className="py-3.5 px-4">
                          <span className="text-xs font-bold bg-slate-100 text-[#0f294a] px-2.5 py-1 rounded-md">
                            {item.students?.class_name}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-slate-900">{item.students?.student_name}</p>
                          <p className="text-xs text-slate-400">Roll #{item.students?.roll_no}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-slate-800">{item.students?.parent_name}</p>
                          <p className="text-xs text-slate-500">{item.students?.parent_phone}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                            <PhoneCall className="w-3 h-3" /> {item.call_status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <MessageSquare className="w-3 h-3" /> {item.whatsapp_status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* TAB 2: STUDENT-WISE & MONTHLY PERCENTAGE REPORT */}
      {activeTab === 'STUDENT_MONTHLY' && (
        <div className="space-y-5">
          {reportBanner && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-medium">
              {reportBanner}
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search student or roll no..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0f294a]"
                />
              </div>

              <select
                value={monthlyClassFilter}
                onChange={(e) => setMonthlyClassFilter(e.target.value)}
                className="text-xs font-bold bg-slate-100 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 focus:outline-none"
              >
                <option value="ALL">All Classes ({allStudents.length})</option>
                {allClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    Class {cls}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setOnlyLowAttendance(!onlyLowAttendance)}
                className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-xl border transition cursor-pointer ${
                  onlyLowAttendance
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Below 75% Only
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={exportMonthlyRegisterCSV}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Export Register
              </button>

              <button
                onClick={handleSendMonthlyWhatsApp}
                disabled={sendingReports}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-2xs transition cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingReports
                  ? 'Sending Monthly Reports...'
                  : 'Send Monthly % Report on WhatsApp'}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Student-Wise Monthly Attendance Register ({selectedMonth}) — Showing {studentMonthlyStats.length} Students
                </h3>
                <p className="text-xs text-slate-500">
                  Click &ldquo;View Dates&rdquo; on any student to inspect their exact date-by-date record
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-500">
                    <th className="p-3.5">Class</th>
                    <th className="p-3.5">Student</th>
                    <th className="p-3.5">Working Days</th>
                    <th className="p-3.5">Present</th>
                    <th className="p-3.5">Absent</th>
                    <th className="p-3.5">Attendance %</th>
                    <th className="p-3.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentMonthlyStats.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="p-3.5 font-bold text-[#0f294a]">{st.class_name}</td>
                      <td className="p-3.5">
                        <p className="font-bold text-slate-900">{st.student_name}</p>
                        <p className="text-[11px] text-slate-400">
                          Roll #{st.roll_no} • {st.parent_phone}
                        </p>
                      </td>
                      <td className="p-3.5 font-semibold">{st.total_days}</td>
                      <td className="p-3.5 font-bold text-emerald-700">{st.present_days}</td>
                      <td className="p-3.5 font-bold text-rose-700">{st.absent_days}</td>
                      <td className="p-3.5">
                        {st.total_days === 0 ? (
                          <span className="text-slate-400">No Data</span>
                        ) : (
                          <span
                            className={`px-2.5 py-1 rounded-full font-bold ${
                              st.percentage >= 75
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {st.percentage}%
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-right">
                        <button
                          onClick={() => setInspectedStudent(st)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> View Dates
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SPECIFIC STUDENT DATE-BY-DATE MODAL */}
      {inspectedStudent && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h4 className="font-bold text-slate-900 text-base">
                  {inspectedStudent.student_name}
                </h4>
                <p className="text-xs text-slate-500">
                  Class {inspectedStudent.class_name} • Roll #{inspectedStudent.roll_no} ({selectedMonth})
                </p>
              </div>
              <button
                onClick={() => setInspectedStudent(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 max-h-72 overflow-y-auto divide-y divide-slate-100">
              {inspectedLogs.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">
                  No daily records logged for this student in {selectedMonth}.
                </p>
              ) : (
                inspectedLogs.map((log) => (
                  <div key={log.id} className="py-2.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{log.date}</span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-bold ${
                        log.status === 'PRESENT'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </SidebarLayout>
  );
}