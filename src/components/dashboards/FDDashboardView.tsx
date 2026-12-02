import React from 'react';
import { 
  CreditCardIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon, 
  FileCheckIcon, 
  BuildingIcon
} from '../icons/FaIcons';

interface FDDashboardViewProps {
  metrics: any;
  projects: any[];
  contractors: any[];
  valuations: any[];
  alerts: any[];
  onNavigate: (view: string) => void;
}

export const FDDashboardView: React.FC<FDDashboardViewProps> = ({
  metrics,
  projects,
  contractors,
  valuations,
  alerts,
  onNavigate
}) => {
  const kpis = metrics?.financialDirectorKpis || {
    pendingDisbursements: valuations.filter(v => v.currentStage === 'finance_review' || v.currentStage === 'payment_released').length,
    totalDisbursedFY: valuations.reduce((sum, v) => sum + (v.amountCertified || 0), 0),
    totalCertifiedPendingPayment: valuations.filter(v => v.currentStage === 'finance_review' || v.currentStage === 'executive_approve').reduce((sum, v) => sum + (v.amountCertified || v.amountRequested || 0), 0),
    budgetUtilizationRate: "68.4%"
  };

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-teal-400 text-xs font-bold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-pulse"></span>
              <span>Finance Directorate • Capital Execution & Disbursement Command</span>
            </div>
            <h1 className="text-2xl font-black text-white mt-1">Disbursement Pipeline & Fiscal Audit</h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              Execute approved contractor valuation payouts, monitor GIFMIS/e-settlement ledgers, and maintain budget discipline across housing projects.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => onNavigate('payments')}
              className="px-4 py-2.5 bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-teal-900/40 transition flex items-center space-x-2"
            >
              <CreditCardIcon className="w-4 h-4" />
              <span>Disbursement Ledger</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Pending Disbursements</span>
            <FileCheckIcon className="w-4 h-4 text-teal-400" />
          </div>
          <div className="text-2xl font-black text-teal-400 mt-2">{kpis.pendingDisbursements} Claims</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Certified for payment</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Total Disbursed (FY)</span>
            <CheckCircleIcon className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">₦{(kpis.totalDisbursedFY / 1000000).toFixed(1)}M</div>
          <div className="text-xs text-emerald-400 mt-1">Direct contractor transfers</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Committed Capital</span>
            <BuildingIcon className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">₦{(kpis.totalCertifiedPendingPayment / 1000000).toFixed(1)}M</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">In approval pipeline</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Budget Utilization</span>
            <CreditCardIcon className="w-4 h-4 text-teal-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">{kpis.budgetUtilizationRate}</div>
          <div className="text-xs text-teal-400 mt-1">Fiscal year capital cap</div>
        </div>
      </div>

      {/* Payment Pipeline Table */}
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center space-x-2">
            <CreditCardIcon className="w-4 h-4 text-teal-400" />
            <span>Certified Valuations Disbursement Pipeline</span>
          </h3>
          <button onClick={() => onNavigate('valuations')} className="text-xs text-teal-400 hover:underline">
            Manage Queue
          </button>
        </div>

        <div className="space-y-3">
          {valuations.map((v) => (
            <div key={v.id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-slate-100">{v.contractorName}</div>
                <div className="text-xs text-slate-400 mt-0.5">{v.estateName} • Invoice #{v.invoiceNumber}</div>
              </div>
              <div className="flex items-center space-x-4">
                <div className="text-right">
                  <div className="text-xs font-bold text-teal-400">₦{((v.amountCertified || v.amountRequested || 0) / 1000000).toFixed(2)}M</div>
                  <div className="text-[10px] text-slate-500 dark:text-slate-400">Stage: {v.currentStage}</div>
                </div>
                <button
                  onClick={() => onNavigate('valuations')}
                  className="px-3 py-1.5 bg-teal-600/20 text-teal-300 hover:bg-teal-600/30 border border-teal-500/30 rounded-lg text-xs font-semibold transition"
                >
                  Disburse
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
export default FDDashboardView;
