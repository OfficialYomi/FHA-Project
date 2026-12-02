import React from 'react';
import { 
  BuildingIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon, 
  FileCheckIcon, 
  ClockIcon,
  UploadIcon
} from '../icons/FaIcons';

interface PMDashboardViewProps {
  metrics: any;
  projects: any[];
  contractors: any[];
  valuations: any[];
  alerts: any[];
  onNavigate: (view: string) => void;
}

export const PMDashboardView: React.FC<PMDashboardViewProps> = ({
  metrics,
  projects,
  contractors,
  valuations,
  alerts,
  onNavigate
}) => {
  const kpis = metrics?.projectManagementKpis || {
    activeSupervised: projects.length,
    onSchedule: projects.filter(p => p.status === 'On Schedule').length,
    delayed: projects.filter(p => p.status === 'Delayed').length,
    needsAttention: projects.filter(p => p.status === 'Needs Attention').length,
    milestonesPendingReview: valuations.filter(v => v.currentStage === 'project_manager_approve').length
  };

  const bottlenecks = metrics?.scheduleBottlenecks || [];

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-sky-400 text-xs font-bold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-sky-400 animate-pulse"></span>
              <span>Project Management Operations Command Hub</span>
            </div>
            <h1 className="text-2xl font-black text-white mt-1">Supervised Construction Schemes</h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              Track physical milestone completion rates, review contractor submissions, and clear critical path schedule bottlenecks.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => onNavigate('projects')}
              className="px-4 py-2.5 bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-sky-900/40 transition flex items-center space-x-2"
            >
              <BuildingIcon className="w-4 h-4" />
              <span>Manage Schemes</span>
            </button>
            <button
              onClick={() => onNavigate('submissions')}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition flex items-center space-x-2"
            >
              <UploadIcon className="w-4 h-4" />
              <span>Site Submissions</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Supervised Schemes</span>
            <BuildingIcon className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">{kpis.activeSupervised}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Total active on site</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>On Schedule</span>
            <CheckCircleIcon className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400 mt-2">{kpis.onSchedule}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Passing critical milestones</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Delayed / Attention</span>
            <ExclamationTriangleIcon className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400 mt-2">{kpis.delayed + kpis.needsAttention}</div>
          <div className="text-xs text-amber-400 mt-1">Requires PM intervention</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Pending PM Approvals</span>
            <FileCheckIcon className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-black text-sky-400 mt-2">{kpis.milestonesPendingReview}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Awaiting PM sign-off</div>
        </div>
      </div>

      {/* Supervised Schemes List */}
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center space-x-2">
            <BuildingIcon className="w-4 h-4 text-sky-400" />
            <span>Active Site Progress Roster</span>
          </h3>
          <button onClick={() => onNavigate('projects')} className="text-xs text-sky-400 hover:underline">
            View All
          </button>
        </div>
        <div className="space-y-3">
          {projects.map((p) => (
            <div key={p.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-slate-100">{p.estateName} ({p.state})</div>
                <div className="text-xs text-slate-400 mt-0.5">Contractor: {p.contractorName} • House Type: {p.houseType}</div>
              </div>
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{p.progress}% Completed</div>
                  <div className="w-28 bg-slate-800 rounded-full h-1.5 mt-1">
                    <div className="bg-sky-500 h-1.5 rounded-full" style={{ width: `${Math.min(100, p.progress)}%` }} />
                  </div>
                </div>
                <span className={`px-2.5 py-1 text-xs font-bold rounded-lg ${
                  p.status === 'On Schedule' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                }`}>
                  {p.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
export default PMDashboardView;
