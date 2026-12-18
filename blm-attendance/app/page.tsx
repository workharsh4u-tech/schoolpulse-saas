'use client';

import { useState, useEffect } from 'react';
import { supabase } from './lib/supabase';
import { getSession } from './lib/auth';
import {
  Search,
  Send,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Sparkles,
  Calendar,
  Check,
  BookOpen,
} from 'lucide-react';
import SidebarLayout from './components/SidebarLayout';

interface Student {
  id: string;
  roll_no: string;
  student_name: string;
  class_name: string;
  parent_name: string;
  parent_phone: string;
  status: 'PRESENT' | 'ABSENT';
}

type WingType = 'ALL' | 'PRE_PRIMARY' | 'PRIMARY' | 'MIDDLE' | 'SENIOR';

function normalizeClass(cls: string): string {
  return cls.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

function getWing(className: string): WingType {
  const c = className.toUpperCase();
  if (c.startsWith('PG') || c.startsWith('NUR') || c.startsWith('LKG') || c.startsWith('UKG')) {
    return 'PRE_PRIMARY';
  }
  const num = parseInt(c.replace(/[^0-9]/g, ''), 10);
  if (num >= 1 && num <= 5) return 'PRIMARY';
  if (num >= 6 && num <= 8) return 'MIDDLE';
  if (num >= 9 && num <= 12) return 'SENIOR';
  return 'ALL';
}

export default function TeacherAttendancePortal() {
  const [schoolId, setSchoolId] = useState<string>('');
  const [schoolName, setSchoolName] = useState<string>('');
  const [assignedClass, setAssignedClass] = useState<string | null>(null);
  const [classes, setClasses] = useState<string[]>([]);
  const [submittedClasses, setSubmittedClasses] = useState<string[]>([]);
  const [selectedWing, setSelectedWing] = useState<WingType>('ALL');
  const [selectedClass, setSelectedClass] = useState<string>('');
  const [students, setStudents] = useState<Student[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [todayText, setTodayText] = useState<string>('');

  useEffect(() => {
    const session = getSession();
    if (session) {
      setSchoolId(session.school_id);
      setSchoolName(session.school_name);
      if (session.assigned_class) {
        setAssignedClass(session.assigned_class);
        setSelectedClass(session.assigned_class);
        setSelectedWing(getWing(session.assigned_class));
      }
    }

    setTodayText(
      new Date().toLocaleDateString('en-IN', {
        weekday: 'long',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    );
  }, []);

  useEffect(() => {
    if (!schoolId) return;

    async function fetchClassesAndStatus() {
      const today = new Date().toISOString().split('T')[0];

      const { data: studentData } = await supabase
        .from('students')
        .select('id, class_name')
        .eq('school_id', schoolId);

      if (studentData) {
        const uniqueClasses = Array.from(new Set(studentData.map((item) => item.class_name))).sort(
          (a, b) => a.localeCompare(b, undefined, { numeric: true })
        );
        setClasses(uniqueClasses);

        if (assignedClass) {
          const matched = uniqueClasses.find(
            (c) => normalizeClass(c) === normalizeClass(assignedClass)
          );
          setSelectedClass(matched || assignedClass);
        } else if (uniqueClasses.length > 0 && !selectedClass) {
          setSelectedClass(uniqueClasses[0]);
        }

        const { data: logsData } = await supabase
          .from('attendance_logs')
          .select('student_id')
          .eq('school_id', schoolId)
          .eq('date', today);

        if (logsData && logsData.length > 0) {
          const loggedStudentIds = new Set(logsData.map((l) => l.student_id));
          const doneClasses = Array.from(
            new Set(
              studentData
                .filter((s) => loggedStudentIds.has(s.id))
                .map((s) => s.class_name)
            )
          );
          setSubmittedClasses(doneClasses);
        }
      }
      setLoading(false);
    }
    fetchClassesAndStatus();
  }, [schoolId, assignedClass]);

  useEffect(() => {
    if (!selectedClass || !schoolId) return;

    async function fetchStudents() {
      setLoading(true);
      setStatusMessage(null);
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('school_id', schoolId)
        .eq('class_name', selectedClass);

      if (!error && data) {
        const sortedData = [...data].sort((a, b) =>
          String(a.roll_no).localeCompare(String(b.roll_no), undefined, { numeric: true })
        );
        setStudents(sortedData.map((s) => ({ ...s, status: 'PRESENT' })));
      }
      setLoading(false);
    }
    fetchStudents();
  }, [selectedClass, schoolId]);

  const toggleAttendance = (id: string) => {
    setStudents((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, status: s.status === 'PRESENT' ? 'ABSENT' : 'PRESENT' } : s
      )
    );
  };

  const resetAllPresent = () => {
    setStudents((prev) => prev.map((s) => ({ ...s, status: 'PRESENT' })));
    setStatusMessage(null);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setStatusMessage(null);

    const today = new Date().toISOString().split('T')[0];
    const recordsToSave = students.map((s) => ({
      school_id: schoolId,
      student_id: s.id,
      date: today,
      status: s.status,
      call_status: s.status === 'ABSENT' ? 'QUEUED' : 'SKIPPED',
      whatsapp_status: s.status === 'ABSENT' ? 'QUEUED' : 'SKIPPED',
    }));

    const { error } = await supabase
      .from('attendance_logs')
      .upsert(recordsToSave, { onConflict: 'student_id,date' });

    if (error) {
      setSubmitting(false);
      setStatusMessage({ type: 'error', text: `Error: ${error.message}` });
      return;
    }

    const absentList = students.filter((s) => s.status === 'ABSENT');

    if (absentList.length > 0) {
      await fetch('/api/send-alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          absentStudents: absentList,
          schoolName,
          schoolId,
          date: today,
        }),
      });
    }

    if (!submittedClasses.includes(selectedClass)) {
      setSubmittedClasses((prev) => [...prev, selectedClass]);
    }

    setSubmitting(false);
    setStatusMessage({
      type: 'success',
      text:
        absentList.length === 0
          ? `Class ${selectedClass} attendance submitted. All students are marked Present.`
          : `Class ${selectedClass} attendance submitted. WhatsApp and IVR call alerts have been dispatched to ${absentList.length} absent student(s).`,
    });
  };

  const visibleClasses =
    selectedWing === 'ALL'
      ? classes
      : classes.filter((cls) => getWing(cls) === selectedWing);

  const filteredStudents = students.filter(
    (s) =>
      s.student_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.roll_no.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const presentCount = students.filter((s) => s.status === 'PRESENT').length;
  const absentCount = students.filter((s) => s.status === 'ABSENT').length;

  const wings: { id: WingType; label: string }[] = [
    { id: 'ALL', label: 'All (PG–12)' },
    { id: 'PRE_PRIMARY', label: 'Pre-Primary (PG–UKG)' },
    { id: 'PRIMARY', label: 'Primary (1–5)' },
    { id: 'MIDDLE', label: 'Middle (6–8)' },
    { id: 'SENIOR', label: 'Senior (9–12)' },
  ];

  return (
    <SidebarLayout
      title="Mark Daily Attendance"
      subtitle={
        assignedClass
          ? `Assigned Class Teacher: Class ${assignedClass} • Tap absent students and submit`
          : 'Select Wing & Class (PG to 12th), tap absent students, and submit in seconds'
      }
    >
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs mb-5">
        <div className="flex flex-wrap justify-between items-center gap-2 mb-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg">
              <Calendar className="w-3.5 h-3.5 text-[#0f294a]" />
              <span>{todayText || 'Today'}</span>
            </div>
            {assignedClass && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg">
                <BookOpen className="w-3.5 h-3.5" />
                <span>My Class: {selectedClass || assignedClass}</span>
              </div>
            )}
          </div>
          <button
            onClick={resetAllPresent}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0f294a] bg-slate-100 hover:bg-slate-200/70 px-3 py-1.5 rounded-lg transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset All Present
          </button>
        </div>

        {!assignedClass && (
          <>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              1. School Wing
            </label>
            <div className="flex gap-1.5 overflow-x-auto pb-2 mb-4">
              {wings.map((w) => (
                <button
                  key={w.id}
                  onClick={() => {
                    setSelectedWing(w.id);
                    const matching =
                      w.id === 'ALL' ? classes : classes.filter((c) => getWing(c) === w.id);
                    if (matching.length > 0) setSelectedClass(matching[0]);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    selectedWing === w.id
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>

            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              2. Select Class ({visibleClasses.length})
            </label>
            {visibleClasses.length > 0 ? (
              <div className="flex gap-2 overflow-x-auto pb-2 mb-4">
                {visibleClasses.map((cls) => {
                  const isDone = submittedClasses.includes(cls);
                  return (
                    <button
                      key={cls}
                      onClick={() => setSelectedClass(cls)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                        selectedClass === cls
                          ? 'bg-[#0f294a] text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <span>{cls}</span>
                      {isDone && (
                        <span className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500 mb-4 bg-slate-50 p-3 rounded-xl">
                No classes found in this wing. Upload student records from the Student Directory.
              </p>
            )}
          </>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search student by name or roll number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0f294a] focus:bg-white transition"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-5">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs font-medium text-slate-500">Total Students</p>
          <p className="text-2xl font-bold text-slate-900 mt-0.5">{students.length}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-emerald-200">
          <p className="text-xs font-medium text-emerald-600">Present</p>
          <p className="text-2xl font-bold text-emerald-700 mt-0.5">{presentCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-rose-200">
          <p className="text-xs font-medium text-rose-600">Absent</p>
          <p className="text-2xl font-bold text-rose-700 mt-0.5">{absentCount}</p>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`mb-5 p-4 rounded-xl border text-sm font-medium flex items-start gap-2.5 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <Sparkles className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{statusMessage.text}</span>
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-sm text-slate-500">Loading class roster...</div>
      ) : (
        <div className="space-y-2.5 pb-24">
          {filteredStudents.map((student) => {
            const isAbsent = student.status === 'ABSENT';
            return (
              <div
                key={student.id}
                onClick={() => toggleAttendance(student.id)}
                className={`p-4 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer select-none ${
                  isAbsent
                    ? 'border-rose-300 bg-rose-50/50 shadow-2xs'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md">
                      #{student.roll_no}
                    </span>
                    <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                      {student.student_name}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {student.parent_name || 'Parent'} • {student.parent_phone}
                  </p>
                </div>

                <div
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition shrink-0 ${
                    isAbsent
                      ? 'bg-rose-600 text-white shadow-2xs'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  }`}
                >
                  {isAbsent ? (
                    <>
                      <XCircle className="w-4 h-4" /> ABSENT
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" /> PRESENT
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {students.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 md:left-64 bg-white/95 backdrop-blur-md border-t border-slate-200 p-4 z-20">
          <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
            <p className="hidden sm:block text-xs text-slate-600">
              <span className="font-bold text-rose-600">{absentCount} Absent</span> parent alerts will trigger on submit.
            </p>
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="w-full sm:w-auto sm:min-w-[260px] py-3 px-6 bg-[#0f294a] hover:bg-[#163a68] text-white font-bold text-sm rounded-xl shadow-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              {submitting ? 'Dispatching Alerts...' : `Submit Class ${selectedClass} (${absentCount} Absent)`}
            </button>
          </div>
        </div>
      )}
    </SidebarLayout>
  );
}