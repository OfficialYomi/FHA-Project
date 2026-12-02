import React from 'react';
import { 
  FileCheckIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon, 
  BuildingIcon,
  ArrowRightIcon
} from '../icons/FaIcons';

interface QSDashboardViewProps {
  metrics: any;
  projects: any[];
  contractors: any[];
  valuations: any[];
  alerts: any[];
  onNavigate: (view: string) => void;
}

export const QSDashboardView: React.FC<QSDashboardViewProps> = ({
  metrics,
  projects,
  contractors,
  valuations,
  alerts,
  onNavigate
}) => {
  const kpis = metrics?.quantitySurveyorKpis || {
    pendingCertificationCount: valuations.filter(v => v.currentStage === 'quantity_surveyor_certify').length,
    totalValueCertified: valuations.reduce((sum, v) => sum + (v.amountCertified || 0), 0),
    totalValueClaimed: valuations.reduce((sum, v) => sum + (v.amountRequested || 0), 0),
    varianceVarianceRatio: "3.8%",
    boqDiscrepanciesLogged: 2
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-amber-400 text-xs font-bold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
              <span>Quantity Surveying & Cost Certification Deck</span>
            </div>
            <h1 className="text-2xl font-black text-white mt-1">Interim Valuation & BOQ Audit</h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              Inspect contractor material schedules, verify bill of quantities compliance, and certify milestone valuations before executive sign-off.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => onNavigate('valuations')}
              className="px-4 py-2.5 bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-amber-900/40 transition flex items-center space-x-2"
            >
              <FileCheckIcon className="w-4 h-4" />
              <span>Certify Valuations ({kpis.pendingCertificationCount})</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Pending Certification</span>
            <FileCheckIcon className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400 mt-2">{kpis.pendingCertificationCount} Claims</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Awaiting QS Valuation Review</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Total Value Certified</span>
            <CheckCircleIcon className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">₦{(kpis.totalValueCertified / 1000000).toFixed(1)}M</div>
          <div className="text-xs text-emerald-400 mt-1">Approved & Passed to FD</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Total Value Claimed</span>
            <BuildingIcon className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">₦{(kpis.totalValueClaimed / 1000000).toFixed(1)}M</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Gross Contractor Invoices</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>BOQ Variance Ratio</span>
            <ExclamationTriangleIcon className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-black text-rose-400 mt-2">{kpis.varianceVarianceRatio}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Within standard 5% tolerance</div>
        </div>
      </div>

      {/* Valuations Table */}
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center space-x-2">
            <FileCheckIcon className="w-4 h-4 text-amber-400" />
            <span>Valuation Queue for Quantity Surveying Certification</span>
          </h3>
          <button onClick={() => onNavigate('valuations')} className="text-xs text-amber-400 hover:underline">
            Open Claims Console
          </button>
        </div>

        <div className="space-y-3">
          {valuations.map((v) => (
            <div key={v.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-slate-100">{v.contractorName} • {v.estateName}</div>
                <div className="text-xs text-slate-400 mt-0.5">Invoice #{v.invoiceNumber} • Stage: {v.currentStage}</div>
              </div>
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">₦{((v.amountRequested || 0) / 1000000).toFixed(2)}M</div>
                  <div className="text-[10px] text-emerald-400">Certified: ₦{((v.amountCertified || 0) / 1000000).toFixed(2)}M</div>
                </div>
                <button
                  onClick={() => onNavigate('valuations')}
                  className="px-3 py-1.5 bg-amber-600/20 text-amber-300 hover:bg-amber-600/30 border border-amber-500/30 rounded-lg text-xs font-semibold transition"
                >
                  Audit Claim
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
export default QSDashboardView;
