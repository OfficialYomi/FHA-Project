import React, { useState, useEffect } from 'react';
import { Project, User as AppUser } from '../types';
import { FhaLogo } from './FhaLogo';
import { 
  LayoutDashboard, 
  HardHat, 
  UserCheck, 
  CreditCard, 
  Award, 
  FileSpreadsheet, 
  MessageSquare, 
  AlertTriangle,
  Building,
  ChevronRight,
  ChevronLeft,
  LogOut,
  Users,
  Layers,
  Palette,
  Shield,
  Key
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  pendingAlertsCount: number;
  pendingOnboardingCount: number;
  pendingValuationsCount: number;
  projects: Project[];
  onSelectProject: (projectId: string) => void;
  currentUser: AppUser | null;
  onLogout: () => void;
  theme?: 'light' | 'dark';
  isCollapsed?: boolean;
  setIsCollapsed?: (collapsed: boolean | ((prev: boolean) => boolean)) => void;
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  pendingAlertsCount,
  pendingOnboardingCount,
  pendingValuationsCount,
  projects,
  onSelectProject,
  currentUser,
  onLogout,
  theme = 'light',
  isCollapsed: propIsCollapsed,
  setIsCollapsed: propSetIsCollapsed
}: SidebarProps) {
  const [internalCollapsed, setInternalCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768; // Auto-collapse on mobile (< 768px)
    }
    return false;
  });

  const isCollapsed = propIsCollapsed !== undefined ? propIsCollapsed : internalCollapsed;
  const setIsCollapsed = propSetIsCollapsed !== undefined ? propSetIsCollapsed : setInternalCollapsed;

  // Auto-collapse when resized below 768px
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 768) {
        setIsCollapsed(true);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [setIsCollapsed]);

  const handleNavClick = (tabId: string) => {
    setActiveTab(tabId);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsCollapsed(true);
    }
  };

  const handleProjectClick = (projectId: string) => {
    onSelectProject(projectId);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setIsCollapsed(true);
    }
  };
  
  // Exact list of menu items from the original repository
  const allMenuItems = [
    { id: 'dashboard', name: 'Executive Dashboard', icon: LayoutDashboard, roles: ['MD', 'PM', 'FD', 'CT', 'CONTRACTOR', 'SUPERADMIN'] },
    { id: 'projects', name: 'Project Delivery & PM', icon: HardHat, roles: ['MD', 'PM', 'QS', 'RE', 'CONTRACTOR', 'SUPERADMIN'] },
    { id: 'estates', name: 'All Estates Directory', icon: Layers, roles: ['MD', 'PM', 'QS', 'RE', 'FD', 'CT', 'SUPERADMIN'] },
    { id: 'onboarding', name: 'Contractor Onboarding', icon: UserCheck, count: pendingOnboardingCount, roles: ['MD', 'PM', 'SUPERADMIN'] },
    { id: 'valuations', name: 'Valuation & Payments', icon: CreditCard, count: pendingValuationsCount, roles: ['MD', 'PM', 'QS', 'RE', 'FD', 'CT', 'CONTRACTOR', 'SUPERADMIN'] },
    { id: 'scorecards', name: 'Performance Scorecards', icon: Award, roles: ['MD', 'PM', 'SUPERADMIN'] },
    { id: 'reports', name: 'Weekly Progress Reports', icon: FileSpreadsheet, roles: ['MD', 'PM', 'QS', 'RE', 'FD', 'CT', 'SUPERADMIN'] },
    { id: 'assistant', name: 'Executive AI (Yomi)', icon: MessageSquare, highlight: true, roles: ['MD', 'PM', 'QS', 'RE', 'FD', 'CT', 'SUPERADMIN'] },
    { id: 'alerts', name: 'Risk & Exception Alerts', icon: AlertTriangle, count: pendingAlertsCount, urgent: true, roles: ['MD', 'PM', 'SUPERADMIN'] },
    { id: 'users', name: 'Manage Users', icon: Users, roles: ['MD', 'PM', 'SUPERADMIN'] },
    // Superadmin specific governance panels
    { id: 'admin-branding', name: 'Branding & Dual Logos', icon: Palette, roles: ['SUPERADMIN'] },
    { id: 'admin-credentials', name: 'Encrypted Vault', icon: Shield, roles: ['SUPERADMIN'] },
    { id: 'admin-gateways', name: 'Payment Gateways & SMTP', icon: CreditCard, roles: ['SUPERADMIN'] },
    { id: 'superadmin-settings', name: 'Custom Roles & RBAC', icon: Key, roles: ['SUPERADMIN'] }
  ];

  // Filter based on logged-in user role
  const userRole = currentUser?.role || 'MD';
  const menuItems = allMenuItems.filter(item => {
    // Contractor is strictly barred from AI Assistant
    if (userRole === 'CONTRACTOR' && item.id === 'assistant') return false;
    return item.roles.includes(userRole);
  });

  // Filter projects for contractor to only show their company's projects
  const displayedProjects = userRole === 'CONTRACTOR'
    ? projects.filter(p => p.contractorId === currentUser?.contractorId)
    : projects;

  return (
    <>
      {/* Mobile Backdrop Overlay (< 768px) */}
      {!isCollapsed && (
        <div 
          onClick={() => setIsCollapsed(true)}
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 md:hidden transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Responsive Sidebar Container */}
      <aside 
        id="main-sidebar" 
        className={`fixed inset-y-0 left-0 z-50 md:static md:inset-auto bg-white dark:bg-[#080808] border-r border-slate-300 dark:border-white/10 flex flex-col justify-between shrink-0 transition-all duration-300 print:hidden select-none ${
          isCollapsed ? '-translate-x-full md:translate-x-0 md:w-20' : 'translate-x-0 w-72 sm:w-64 shadow-2xl md:shadow-none'
        }`}
      >
        {/* Header Branding */}
        {isCollapsed ? (
          <div className="h-16 flex items-center justify-center border-b border-slate-300 dark:border-white/10 shrink-0">
            <button 
              onClick={() => setIsCollapsed(false)} 
              className="p-2 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg transition cursor-pointer"
              title="Expand Sidebar"
            >
              <ChevronRight className="w-5 h-5 text-emerald-600" />
            </button>
          </div>
        ) : (
          <div className="h-16 flex items-center justify-between px-4 border-b border-slate-300 dark:border-white/10 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 flex items-center justify-center shrink-0">
                <FhaLogo size={38} showText={false} />
              </div>
              <div>
                <h1 className="text-sm sm:text-base font-semibold tracking-tight text-slate-900 dark:text-white leading-none font-serif" style={{ fontFamily: 'Georgia, serif' }}>
                  NHDP PORTAL
                </h1>
                <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold uppercase tracking-widest mt-1">Project Cockpit</p>
              </div>
            </div>
            <button 
              onClick={() => setIsCollapsed(true)} 
              className="p-1.5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg transition cursor-pointer"
              title="Collapse Sidebar"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Navigation Menu */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-6">
          <nav className="space-y-1.5">
            {!isCollapsed && (
              <div className="px-3 mb-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                Workspaces & Workflows
              </div>
            )}
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  id={`nav-${item.id}`}
                  onClick={() => handleNavClick(item.id)}
                  title={isCollapsed ? item.name : undefined}
                  className={`w-full flex items-center ${isCollapsed ? 'justify-center px-1' : 'justify-between px-3'} py-2.5 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
                    isActive
                      ? 'bg-emerald-700 text-white font-bold shadow-sm'
                      : item.highlight
                      ? 'bg-emerald-500/10 dark:bg-white/5 text-emerald-800 dark:text-emerald-400 border border-emerald-500/30 dark:border-white/10 hover:bg-emerald-500/15 dark:hover:bg-white/10'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <div className={`flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'} relative w-full`}>
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : item.highlight ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-400'}`} />
                    {!isCollapsed && <span className="truncate">{item.name}</span>}
                    
                    {isCollapsed && item.count !== undefined && item.count > 0 && (
                      <span className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center bg-rose-600 text-white rounded-full text-[8px] font-extrabold border border-black shadow shadow-rose-600/50">
                        {item.count}
                      </span>
                    )}
                  </div>
                  
                  {!isCollapsed && item.count !== undefined && item.count > 0 && (
                    <span className={`px-2 py-0.5 text-[9px] rounded font-extrabold shrink-0 ${
                      item.urgent 
                        ? isActive 
                          ? 'bg-black/20 text-white font-extrabold'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30' 
                        : isActive
                          ? 'bg-black/20 text-white font-extrabold'
                          : 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-400 border border-emerald-500/30'
                    }`}>
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Short-cut submenu: Quick Project Switcher */}
          {!isCollapsed && displayedProjects.length > 0 && (
            <div className="space-y-2">
              <div className="px-3 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                Estate Schemes Shortcuts
              </div>
              
              <div className="space-y-1 max-h-[180px] overflow-y-auto pr-1">
                {displayedProjects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => handleProjectClick(p.id)}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-md text-[11px] font-medium text-slate-700 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white transition group text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <div className={`w-1.5 h-1.5 rounded-full ${
                        p.status === 'Completed' ? 'bg-emerald-500' : p.status === 'Delayed' ? 'bg-rose-500 animate-pulse' : 'bg-emerald-600'
                      }`} />
                      <span className="truncate">{p.estateName}</span>
                    </div>
                    <ChevronRight className="w-3 h-3 text-slate-400 dark:text-slate-600 opacity-0 group-hover:opacity-100 transition" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Footer Profile */}
        <div className="p-3 sm:p-4 border-t border-slate-300 dark:border-white/10 bg-slate-50 dark:bg-[#0a0a0a]">
          {isCollapsed ? (
            <div className="flex flex-col items-center gap-4">
              <div 
                title={`${currentUser?.name} (${currentUser?.role})`}
                className="w-8 h-8 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm cursor-help"
              >
                {currentUser?.role ? currentUser.role.charAt(0) : 'U'}
              </div>
              <button 
                onClick={onLogout}
                title="Log Out"
                className="p-1.5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 p-2 bg-white dark:bg-white/5 rounded-xl border border-slate-300 dark:border-white/10">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div className="w-8 h-8 rounded-full bg-emerald-700 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm">
                  {currentUser?.role ? currentUser.role.charAt(0) : 'U'}
                </div>
                <div className="overflow-hidden">
                  <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">{currentUser?.name || 'Managing Director'}</div>
                  <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate">{currentUser?.email || 'user@fha.gov.ng'}</div>
                </div>
              </div>
              
              <button 
                onClick={onLogout}
                title="Log Out"
                className="p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg transition shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
