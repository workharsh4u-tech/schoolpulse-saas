'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getSession, clearSession, UserSession } from '../lib/auth';
import {
  LayoutDashboard,
  ClipboardCheck,
  Users,
  Menu,
  X,
  GraduationCap,
  ShieldCheck,
  LogOut,
  UserCog,
  IndianRupee,
} from 'lucide-react';

interface SidebarLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
}

export default function SidebarLayout({ children, title, subtitle }: SidebarLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [session, setSession] = useState<UserSession | null>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const current = getSession();
    if (!current) {
      router.push('/login');
    } else {
      setSession(current);
    }
  }, [router]);

  const handleLogout = () => {
    clearSession();
    router.push('/login');
  };

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Verifying institutional session...
      </div>
    );
  }

  const navItems =
    session.role === 'PRINCIPAL'
      ? [
          { name: 'Attendance Dashboard', href: '/dashboard', icon: LayoutDashboard },
          { name: 'Mark Attendance', href: '/', icon: ClipboardCheck },
          { name: 'Fees & Reminders', href: '/fees', icon: IndianRupee },
          { name: 'Student Directory', href: '/upload', icon: Users },
          { name: 'Staff Logins', href: '/staff', icon: UserCog },
        ]
      : session.role === 'ADMIN'
      ? [
          { name: 'Fees & Reminders', href: '/fees', icon: IndianRupee },
          { name: 'Student Directory', href: '/upload', icon: Users },
          { name: 'Staff Logins', href: '/staff', icon: UserCog },
        ]
      : [{ name: 'Mark Attendance', href: '/', icon: ClipboardCheck }];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row">
      {/* Mobile Header */}
      <header className="md:hidden bg-[#0f294a] text-white px-4 py-3.5 flex items-center justify-between sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <p className="font-bold text-sm leading-tight truncate max-w-[200px]">
              {session.school_name}
            </p>
            <p className="text-[11px] text-slate-300">{session.role}</p>
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition cursor-pointer"
          aria-label="Toggle Menu"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#0f294a] text-white px-4 pb-5 pt-2 space-y-1.5 border-b border-white/10">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-white text-[#0f294a] font-semibold'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.name}
              </Link>
            );
          })}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-rose-200 hover:bg-white/10 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sign Out ({session.name})
          </button>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="p-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0f294a] text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5 text-amber-300" />
            </div>
            <div className="overflow-hidden">
              <h2 className="font-bold text-sm text-slate-900 leading-snug truncate">
                {session.school_name}
              </h2>
              <p className="text-xs text-slate-500">Session 2026–27</p>
            </div>
          </div>

          <div className="mt-4 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0f294a] shrink-0" />
            <div>
              <p className="text-[11px] font-semibold text-slate-700 leading-none">
                SchoolPulse
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">Multi-School Attendance</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? 'bg-slate-100 text-[#0f294a] font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#0f294a]' : 'text-slate-400'}`} />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-2.5 px-2">
            <div className="w-8 h-8 rounded-full bg-[#0f294a] text-white text-xs font-bold flex items-center justify-center shrink-0">
              {session.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-bold text-slate-800 truncate">{session.name}</p>
              <p className="text-[10px] font-semibold text-slate-500">
                {session.role === 'ADMIN' ? 'MANAGER / ADMIN' : session.role}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:pl-64">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="mb-6 bg-[#0f294a] text-white rounded-2xl p-5 sm:p-6 shadow-xs">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{title}</h1>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-300 mt-1">{subtitle}</p>
            )}
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}