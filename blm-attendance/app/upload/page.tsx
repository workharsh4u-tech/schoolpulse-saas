'use client';

import { useState, useEffect } from 'react';
import Papa from 'papaparse';
import { supabase } from '../lib/supabase';
import { getSession } from '../lib/auth';
import {
  Download,
  UploadCloud,
  CheckCircle,
  UserPlus,
  Trash2,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import SidebarLayout from '../components/SidebarLayout';

interface StudentRow {
  id?: string;
  roll_no: string;
  student_name: string;
  class_name: string;
  parent_name: string;
  parent_phone: string;
}

export default function StudentDirectoryPage() {
  const [schoolId, setSchoolId] = useState<string>('');
  const [existingStudents, setExistingStudents] = useState<StudentRow[]>([]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');

  const [rollNo, setRollNo] = useState('');
  const [studentName, setStudentName] = useState('');
  const [className, setClassName] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentPhone, setParentPhone] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<StudentRow>({
    roll_no: '',
    student_name: '',
    class_name: '',
    parent_name: '',
    parent_phone: '',
  });

  useEffect(() => {
    const session = getSession();
    if (session) {
      setSchoolId(session.school_id);
      loadExistingStudents(session.school_id);
    }
  }, []);

  async function loadExistingStudents(sid: string) {
    const { data } = await supabase
      .from('students')
      .select('*')
      .eq('school_id', sid);

    if (data) {
      const sortedData = [...data].sort((a, b) => {
        const classCompare = String(a.class_name).localeCompare(
          String(b.class_name),
          undefined,
          { numeric: true, sensitivity: 'base' }
        );
        if (classCompare !== 0) return classCompare;

        return String(a.roll_no).localeCompare(
          String(b.roll_no),
          undefined,
          { numeric: true }
        );
      });
      setExistingStudents(sortedData);
    }
  }

  const handleAddSingleStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) return;

    let cleanPhone = parentPhone.trim().replace(/\s+/g, '');
    if (cleanPhone.length === 10) cleanPhone = `+91${cleanPhone}`;

    const { error } = await supabase.from('students').insert([
      {
        school_id: schoolId,
        roll_no: rollNo.trim(),
        student_name: studentName.trim(),
        class_name: className.trim().toUpperCase(),
        parent_name: parentName.trim(),
        parent_phone: cleanPhone,
      },
    ]);

    if (error) {
      setMessage(`Error: ${error.message}`);
    } else {
      setMessage(`Student ${studentName} added to Class ${className.toUpperCase()}.`);
      setRollNo('');
      setStudentName('');
      setClassName('');
      setParentName('');
      setParentPhone('');
      loadExistingStudents(schoolId);
    }
  };

  const startEditing = (student: StudentRow) => {
    setEditingId(student.id || null);
    setEditForm({ ...student });
  };

  const saveEdit = async () => {
    if (!editingId) return;
    let cleanPhone = editForm.parent_phone.trim().replace(/\s+/g, '');
    if (cleanPhone.length === 10) cleanPhone = `+91${cleanPhone}`;

    const { error } = await supabase
      .from('students')
      .update({
        roll_no: editForm.roll_no.trim(),
        student_name: editForm.student_name.trim(),
        class_name: editForm.class_name.trim().toUpperCase(),
        parent_name: editForm.parent_name.trim(),
        parent_phone: cleanPhone,
      })
      .eq('id', editingId);

    if (!error) {
      setEditingId(null);
      setMessage('Student record updated.');
      loadExistingStudents(schoolId);
    }
  };

  const handleDeleteStudent = async (id?: string) => {
    if (!id) return;
    await supabase.from('students').delete().eq('id', id);
    loadExistingStudents(schoolId);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results: any) => {
        const parsedData = results.data.map((row: any) => {
          let phone = String(row.parent_phone || '').trim().replace(/\s+/g, '');
          if (phone.length === 10) phone = `+91${phone}`;

          return {
            roll_no: String(row.roll_no || '').trim(),
            student_name: String(row.student_name || '').trim(),
            class_name: String(row.class_name || '').trim().toUpperCase(),
            parent_name: String(row.parent_name || '').trim(),
            parent_phone: phone,
          };
        });
        setStudents(parsedData);
        setMessage(`${parsedData.length} student records ready for import.`);
      },
    });
  };

  const downloadSampleCSV = () => {
    const csvContent =
      'roll_no,student_name,class_name,parent_name,parent_phone\n' +
      '101,Aarav Sharma,PG-A,Rajesh Sharma,9876543210\n' +
      '102,Ananya Verma,LKG-A,Suresh Verma,9876543211\n' +
      '103,Kabir Singh,5-A,Vikram Singh,9876543212\n' +
      '104,Diya Patel,10-A,Amit Patel,9876543213\n' +
      '105,Rohan Gupta,12-B,Manoj Gupta,9876543214';

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'schoolpulse_students_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveToDatabase = async () => {
    if (students.length === 0 || !schoolId) return;
    setUploading(true);
    setMessage('');

    const recordsToInsert = students.map((s) => ({
      school_id: schoolId,
      ...s,
    }));

    const { error } = await supabase.from('students').insert(recordsToInsert);

    setUploading(false);
    if (error) {
      setMessage(`Error: ${error.message}`);
    } else {
      setMessage(`Success! ${students.length} student records imported.`);
      setStudents([]);
      loadExistingStudents(schoolId);
    }
  };

  return (
    <SidebarLayout
      title="Student Directory & Bulk Import"
      subtitle="Add individual admissions, edit parent contacts, or import entire classes (PG to 12th)"
    >
      {message && (
        <div className="p-4 mb-5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium flex items-center gap-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {/* Quick Add Single Student Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs mb-6">
        <h3 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#0f294a]" /> Add New Student
        </h3>
        <form onSubmit={handleAddSingleStudent} className="grid grid-cols-1 sm:grid-cols-6 gap-3">
          <input
            type="text"
            required
            placeholder="Roll No (e.g. 101)"
            value={rollNo}
            onChange={(e) => setRollNo(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0f294a]"
          />
          <input
            type="text"
            required
            placeholder="Student Name"
            value={studentName}
            onChange={(e) => setStudentName(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0f294a]"
          />
          <input
            type="text"
            required
            placeholder="Class (e.g. PG-A, 10-A)"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0f294a]"
          />
          <input
            type="text"
            required
            placeholder="Parent Name"
            value={parentName}
            onChange={(e) => setParentName(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0f294a]"
          />
          <input
            type="text"
            required
            placeholder="Parent Mobile (10-digit)"
            value={parentPhone}
            onChange={(e) => setParentPhone(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-[#0f294a]"
          />
          <button
            type="submit"
            className="py-2 px-4 bg-[#0f294a] hover:bg-[#163a68] text-white text-xs font-bold rounded-xl transition cursor-pointer"
          >
            + Add Student
          </button>
        </form>
      </div>

      {/* Bulk CSV Upload Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs mb-6">
        <div className="flex flex-wrap justify-between items-center gap-4 mb-4">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Bulk Import via CSV</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Download the standard template, populate student rows, and upload below.
            </p>
          </div>
          <button
            onClick={downloadSampleCSV}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 text-slate-800 text-xs font-bold rounded-xl hover:bg-slate-200 transition cursor-pointer"
          >
            <Download className="w-4 h-4" /> CSV Template
          </button>
        </div>

        <div className="border-2 border-dashed border-slate-200 rounded-xl p-6 text-center">
          <UploadCloud className="w-7 h-7 text-slate-400 mx-auto mb-1.5" />
          <input
            type="file"
            accept=".csv"
            onChange={handleFileUpload}
            className="inline-block text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#0f294a] file:text-white hover:file:bg-[#163a68] cursor-pointer"
          />
        </div>

        {students.length > 0 && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center">
            <span className="text-xs font-bold text-slate-700">
              {students.length} records ready to import
            </span>
            <button
              onClick={handleSaveToDatabase}
              disabled={uploading}
              className="px-5 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              {uploading ? 'Importing...' : 'Confirm & Import All'}
            </button>
          </div>
        )}
      </div>

      {/* Live Enrolled Student Directory with Inline Edit */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex justify-between items-center">
          <h3 className="font-bold text-slate-900 text-sm">
            Enrolled Student Directory ({existingStudents.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 font-bold uppercase text-slate-500">
              <tr>
                <th className="p-3.5">Class</th>
                <th className="p-3.5">Roll No</th>
                <th className="p-3.5">Student Name</th>
                <th className="p-3.5">Parent Name</th>
                <th className="p-3.5">Parent Mobile</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {existingStudents.map((s) => {
                const isEditing = editingId === s.id;
                return (
                  <tr key={s.id} className="hover:bg-slate-50">
                    {isEditing ? (
                      <>
                        <td className="p-2.5">
                          <input
                            value={editForm.class_name}
                            onChange={(e) => setEditForm({ ...editForm, class_name: e.target.value })}
                            className="w-20 px-2 py-1 border border-slate-300 rounded-md"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            value={editForm.roll_no}
                            onChange={(e) => setEditForm({ ...editForm, roll_no: e.target.value })}
                            className="w-16 px-2 py-1 border border-slate-300 rounded-md"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            value={editForm.student_name}
                            onChange={(e) => setEditForm({ ...editForm, student_name: e.target.value })}
                            className="w-36 px-2 py-1 border border-slate-300 rounded-md"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            value={editForm.parent_name}
                            onChange={(e) => setEditForm({ ...editForm, parent_name: e.target.value })}
                            className="w-32 px-2 py-1 border border-slate-300 rounded-md"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            value={editForm.parent_phone}
                            onChange={(e) => setEditForm({ ...editForm, parent_phone: e.target.value })}
                            className="w-32 px-2 py-1 border border-slate-300 rounded-md"
                          />
                        </td>
                        <td className="p-2.5 text-right space-x-1">
                          <button
                            onClick={saveEdit}
                            className="text-emerald-600 hover:bg-emerald-50 p-1.5 rounded cursor-pointer"
                            title="Save"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="text-slate-500 hover:bg-slate-100 p-1.5 rounded cursor-pointer"
                            title="Cancel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="p-3.5 font-bold text-[#0f294a]">{s.class_name}</td>
                        <td className="p-3.5">#{s.roll_no}</td>
                        <td className="p-3.5 font-bold text-slate-900">{s.student_name}</td>
                        <td className="p-3.5 text-slate-600">{s.parent_name}</td>
                        <td className="p-3.5 text-slate-600">{s.parent_phone}</td>
                        <td className="p-3.5 text-right space-x-1">
                          <button
                            onClick={() => startEditing(s)}
                            className="text-slate-400 hover:text-[#0f294a] p-1.5 cursor-pointer"
                            title="Edit student"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteStudent(s.id)}
                            className="text-slate-400 hover:text-rose-600 p-1.5 cursor-pointer"
                            title="Remove student"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </SidebarLayout>
  );
}