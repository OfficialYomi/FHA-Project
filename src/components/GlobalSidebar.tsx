import React from 'react';
import {
  TachometerIcon,
  BuildingIcon,
  MapMarkerIcon,
  UsersIcon,
  FileCheckIcon,
  StarIcon,
  ExclamationTriangleIcon,
  RobotIcon,
  CogIcon,
  ShieldCheckIcon,
  KeyIcon,
  PaletteIcon,
  FileTextIcon,
  ListCheckIcon,
  CreditCardIcon,
  ChartBarIcon,
  CameraIcon,
  UploadIcon,
  EnvelopeIcon,
  TicketIcon
} from './icons/FaIcons';

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface GlobalSidebarProps {
  currentRole: string;
  activeView: string;
  onSelectView: (view: string) => void;
  pendingCounts?: Record<string, number>;
}

export const GlobalSidebar: React.FC<GlobalSidebarProps> = ({
  currentRole,
  activeView,
  onSelectView
}) => {
  const getNavItems = (role: string): NavItem[] => {
    switch (role) {
      case 'SUPERADMIN':
        return [
          { id: 'dashboard', label: 'Governance Overview', icon: TachometerIcon },
          { id: 'admin-branding', label: 'Branding & Dual Logos', icon: PaletteIcon },
          { id: 'admin-credentials', label: 'Encrypted Vault', icon: ShieldCheckIcon },
          { id: 'admin-gateways', label: 'Payment Gateways & SMTP', icon: CreditCardIcon },
          { id: 'admin-users', label: 'User Accounts & KYC', icon: UsersIcon },
          { id: 'projects', label: 'Nationwide Projects', icon: BuildingIcon },
          { id: 'valuations', label: 'All Valuations', icon: FileCheckIcon },
          { id: 'submissions-queue', label: 'Submissions Queue', icon: FileTextIcon },
          { id: 'admin-reports', label: 'Executive Reports', icon: ChartBarIcon },
          { id: 'tickets', label: 'Contractor Tickets', icon: TicketIcon },
          { id: 'messages', label: 'Secure Dispatch', icon: EnvelopeIcon },
          { id: 'alerts', label: 'System Risk Logs', icon: ExclamationTriangleIcon },
          { id: 'yomi', label: 'YOMI AI Intelligence', icon: RobotIcon },
          { id: 'superadmin-settings', label: 'Custom Roles & RBAC', icon: KeyIcon },
          { id: 'settings', label: 'Account Settings', icon: CogIcon }
        ];

      case 'MD':
        return [
          { id: 'dashboard', label: 'Executive Overview', icon: TachometerIcon },
          { id: 'projects', label: 'National Schemes', icon: BuildingIcon },
          { id: 'estates', label: 'Geographic Map', icon: MapMarkerIcon },
          { id: 'contractors', label: 'Contractor Directory', icon: UsersIcon },
          { id: 'valuations', label: 'Executive Approvals', icon: FileCheckIcon },
          { id: 'submissions-queue', label: 'Submissions Queue', icon: FileTextIcon },
          { id: 'scorecards', label: 'Performance League', icon: StarIcon },
          { id: 'reports', label: 'Executive Reports', icon: ChartBarIcon },
          { id: 'messages', label: 'Secure Dispatch', icon: EnvelopeIcon },
          { id: 'alerts', label: 'Tactical Alerts', icon: ExclamationTriangleIcon },
          { id: 'yomi', label: 'YOMI AI Executive', icon: RobotIcon },
          { id: 'settings', label: 'Account Settings', icon: CogIcon }
        ];

      case 'PM':
        return [
          { id: 'dashboard', label: 'Operations Hub', icon: TachometerIcon },
          { id: 'projects', label: 'Supervised Schemes', icon: BuildingIcon },
          { id: 'valuations', label: 'Milestone Approvals', icon: FileCheckIcon },
          { id: 'submissions-queue', label: 'Submissions Queue', icon: FileTextIcon },
          { id: 'contractors', label: 'Site Contractors', icon: UsersIcon },
          { id: 'tickets', label: 'Contractor Tickets', icon: TicketIcon },
          { id: 'messages', label: 'Secure Dispatch', icon: EnvelopeIcon },
          { id: 'scorecards', label: 'Contractor Scoring', icon: StarIcon },
          { id: 'alerts', label: 'Site Risk Flags', icon: ExclamationTriangleIcon },
          { id: 'yomi', label: 'YOMI Assistant', icon: RobotIcon },
          { id: 'settings', label: 'Account Settings', icon: CogIcon }
        ];

      case 'QS':
        return [
          { id: 'dashboard', label: 'BOQ & Certification', icon: TachometerIcon },
          { id: 'valuations', label: 'Valuation Claims', icon: FileCheckIcon },
          { id: 'submissions-queue', label: 'Submissions Review', icon: FileTextIcon },
          { id: 'projects', label: 'Schemes BOQ Rates', icon: BuildingIcon },
          { id: 'contractors', label: 'Contractor Pricing', icon: UsersIcon },
          { id: 'messages', label: 'Secure Dispatch', icon: EnvelopeIcon },
          { id: 'scorecards', label: 'Cost Compliance', icon: StarIcon },
          { id: 'alerts', label: 'Financial Risks', icon: ExclamationTriangleIcon },
          { id: 'yomi', label: 'YOMI AI Advisor', icon: RobotIcon },
          { id: 'settings', label: 'Account Settings', icon: CogIcon }
        ];

      case 'RE':
        return [
          { id: 'dashboard', label: 'Site QA & Inspection', icon: TachometerIcon },
          { id: 'projects', label: 'Inspected Schemes', icon: BuildingIcon },
          { id: 'valuations', label: 'Verification Queue', icon: FileCheckIcon },
          { id: 'forensics', label: 'Neural Photo Audit', icon: CameraIcon },
          { id: 'submissions-queue', label: 'Site Logs & Reports', icon: FileTextIcon },
          { id: 'messages', label: 'Secure Dispatch', icon: EnvelopeIcon },
          { id: 'alerts', label: 'Engineering Risks', icon: ExclamationTriangleIcon },
          { id: 'settings', label: 'Account Settings', icon: CogIcon }
        ];

      case 'FD':
        return [
          { id: 'dashboard', label: 'Capital Control', icon: TachometerIcon },
          { id: 'valuations', label: 'Payment Pipeline', icon: FileCheckIcon },
          { id: 'payments', label: 'Disbursement Ledger', icon: CreditCardIcon },
          { id: 'contractors', label: 'Bank & TIN Details', icon: UsersIcon },
          { id: 'messages', label: 'Secure Dispatch', icon: EnvelopeIcon },
          { id: 'alerts', label: 'Disbursement Flags', icon: ExclamationTriangleIcon },
          { id: 'yomi', label: 'YOMI AI Fiscal', icon: RobotIcon },
          { id: 'settings', label: 'Account Settings', icon: CogIcon }
        ];

      case 'CONTRACTOR':
      default:
        return [
          { id: 'dashboard', label: 'Contractor Portal', icon: TachometerIcon },
          { id: 'projects', label: 'My Awarded Projects', icon: BuildingIcon },
          { id: 'valuations', label: 'Submit Valuation Claim', icon: FileCheckIcon },
          { id: 'submissions', label: 'Submit Site Report', icon: UploadIcon },
          { id: 'tickets', label: 'Helpdesk & Support', icon: TicketIcon },
          { id: 'messages', label: 'Message Project Team', icon: EnvelopeIcon },
          { id: 'scorecards', label: 'My Scorecard', icon: StarIcon },
          { id: 'alerts', label: 'Project Notices', icon: ExclamationTriangleIcon },
          { id: 'settings', label: 'Partner Settings', icon: CogIcon }
        ];
    }
  };

  const navItems = getNavItems(currentRole);

  return (
    <aside className="w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between shrink-0 select-none transition-colors duration-200">
      <div className="p-4 space-y-1 overflow-y-auto max-h-[calc(100vh-5rem)]">
        <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Navigation • {currentRole}
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id || 
              (item.id === 'dashboard' && activeView === 'overview') ||
              (item.id === 'admin-reports' && (activeView === 'reports' || activeView === 'admin-reports')) ||
              (item.id === 'submissions-queue' && (activeView === 'admin-operations' || activeView === 'submissions-queue'));

            return (
              <button
                key={item.id}
                onClick={() => onSelectView(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-200 ${
                  isActive
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/80'
                }`}
              >
                <div className="flex items-center space-x-3">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Platform Status */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50 dark:bg-slate-950/40 transition-colors duration-200">
        <div className="flex items-center space-x-2.5 text-xs text-slate-500 dark:text-slate-400">
          <div className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">FHA Enterprise Platform</span>
        </div>
      </div>
    </aside>
  );
};

export default GlobalSidebar;
