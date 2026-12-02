import React, { useState, useEffect } from 'react';
import { 
  UserIcon, 
  KeyIcon, 
  BellIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon,
  ShieldCheckIcon,
  SunIcon,
  MoonIcon,
  CogIcon,
  ClockIcon,
  PlusIcon,
  TrashIcon
} from './icons/FaIcons';

interface UserSettingsViewProps {
  user: {
    id?: string;
    username: string;
    role: string;
    fullName?: string;
    email?: string;
    department?: string;
  };
  token?: string;
  onUserUpdated?: (updatedUser: any) => void;
}

interface Reminder {
  id: string;
  title: string;
  dueDate: string;
  category: 'INSPECTION' | 'VALUATION' | 'REPORT' | 'SECURITY';
  completed: boolean;
}

export const UserSettingsView: React.FC<UserSettingsViewProps> = ({
  user,
  token,
  onUserUpdated
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'appearance' | 'reminders' | 'security'>('profile');

  // Profile Form
  const [fullName, setFullName] = useState(user.fullName || user.username);
  const [email, setEmail] = useState(user.email || `${user.username}@fha.gov.ng`);
  const [department, setDepartment] = useState(user.department || 'Operations');

  // Appearance / Theme
  const [themeMode, setThemeMode] = useState<'system' | 'light' | 'dark'>(() => {
    return (localStorage.getItem('fha_theme_mode') as any) || 'system';
  });

  // Reminders
  const [reminders, setReminders] = useState<Reminder[]>(() => {
    const saved = localStorage.getItem('fha_user_reminders');
    if (saved) {
      try { return JSON.parse(saved); } catch {}
    }
    return [
      { id: '1', title: 'Kaduna Site Stage 2 WBS Inspection', dueDate: 'Tomorrow at 10:00 AM', category: 'INSPECTION', completed: false },
      { id: '2', title: 'Verify Gwarinpa Vista Roofing Valuation Claims', dueDate: 'Friday at 2:00 PM', category: 'VALUATION', completed: false },
      { id: '3', title: 'Review Weekly Contractor Submissions Queue', dueDate: 'Every Monday', category: 'REPORT', completed: true }
    ];
  });
  const [newReminderTitle, setNewReminderTitle] = useState('');
  const [newReminderDate, setNewReminderDate] = useState('');
  const [newReminderCategory, setNewReminderCategory] = useState<'INSPECTION' | 'VALUATION' | 'REPORT' | 'SECURITY'>('INSPECTION');

  // Password Form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };

  const showMsg = (text: string, err = false) => {
    setMessage(text);
    setIsError(err);
    setTimeout(() => setMessage(''), 4000);
  };

  // Handle Theme Change with System Detection
  const handleApplyTheme = (mode: 'system' | 'light' | 'dark') => {
    setThemeMode(mode);
    localStorage.setItem('fha_theme_mode', mode);

    let isDark = false;
    if (mode === 'system') {
      isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    } else {
      isDark = mode === 'dark';
    }

    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    showMsg(`Theme preference set to ${mode.toUpperCase()}.`);
  };

  // Listen to system theme changes if mode is 'system'
  useEffect(() => {
    if (themeMode !== 'system') return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [themeMode]);

  // Persist Reminders
  useEffect(() => {
    localStorage.setItem('fha_user_reminders', JSON.stringify(reminders));
  }, [reminders]);

  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newReminderTitle.trim()) return;
    const item: Reminder = {
      id: Date.now().toString(),
      title: newReminderTitle.trim(),
      dueDate: newReminderDate || 'Pending Schedule',
      category: newReminderCategory,
      completed: false
    };
    setReminders(prev => [item, ...prev]);
    setNewReminderTitle('');
    setNewReminderDate('');
    showMsg('Reminder added to schedule.');
  };

  const handleToggleReminder = (id: string) => {
    setReminders(prev => prev.map(r => r.id === id ? { ...r, completed: !r.completed } : r));
  };

  const handleDeleteReminder = (id: string) => {
    setReminders(prev => prev.filter(r => r.id !== id));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/auth/settings/profile', {
        method: 'POST',
        headers,
        body: JSON.stringify({ fullName, email, department })
      });
      const data = await res.json();
      if (res.ok) {
        showMsg('Profile information updated successfully.');
        onUserUpdated?.(data.user);
      } else {
        showMsg(data.error || 'Failed to update profile', true);
      }
    } catch {
      showMsg('Network error updating profile', true);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      return showMsg('New passwords do not match.', true);
    }
    if (newPassword.length < 6) {
      return showMsg('Password must be at least 6 characters.', true);
    }

    try {
      const res = await fetch('/api/auth/settings/password', {
        method: 'POST',
        headers,
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json();
      if (res.ok) {
        showMsg('Password updated successfully.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        showMsg(data.error || 'Failed to change password', true);
      }
    } catch {
      showMsg('Error changing password', true);
    }
  };

  return (
    <div className="w-full space-y-6 pb-16 animate-fadeIn text-slate-800 dark:text-slate-100">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 p-6 sm:p-8 rounded-2xl shadow-xl text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded uppercase tracking-wider">
                Personal Control Center
              </span>
              <span className="text-xs text-slate-400 font-mono">Role: {user.role}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Account & Platform Settings</h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Configure your profile identity, appearance modes, dynamic reminders, and credential safeguards.
            </p>
          </div>
        </div>

        {/* Global Notifications */}
        {message && (
          <div className={`mt-4 p-3 rounded-xl text-xs flex items-center space-x-2 ${
            isError ? 'bg-rose-500/20 border border-rose-500/40 text-rose-200' : 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-200'
          }`}>
            {isError ? <ExclamationTriangleIcon className="w-4 h-4" /> : <CheckCircleIcon className="w-4 h-4" />}
            <span>{message}</span>
          </div>
        )}

        {/* Tabs */}
        <div className="flex items-center space-x-2 mt-6 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab('profile')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              activeTab === 'profile'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                : 'bg-white/10 hover:bg-white/20 text-slate-300'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5" />
            <span>Profile Identity</span>
          </button>

          <button
            onClick={() => setActiveTab('appearance')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              activeTab === 'appearance'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                : 'bg-white/10 hover:bg-white/20 text-slate-300'
            }`}
          >
            <SunIcon className="w-3.5 h-3.5" />
            <span>Theme & Display</span>
          </button>

          <button
            onClick={() => setActiveTab('reminders')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              activeTab === 'reminders'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                : 'bg-white/10 hover:bg-white/20 text-slate-300'
            }`}
          >
            <ClockIcon className="w-3.5 h-3.5" />
            <span>System Reminders ({reminders.filter(r => !r.completed).length})</span>
          </button>

          <button
            onClick={() => setActiveTab('security')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              activeTab === 'security'
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                : 'bg-white/10 hover:bg-white/20 text-slate-300'
            }`}
          >
            <KeyIcon className="w-3.5 h-3.5" />
            <span>Security & Passwords</span>
          </button>
        </div>
      </div>

      {/* TAB 1: PROFILE IDENTITY */}
      {activeTab === 'profile' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm max-w-3xl space-y-6">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Personal Identity & Department</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Update your administrative profile details for correspondence, audit logging, and signature stamping.
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Full Name / Legal Signatory
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Official Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Department / Unit
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Assigned Platform Role
                </label>
                <input
                  type="text"
                  disabled
                  value={user.role}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-slate-500 font-mono font-bold"
                />
              </div>
            </div>

            <div className="flex justify-end pt-3">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-sm transition"
              >
                Save Profile Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: APPEARANCE & THEME DETECTION */}
      {activeTab === 'appearance' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm max-w-3xl space-y-6">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Appearance & Theme Mode</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize how the FHA Project Platform appears. Supports system OS preference detection with manual overrides.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* System Default */}
            <div
              onClick={() => handleApplyTheme('system')}
              className={`p-5 rounded-2xl border-2 cursor-pointer transition flex flex-col justify-between space-y-4 ${
                themeMode === 'system'
                  ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-md'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300">
                  <CogIcon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">System Default</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Automatically syncs with your computer operating system light or dark preference.
                </p>
              </div>
              <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                {themeMode === 'system' ? '✓ Currently Active' : 'Select'}
              </div>
            </div>

            {/* Light Mode */}
            <div
              onClick={() => handleApplyTheme('light')}
              className={`p-5 rounded-2xl border-2 cursor-pointer transition flex flex-col justify-between space-y-4 ${
                themeMode === 'light'
                  ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-md'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <SunIcon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">Light Mode</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  High-contrast bright daylight theme with clear borders and crisp typography.
                </p>
              </div>
              <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                {themeMode === 'light' ? '✓ Currently Active' : 'Select'}
              </div>
            </div>

            {/* Dark Mode */}
            <div
              onClick={() => handleApplyTheme('dark')}
              className={`p-5 rounded-2xl border-2 cursor-pointer transition flex flex-col justify-between space-y-4 ${
                themeMode === 'dark'
                  ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-md'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="space-y-2">
                <div className="w-10 h-10 rounded-xl bg-indigo-900 text-indigo-200 flex items-center justify-center">
                  <MoonIcon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">Dark Mode</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Deep slate and emerald executive cockpit mode for low-light command monitoring.
                </p>
              </div>
              <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                {themeMode === 'dark' ? '✓ Currently Active' : 'Select'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SYSTEM REMINDERS */}
      {activeTab === 'reminders' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm max-w-3xl space-y-6">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Operational Reminders & Schedule</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Personalized scheduled tasks, site inspection alerts, and milestone review deadlines.
            </p>
          </div>

          {/* Add Reminder Form */}
          <form onSubmit={handleAddReminder} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-3 text-xs">
            <div className="font-bold text-slate-800 dark:text-slate-200">Create New Reminder</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Reminder title..."
                value={newReminderTitle}
                onChange={(e) => setNewReminderTitle(e.target.value)}
                className="col-span-1 sm:col-span-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              />
              <select
                value={newReminderCategory}
                onChange={(e) => setNewReminderCategory(e.target.value as any)}
                className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              >
                <option value="INSPECTION">Inspection</option>
                <option value="VALUATION">Valuation</option>
                <option value="REPORT">Report Review</option>
                <option value="SECURITY">Security</option>
              </select>
            </div>
            <div className="flex items-center justify-between gap-3 pt-1">
              <input
                type="text"
                placeholder="Schedule or target date (e.g. Next Tuesday 9 AM)..."
                value={newReminderDate}
                onChange={(e) => setNewReminderDate(e.target.value)}
                className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition"
              >
                Add Reminder
              </button>
            </div>
          </form>

          {/* Reminders List */}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {reminders.map((r) => (
              <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    checked={r.completed}
                    onChange={() => handleToggleReminder(r.id)}
                    className="w-4 h-4 rounded text-emerald-600 cursor-pointer"
                  />
                  <div>
                    <div className={`font-semibold ${r.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                      {r.title}
                    </div>
                    <div className="text-[11px] text-slate-400 flex items-center space-x-2">
                      <span>{r.dueDate}</span>
                      <span>•</span>
                      <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">{r.category}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => handleDeleteReminder(r.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-500 transition"
                  title="Delete reminder"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: SECURITY & PASSWORDS */}
      {activeTab === 'security' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm max-w-3xl space-y-6">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Security Safeguards & Password</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Update your account password using argon2 / bcrypt password hashing. Never reuse passwords across platforms.
            </p>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4 text-xs max-w-md">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                New Password
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-sm transition"
              >
                Update Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default UserSettingsView;
