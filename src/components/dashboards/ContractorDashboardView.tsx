import React from 'react';
import { 
  BuildingIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon, 
  FileCheckIcon, 
  UploadIcon,
  StarIcon,
  ClockIcon
} from '../icons/FaIcons';

interface ContractorDashboardViewProps {
  metrics: any;
  projects: any[];
  contractors: any[];
  valuations: any[];
  alerts: any[];
  onNavigate: (view: string) => void;
}

export const ContractorDashboardView: React.FC<ContractorDashboardViewProps> = ({
  metrics,
  projects,
  contractors,
  valuations,
  alerts,
  onNavigate
}) => {
  const kpis = metrics?.contractorKpis || {
    activeContractsCount: projects.length,
    totalContractValue: contractors[0]?.contractAmount || 450000000,
    totalPaidOut: valuations.reduce((sum, v) => sum + (v.amountCertified || 0), 0),
    pendingClaimsCount: valuations.filter(v => v.status === 'PENDING' || v.status === 'Under Review').length,
    currentScorecardRank: "Tier 1 (#2 Overall)"
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-indigo-400 text-xs font-bold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse"></span>
              <span>Authorized Contractor Partner Portal</span>
            </div>
            <h1 className="text-2xl font-black text-white mt-1">Contract Execution & Milestone Claims</h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              Upload geotagged milestone photos, submit interim payment certificates, and track transparent multi-tier approval progress.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => onNavigate('valuations')}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-indigo-900/40 transition flex items-center space-x-2"
            >
              <UploadIcon className="w-4 h-4" />
              <span>Submit Valuation Claim</span>
            </button>
            <button
              onClick={() => onNavigate('submissions')}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl transition flex items-center space-x-2"
            >
              <FileCheckIcon className="w-4 h-4" />
              <span>Submit Site Report</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Active Contracts</span>
            <BuildingIcon className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">{kpis.activeContractsCount} Projects</div>
          <div className="text-xs text-indigo-400 mt-1">Total: ₦{(kpis.totalContractValue / 1000000).toFixed(1)}M</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Total Certified / Paid</span>
            <CheckCircleIcon className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-emerald-400 mt-2">₦{(kpis.totalPaidOut / 1000000).toFixed(1)}M</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Milestone disbursements received</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Claims in Review</span>
            <ClockIcon className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400 mt-2">{kpis.pendingClaimsCount}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Under technical verification</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>FHA Performance Rank</span>
            <StarIcon className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-300 mt-2">{kpis.currentScorecardRank}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Tier 1 Qualified Contractor</div>
        </div>
      </div>

      {/* Awarded Projects Grid */}
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center space-x-2">
            <BuildingIcon className="w-4 h-4 text-indigo-400" />
            <span>My Awarded Housing Schemes</span>
          </h3>
        </div>

        <div className="space-y-3">
          {projects.map((p) => (
            <div key={p.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-slate-100">{p.estateName} ({p.state})</div>
                <div className="text-xs text-slate-400 mt-0.5">Budget: ₦{((p.budget || 0) / 1000000).toFixed(1)}M • Type: {p.houseType}</div>
              </div>
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{p.progress}% Completed</div>
                  <div className="w-28 bg-slate-800 rounded-full h-1.5 mt-1">
                    <div className="bg-indigo-500 h-1.5 rounded-full" style={{ width: `${Math.min(100, p.progress)}%` }} />
                  </div>
                </div>
                <button
                  onClick={() => onNavigate('valuations')}
                  className="px-3 py-1.5 bg-indigo-600/20 text-indigo-300 hover:bg-indigo-600/30 border border-indigo-500/30 rounded-lg text-xs font-semibold transition"
                >
                  Submit Claim
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
export default ContractorDashboardView;
