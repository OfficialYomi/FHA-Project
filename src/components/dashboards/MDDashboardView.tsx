import React from 'react';
import { 
  BuildingIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon, 
  FileCheckIcon, 
  UsersIcon, 
  MapMarkerIcon, 
  ArrowRightIcon,
  StarIcon
} from '../icons/FaIcons';

interface MDDashboardViewProps {
  metrics: any;
  projects: any[];
  contractors: any[];
  valuations: any[];
  alerts: any[];
  onNavigate: (view: string) => void;
}

export const MDDashboardView: React.FC<MDDashboardViewProps> = ({
  metrics,
  projects,
  contractors,
  valuations,
  alerts,
  onNavigate
}) => {
  const kpis = metrics?.executiveKpis || {
    totalCapitalDisbursed: 285000000,
    totalActiveProjects: projects.length,
    portfolioBudget: 850000000,
    averageCompletionRate: 64.2,
    pendingExecutiveApprovals: 2,
    severeRiskAlerts: 1
  };

  const zonal = metrics?.zonalDistribution || [
    { zone: "North Central (Abuja/Nasarawa)", count: 2 },
    { zone: "South West (Lagos/Oyo)", count: 1 },
    { zone: "South South (Rivers/Delta)", count: 0 },
    { zone: "North West (Kano/Kaduna)", count: 0 },
    { zone: "South East (Enugu/Anambra)", count: 0 }
  ];

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Executive Briefing Deck • Office of the Managing Director</span>
            </div>
            <h1 className="text-2xl font-black text-white mt-1">National Housing Portfolio Command</h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              High-level strategic execution status, capital disbursement velocity, and risk oversight across all 36 States and the FCT.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => onNavigate('valuations')}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-900/40 transition flex items-center space-x-2"
            >
              <FileCheckIcon className="w-4 h-4" />
              <span>Review Approvals ({kpis.pendingExecutiveApprovals})</span>
            </button>
            <button
              onClick={() => onNavigate('yomi')}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition"
            >
              Ask YOMI AI
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Capital Certified / Disbursed</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
              <FileCheckIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">
            ₦{(kpis.totalCapitalDisbursed / 1000000).toFixed(1)}M
          </div>
          <div className="text-xs text-emerald-400 mt-1 flex items-center space-x-1">
            <span>Budget: ₦{(kpis.portfolioBudget / 1000000).toFixed(1)}M</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Active National Schemes</span>
            <div className="w-8 h-8 rounded-lg bg-sky-500/10 text-sky-400 flex items-center justify-center">
              <BuildingIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">{kpis.totalActiveProjects} Schemes</div>
          <div className="text-xs text-sky-400 mt-1">Across 6 Geo-Political Zones</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Average Delivery Rate</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center">
              <CheckCircleIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">{kpis.averageCompletionRate}%</div>
          <div className="w-full bg-slate-800 rounded-full h-1.5 mt-2">
            <div 
              className="bg-emerald-500 h-1.5 rounded-full" 
              style={{ width: `${Math.min(100, kpis.averageCompletionRate)}%` }} 
            />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Critical Engineering Risks</span>
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-400 flex items-center justify-center">
              <ExclamationTriangleIcon className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-rose-400 mt-2">{kpis.severeRiskAlerts} Escalated</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Requires MD Attention</div>
        </div>
      </div>

      {/* Two Column Layout: Zonal Breakdown & Top Contractors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Zonal Project Distribution */}
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center space-x-2">
              <MapMarkerIcon className="w-4 h-4 text-emerald-400" />
              <span>Zonal Scheme Distribution</span>
            </h3>
            <button onClick={() => onNavigate('estates')} className="text-xs text-emerald-400 hover:underline">
              View Map
            </button>
          </div>
          <div className="space-y-3">
            {zonal.map((z: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">{z.zone}</span>
                <span className="px-2.5 py-1 text-xs font-bold bg-slate-100 dark:bg-slate-700/60 text-emerald-700 dark:text-emerald-400 rounded-lg">
                  {z.count} {z.count === 1 ? 'Project' : 'Projects'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top Tier Contractors */}
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center space-x-2">
              <UsersIcon className="w-4 h-4 text-emerald-400" />
              <span>Contractor League Rankings</span>
            </h3>
            <button onClick={() => onNavigate('contractors')} className="text-xs text-emerald-400 hover:underline">
              Full Directory
            </button>
          </div>
          <div className="space-y-3">
            {contractors.slice(0, 4).map((c, idx) => (
              <div key={c.id || idx} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{c.companyName}</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">Awarded: ₦{((c.contractAmount || 0) / 1000000).toFixed(1)}M</div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="px-2 py-0.5 text-xs font-semibold bg-amber-500/10 text-amber-300 rounded border border-amber-500/20">
                    Rating: {c.rating || 4.8} / 5.0
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};
export default MDDashboardView;
