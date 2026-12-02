import React, { useState, useEffect } from 'react';
import { 
  UsersIcon, 
  ShieldCheckIcon, 
  KeyIcon, 
  FileTextIcon, 
  CreditCardIcon, 
  ListCheckIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon,
  ChartBarIcon,
  CogIcon,
  CheckIcon,
  ArrowRightIcon,
  RefreshIcon
} from '../icons/FaIcons';

interface SuperadminDashboardViewProps {
  metrics?: any;
  onNavigate: (view: string) => void;
  token?: string;
  currentUser?: any;
}

export const SuperadminDashboardView: React.FC<SuperadminDashboardViewProps> = ({
  metrics,
  onNavigate,
  token,
  currentUser
}) => {
  // Operational tab within the dashboard
  const [activeTab, setActiveTab] = useState<'overview' | 'submissions' | 'services' | 'payments' | 'audit'>('overview');

  // Governance Datasets
  const [usersCount, setUsersCount] = useState<number>(9);
  const [gatewaysCount, setGatewaysCount] = useState<string>('2 / 4 Enabled');
  const [vaultKeysCount, setVaultKeysCount] = useState<number>(5);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const authHeaders = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };

  const showNotification = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      // 1. Submissions
      const subRes = await fetch('/api/submissions', { headers: authHeaders });
      if (subRes.ok) setSubmissions(await subRes.json());

      // 2. Services
      const servRes = await fetch('/api/services', { headers: authHeaders });
      if (servRes.ok) setServices(await servRes.json());

      // 3. Payments
      const payRes = await fetch('/api/payments/history', { headers: authHeaders });
      if (payRes.ok) setPayments(await payRes.json());

      // 4. Users Count
      const uRes = await fetch('/api/admin/users', { headers: authHeaders });
      if (uRes.ok) {
        const u = await uRes.json();
        setUsersCount(u.length);
      }

      // 5. Gateways Count
      const gRes = await fetch('/api/admin/gateways', { headers: authHeaders });
      if (gRes.ok) {
        const g = await gRes.json();
        const active = g.filter((gw: any) => gw.isEnabled).length;
        setGatewaysCount(`${active} / ${g.length} Enabled`);
      }

      // 6. Credentials Count
      const cRes = await fetch('/api/credentials', { headers: authHeaders });
      if (cRes.ok) {
        const c = await cRes.json();
        setVaultKeysCount(c.length);
      }
    } catch (err: any) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  // Review Submission
  const handleReviewSubmission = async (subId: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      const res = await fetch(`/api/submissions/${subId}/review`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ status, reviewNotes: `Decision by Superadmin on ${new Date().toLocaleDateString()}` })
      });
      if (res.ok) {
        showNotification(`Submission ${status === 'APPROVED' ? 'Approved' : 'Rejected'} successfully.`);
        setSubmissions(prev => prev.map(s => s.id === subId ? { ...s, status } : s));
      }
    } catch {
      showNotification('Failed to submit review.');
    }
  };

  return (
    <div className="space-y-6 pb-12 animate-fadeIn text-slate-800 dark:text-slate-100">
      
      {/* Executive Command Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-slate-900 border border-slate-800 p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded uppercase tracking-wider">
                Superadmin Control Plane
              </span>
              <span className="text-xs text-slate-400">Enterprise Data Active</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">System Governance & Operations Command</h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Centralized executive oversight for public housing schemes, contractor submissions, payment rails, and institutional compliance.
            </p>
          </div>

          {/* Quick Button to Dedicated Settings Page */}
          <div className="flex items-center space-x-3 self-start sm:self-center">
            <button
              onClick={() => onNavigate('superadmin-settings')}
              className="inline-flex items-center space-x-2 px-4 py-2.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition shadow-lg shadow-emerald-950/40"
            >
              <KeyIcon className="w-4 h-4" />
              <span>Superadmin Settings</span>
            </button>
            <button
              onClick={loadData}
              disabled={loading}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white transition disabled:opacity-50"
              title="Refresh Telemetry"
            >
              <RefreshIcon className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {successMessage && (
          <div className="mt-4 p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-emerald-200 text-xs flex items-center space-x-2">
            <CheckCircleIcon className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        {/* Operational Scope Navigation (No Settings Clutter) */}
        <div className="flex items-center space-x-2 mt-6 overflow-x-auto pb-1 scrollbar-none">
          <button
            onClick={() => setActiveTab('overview')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'overview'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <span>Executive Overview</span>
          </button>

          <button
            onClick={() => setActiveTab('submissions')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'submissions'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <FileTextIcon className="w-3.5 h-3.5" />
            <span>Submissions Queue ({submissions.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('services')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'services'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <ListCheckIcon className="w-3.5 h-3.5" />
            <span>Services Catalog ({services.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('payments')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'payments'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <CreditCardIcon className="w-3.5 h-3.5" />
            <span>Transactions & Webhooks ({payments.length})</span>
          </button>
        </div>
      </div>

      {/* TOP KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Users Card */}
        <div 
          onClick={() => onNavigate('superadmin-settings')}
          className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-emerald-500/50 cursor-pointer transition flex items-center justify-between"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Registered Users</span>
            <div className="text-2xl font-black text-slate-900 dark:text-white">{usersCount} Users</div>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">7 Role Archetypes</span>
          </div>
          <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-500">
            <UsersIcon className="w-6 h-6" />
          </div>
        </div>

        {/* Gateways Card */}
        <div 
          onClick={() => onNavigate('superadmin-settings')}
          className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-emerald-500/50 cursor-pointer transition flex items-center justify-between"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Payment Gateways</span>
            <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400">{gatewaysCount}</div>
            <span className="text-xs text-slate-500">Paystack, Flw, Remita, CBN</span>
          </div>
          <div className="p-3 rounded-xl bg-blue-500/10 text-blue-500">
            <CreditCardIcon className="w-6 h-6" />
          </div>
        </div>

        {/* Encrypted Vault Card */}
        <div 
          onClick={() => onNavigate('superadmin-settings')}
          className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-emerald-500/50 cursor-pointer transition flex items-center justify-between"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Encrypted Vault</span>
            <div className="text-2xl font-black text-slate-900 dark:text-white">{vaultKeysCount} Vault Keys</div>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-semibold">AES-256-GCM Secured</span>
          </div>
          <div className="p-3 rounded-xl bg-purple-500/10 text-purple-500">
            <KeyIcon className="w-6 h-6" />
          </div>
        </div>

        {/* Submissions Queue Card */}
        <div 
          onClick={() => setActiveTab('submissions')}
          className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-emerald-500/50 cursor-pointer transition flex items-center justify-between"
        >
          <div className="space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Submissions Queue</span>
            <div className="text-2xl font-black text-rose-500">{submissions.filter(s => s.status === 'PENDING').length} Pending</div>
            <span className="text-xs text-slate-500">{submissions.length} Total Submissions</span>
          </div>
          <div className="p-3 rounded-xl bg-rose-500/10 text-rose-500">
            <FileTextIcon className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* OVERVIEW CONTENT */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Recent Submissions Quick Review */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center space-x-2">
                <FileTextIcon className="w-4 h-4 text-emerald-500" />
                <h3 className="font-bold text-sm">Recent Site Submissions Requiring Attention</h3>
              </div>
              <button 
                onClick={() => setActiveTab('submissions')} 
                className="text-xs text-emerald-600 hover:underline font-semibold"
              >
                View All ({submissions.length})
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {submissions.slice(0, 4).map((sub) => (
                <div key={sub.id} className="py-3 flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="font-bold text-xs text-slate-900 dark:text-white">{sub.title}</div>
                    <div className="text-[11px] text-slate-400 flex items-center space-x-2">
                      <span className="font-mono">{sub.category}</span>
                      <span>•</span>
                      <span>By {sub.submittedByName || 'Contractor'}</span>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      sub.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-500' :
                      sub.status === 'REJECTED' ? 'bg-rose-500/10 text-rose-500' :
                      'bg-amber-500/10 text-amber-500'
                    }`}>
                      {sub.status}
                    </span>
                    {sub.status === 'PENDING' && (
                      <div className="flex items-center space-x-1">
                        <button
                          onClick={() => handleReviewSubmission(sub.id, 'APPROVED')}
                          className="px-2 py-1 rounded bg-emerald-500 text-white text-[10px] font-bold"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleReviewSubmission(sub.id, 'REJECTED')}
                          className="px-2 py-1 rounded bg-rose-500 text-white text-[10px] font-bold"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {submissions.length === 0 && (
                <div className="py-8 text-center text-xs text-slate-400">No submissions pending review.</div>
              )}
            </div>
          </div>

          {/* Settings & System Shortcuts */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
            <h3 className="font-bold text-sm border-b border-slate-200 dark:border-slate-800 pb-3">
              System Administration
            </h3>
            
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage platform branding, configure light and dark mode logos, update encrypted API keys, and govern user identities in the dedicated Settings page.
            </p>

            <div className="space-y-2.5 pt-2">
              <button
                onClick={() => onNavigate('superadmin-settings')}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left transition flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Dual Branding & Logos</div>
                  <div className="text-[10px] text-slate-400">Configure Light & Dark mode logos</div>
                </div>
                <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <button
                onClick={() => onNavigate('superadmin-settings')}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left transition flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Encrypted API Vault</div>
                  <div className="text-[10px] text-slate-400">AES-256-GCM secure credentials</div>
                </div>
                <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
              </button>

              <button
                onClick={() => onNavigate('superadmin-settings')}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left transition flex items-center justify-between"
              >
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">User Accounts & KYC</div>
                  <div className="text-[10px] text-slate-400">Manage 7 role accounts & bulk import</div>
                </div>
                <ArrowRightIcon className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBMISSIONS TAB */}
      {activeTab === 'submissions' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-sm">Contractor Submissions Queue</h3>
              <p className="text-xs text-slate-400">Review geotechnical surveys, milestone completion proofs, and engineering logs.</p>
            </div>
            <span className="text-xs font-bold text-emerald-500">{submissions.length} Total</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Title & Description</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Submitted By</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {submissions.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{s.title}</div>
                      <div className="text-[11px] text-slate-400 truncate max-w-xs">{s.description}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px]">{s.category}</td>
                    <td className="py-3.5 px-4 text-slate-500">{s.submittedByName || 'Contractor'}</td>
                    <td className="py-3.5 px-4 text-slate-400 text-[11px]">{new Date(s.createdAt || Date.now()).toLocaleDateString()}</td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        s.status === 'APPROVED' ? 'bg-emerald-500/10 text-emerald-500' :
                        s.status === 'REJECTED' ? 'bg-rose-500/10 text-rose-500' :
                        'bg-amber-500/10 text-amber-500'
                      }`}>
                        {s.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1">
                      {s.status === 'PENDING' && (
                        <>
                          <button
                            onClick={() => handleReviewSubmission(s.id, 'APPROVED')}
                            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold transition"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleReviewSubmission(s.id, 'REJECTED')}
                            className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold transition"
                          >
                            Reject
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SERVICES TAB */}
      {activeTab === 'services' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-sm">Services Catalog</h3>
              <p className="text-xs text-slate-400">Institutional FHA services, SLA definitions, and administrative fees.</p>
            </div>
            <span className="text-xs font-bold text-emerald-500">{services.length} Active Services</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {services.map((svc) => (
              <div key={svc.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-start justify-between">
                  <div className="font-bold text-xs text-slate-900 dark:text-white">{svc.name}</div>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700">{svc.code}</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{svc.description}</p>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700/60 flex items-center justify-between text-xs">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold">₦{Number(svc.fee).toLocaleString()}</span>
                  <span className="text-slate-400 text-[10px]">SLA: {svc.slaHours} hrs</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PAYMENTS TAB */}
      {activeTab === 'payments' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h3 className="font-bold text-sm">Disbursement & Settlement Transactions</h3>
              <p className="text-xs text-slate-400">Recorded payments and webhook notifications across active gateways.</p>
            </div>
            <span className="text-xs font-bold text-emerald-500">{payments.length} Transactions</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Customer / Contractor</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Gateway</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4 font-mono text-[11px] text-emerald-500">{p.reference}</td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-white">{p.customerName || 'N/A'}</td>
                    <td className="py-3 px-4 font-bold">₦{Number(p.amount).toLocaleString()}</td>
                    <td className="py-3 px-4 font-mono text-[11px]">{p.provider}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        p.status === 'SUCCESS' || p.status === 'COMPLETED' ? 'bg-emerald-500/10 text-emerald-500' :
                        p.status === 'FAILED' ? 'bg-rose-500/10 text-rose-500' :
                        'bg-amber-500/10 text-amber-500'
                      }`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-400 text-[11px]">{new Date(p.createdAt || Date.now()).toLocaleDateString()}</td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400 text-xs">No transactions recorded yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
};

export default SuperadminDashboardView;
