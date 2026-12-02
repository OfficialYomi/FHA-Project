import React, { useEffect, useState } from 'react';
import { FhaLogo } from './FhaLogo';
import { 
  BuildingIcon, 
  UserIcon, 
  BellIcon, 
  CogIcon, 
  SignOutIcon, 
  PaletteIcon,
  ChevronDownIcon,
  CheckCircleIcon,
  RobotIcon,
  SunIcon,
  MoonIcon,
  ArrowRightIcon,
  ShieldCheckIcon
} from './icons/FaIcons';

interface BrandingInfo {
  appName: string;
  primaryColor: string;
  secondaryColor: string;
  logoUrl: string;
  darkLogoUrl?: string;
  headerText: string;
  footerText: string;
}

interface GlobalHeaderProps {
  user: {
    id?: string;
    username: string;
    role: string;
    originalRole?: string;
    fullName?: string;
    email?: string;
    department?: string;
  };
  onRoleChange?: (newRole: string) => void;
  onNavigate: (view: string) => void;
  onLogout: () => void;
  activeView: string;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
}

const ROLES = [
  { id: 'SUPERADMIN', label: 'Superadmin (Governance)' },
  { id: 'MD', label: 'Managing Director (Executive)' },
  { id: 'PM', label: 'Project Manager (Operations)' },
  { id: 'QS', label: 'Quantity Surveyor (Cost & BOQ)' },
  { id: 'RE', label: 'Resident Engineer (Site & QA)' },
  { id: 'FD', label: 'Finance Director (Disbursements)' },
  { id: 'CONTRACTOR', label: 'Contractor Partner (Portal)' }
];

export const GlobalHeader: React.FC<GlobalHeaderProps> = ({
  user,
  onRoleChange,
  onNavigate,
  onLogout,
  activeView,
  theme = 'dark',
  onToggleTheme
}) => {
  const [branding, setBranding] = useState<BrandingInfo>({
    appName: 'Federal Housing Authority',
    primaryColor: '#047857',
    secondaryColor: '#059669',
    logoUrl: '/favicon.svg',
    headerText: 'Federal Housing Authority (FHA) • Project Delivery Platform',
    footerText: '© 2026 Federal Housing Authority of Nigeria.'
  });
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);

  useEffect(() => {
    fetch('/api/branding')
      .then(res => res.json())
      .then(data => {
        if (data && data.appName) {
          setBranding(data);
        }
      })
      .catch(() => {});
  }, []);

  const isSuperadmin = user.role === 'SUPERADMIN' || user.originalRole === 'SUPERADMIN';

  return (
    <header className="sticky top-0 z-40 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white shadow-xs transition-colors duration-200">
      <div className="w-full px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Brand & Logo - Clean Solid Branding (No Live tag) */}
          <div className="flex items-center space-x-3.5 cursor-pointer" onClick={() => onNavigate('dashboard')}>
            <div className="p-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs flex items-center justify-center">
              <FhaLogo size={42} theme={theme === 'light' ? 'light' : 'dark'} logoUrl={branding.logoUrl} darkLogoUrl={branding.darkLogoUrl} className="w-9 h-9 sm:w-10 sm:h-10" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-lg tracking-tight text-slate-900 dark:text-slate-100">{branding.appName}</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block truncate max-w-md">
                {branding.headerText}
              </p>
            </div>
          </div>

          {/* Controls & User Profile (Role removed from heading) */}
          <div className="flex items-center space-x-3">

            {/* Theme Toggle Button */}
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                className="p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-all border border-slate-200 dark:border-slate-800"
                title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
                aria-label="Toggle Theme"
              >
                {theme === 'dark' ? (
                  <SunIcon className="w-4 h-4 text-amber-400 hover:text-amber-300 transition-colors" />
                ) : (
                  <MoonIcon className="w-4 h-4 text-slate-700 hover:text-emerald-700 transition-colors" />
                )}
              </button>
            )}

            {/* YOMI AI Tactical Launcher (Strictly Restricted from Contractor) */}
            {user.role !== 'CONTRACTOR' && (
              <button
                type="button"
                onClick={() => onNavigate('yomi')}
                className={`p-2 rounded-xl transition-all border ${
                  activeView === 'yomi'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'text-slate-600 dark:text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-800'
                }`}
                title="Open YOMI AI Executive Advisor"
                aria-label="YOMI AI Executive Advisor"
              >
                <RobotIcon className="w-4 h-4" />
              </button>
            )}

            {/* Notifications Shortcut */}
            <button 
              type="button"
              onClick={() => onNavigate('alerts')}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 transition relative"
              title="Risk & Tactical Alerts"
            >
              <BellIcon className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-rose-500 rounded-full animate-pulse" />
            </button>

            {/* User Profile Avatar & Solid Popover */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
                className="flex items-center space-x-2.5 p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
              >
                <div className="w-8 h-8 rounded-lg bg-slate-700 flex items-center justify-center text-sm font-bold text-white shadow-xs">
                  {(user.fullName || user.username).charAt(0).toUpperCase()}
                </div>
                <div className="text-left hidden md:block">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-200 truncate max-w-[120px]">
                    {user.fullName || user.username}
                  </div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[120px]">
                    {user.department || 'Federal Housing Authority'}
                  </div>
                </div>
                <ChevronDownIcon className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
              </button>

              {isProfileMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-200">{user.fullName || user.username}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{user.email || `${user.username}@fha.gov.ng`}</div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onNavigate('settings');
                      setIsProfileMenuOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center space-x-2.5 transition"
                  >
                    <CogIcon className="w-4 h-4 text-slate-400" />
                    <span>Account Settings</span>
                  </button>

                  {isSuperadmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onNavigate('superadmin-settings');
                          setIsProfileMenuOpen(false);
                        }}
                        className="w-full text-left px-4 py-2 text-xs text-rose-500 dark:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center space-x-2.5 transition"
                      >
                        <PaletteIcon className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                        <span>Superadmin Settings</span>
                      </button>

                      <div className="border-t border-slate-100 dark:border-slate-800 my-1.5"></div>
                      <div className="px-4 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                        <span>Perspective Preview</span>
                        <span className="text-[9px] text-emerald-500 font-medium">Superadmin</span>
                      </div>

                      {user.role !== 'SUPERADMIN' && (
                        <button
                          type="button"
                          onClick={() => {
                            onRoleChange?.('SUPERADMIN');
                            setIsProfileMenuOpen(false);
                          }}
                          className="w-full text-left px-4 py-1.5 text-xs font-bold text-amber-500 dark:text-amber-400 bg-amber-500/10 hover:bg-amber-500/20 flex items-center justify-between transition"
                        >
                          <span>Reset to Superadmin</span>
                          <ArrowRightIcon className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {ROLES.map(r => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            onRoleChange?.(r.id);
                            setIsProfileMenuOpen(false);
                          }}
                          className={`w-full text-left px-4 py-1.5 text-xs flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 transition ${user.role === r.id ? 'text-emerald-500 dark:text-emerald-400 font-bold bg-emerald-500/10' : 'text-slate-700 dark:text-slate-300'}`}
                        >
                          <span>{r.label}</span>
                          {user.role === r.id && <CheckCircleIcon className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />}
                        </button>
                      ))}
                    </>
                  )}

                  <div className="border-t border-slate-200 dark:border-slate-800 my-1"></div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full text-left px-4 py-2 text-xs text-rose-500 hover:bg-rose-500/10 flex items-center space-x-2.5 transition"
                  >
                    <SignOutIcon className="w-4 h-4 text-rose-500" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
    </header>
  );
};
export default GlobalHeader;
