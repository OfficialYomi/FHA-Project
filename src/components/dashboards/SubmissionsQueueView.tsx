import React, { useState, useEffect } from 'react';
import { 
  FileTextIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon, 
  ClockIcon, 
  BuildingIcon, 
  UsersIcon, 
  UploadIcon,
  RefreshIcon
} from '../icons/FaIcons';

interface Submission {
  id: string;
  title: string;
  category: string;
  description: string;
  authorName: string;
  authorRole: string;
  authorId?: string;
  projectName?: string;
  projectId?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  attachments?: string[];
  submittedAt?: string;
  createdAt?: string;
  reviewNotes?: string;
}

interface SubmissionsQueueViewProps {
  token?: string;
  currentUser?: any;
  onNavigate?: (view: string) => void;
}

export const SubmissionsQueueView: React.FC<SubmissionsQueueViewProps> = ({
  token,
  currentUser,
  onNavigate
}) => {
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [notification, setNotification] = useState<{ message: string; isError?: boolean } | null>(null);

  const authHeaders = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };

  const showNotification = (message: string, isError = false) => {
    setNotification({ message, isError });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchSubmissions = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/submissions', { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        setSubmissions(Array.isArray(data) ? data : []);
      }
    } catch {
      showNotification('Failed to load submissions queue.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const handleReview = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      const res = await fetch(`/api/submissions/${id}/review`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status, notes: reviewNotes })
      });
      if (res.ok) {
        showNotification(`Submission ${status === 'APPROVED' ? 'approved' : 'rejected'} successfully.`);
        setSelectedSubmission(null);
        setReviewNotes('');
        fetchSubmissions();
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to update submission status.', true);
      }
    } catch {
      showNotification('Network error updating submission.', true);
    }
  };

  const filtered = submissions.filter(s => {
    if (filter === 'ALL') return true;
    return s.status === filter;
  });

  const pendingCount = submissions.filter(s => s.status === 'PENDING').length;
  const approvedCount = submissions.filter(s => s.status === 'APPROVED').length;
  const rejectedCount = submissions.filter(s => s.status === 'REJECTED').length;

  return (
    <div className="w-full space-y-6 pb-12 animate-fadeIn text-slate-800 dark:text-slate-100">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 p-6 sm:p-8 rounded-2xl shadow-xl text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 text-[10px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30 rounded uppercase tracking-wider">
                Operations Pipeline
              </span>
              <span className="text-xs text-slate-400">Enterprise Verified</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Dedicated Submissions Queue</h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Visual pipeline and review gateway for contractor site milestone submissions, engineering logs, and inspection documentation.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={fetchSubmissions}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
            >
              <RefreshIcon className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Pipeline KPI Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
          <div 
            onClick={() => setFilter('ALL')}
            className={`p-3 rounded-xl border cursor-pointer transition ${
              filter === 'ALL'
                ? 'bg-white/20 border-white/40 shadow-sm'
                : 'bg-white/5 border-white/10 hover:bg-white/10'
            }`}
          >
            <div className="text-[10px] text-slate-400 uppercase font-semibold">Total Submissions</div>
            <div className="text-lg font-bold text-white">{submissions.length}</div>
          </div>
          <div 
            onClick={() => setFilter('PENDING')}
            className={`p-3 rounded-xl border cursor-pointer transition ${
              filter === 'PENDING'
                ? 'bg-amber-500/20 border-amber-500/50 shadow-sm'
                : 'bg-white/5 border-white/10 hover:bg-white/10'
            }`}
          >
            <div className="text-[10px] text-amber-300 uppercase font-semibold">Pending Review</div>
            <div className="text-lg font-bold text-amber-400">{pendingCount}</div>
          </div>
          <div 
            onClick={() => setFilter('APPROVED')}
            className={`p-3 rounded-xl border cursor-pointer transition ${
              filter === 'APPROVED'
                ? 'bg-emerald-500/20 border-emerald-500/50 shadow-sm'
                : 'bg-white/5 border-white/10 hover:bg-white/10'
            }`}
          >
            <div className="text-[10px] text-emerald-300 uppercase font-semibold">Certified & Approved</div>
            <div className="text-lg font-bold text-emerald-400">{approvedCount}</div>
          </div>
          <div 
            onClick={() => setFilter('REJECTED')}
            className={`p-3 rounded-xl border cursor-pointer transition ${
              filter === 'REJECTED'
                ? 'bg-rose-500/20 border-rose-500/50 shadow-sm'
                : 'bg-white/5 border-white/10 hover:bg-white/10'
            }`}
          >
            <div className="text-[10px] text-rose-300 uppercase font-semibold">Flagged / Rejected</div>
            <div className="text-lg font-bold text-rose-400">{rejectedCount}</div>
          </div>
        </div>
      </div>

      {/* Notifications */}
      {notification && (
        <div className={`p-4 rounded-xl text-xs flex items-center space-x-2 ${
          notification.isError 
            ? 'bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400' 
            : 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
        }`}>
          {notification.isError ? <ExclamationTriangleIcon className="w-4 h-4" /> : <CheckCircleIcon className="w-4 h-4" />}
          <span>{notification.message}</span>
        </div>
      )}

      {/* Pipeline Cards Grid */}
      {filtered.length === 0 ? (
        <div className="p-12 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
          <FileTextIcon className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-300">No submissions found</h3>
          <p className="text-xs text-slate-500 mt-1">There are currently no items matching the selected pipeline filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <div 
              key={s.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    s.status === 'APPROVED'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                      : s.status === 'REJECTED'
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                      : 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/20'
                  }`}>
                    {s.status}
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {s.createdAt ? new Date(s.createdAt).toLocaleDateString() : 'Active'}
                  </span>
                </div>

                <div>
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white line-clamp-1">{s.title}</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{s.description}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Submitter:</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-200">{s.authorName || 'Contractor'}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-slate-400">Category:</span>
                    <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">{s.category || 'Milestone Report'}</span>
                  </div>
                  {s.projectName && (
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">Project:</span>
                      <span className="text-slate-800 dark:text-slate-200 truncate max-w-[150px]">{s.projectName}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-4 mt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-end space-x-2">
                <button
                  onClick={() => {
                    setSelectedSubmission(s);
                    setReviewNotes(s.reviewNotes || '');
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold transition"
                >
                  Review Details
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Review Drawer / Modal */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 sm:p-8 max-w-xl w-full shadow-2xl space-y-5 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Inspection Dossier</span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{selectedSubmission.title}</h3>
              </div>
              <button onClick={() => setSelectedSubmission(null)} className="text-slate-400 hover:text-white text-xs">
                ✕ Close
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Author:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{selectedSubmission.authorName} ({selectedSubmission.authorRole})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Category:</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">{selectedSubmission.category}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Current Status:</span>
                  <span className="font-bold uppercase">{selectedSubmission.status}</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                  Submission Notes & Description
                </label>
                <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 rounded-xl text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                  {selectedSubmission.description}
                </div>
              </div>

              {currentUser && currentUser.role !== 'CONTRACTOR' && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                    Executive Review / Audit Notes
                  </label>
                  <textarea
                    value={reviewNotes}
                    onChange={(e) => setReviewNotes(e.target.value)}
                    placeholder="Enter compliance feedback or approval remarks..."
                    rows={3}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setSelectedSubmission(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700 transition"
              >
                Close
              </button>

              {currentUser && currentUser.role !== 'CONTRACTOR' && (
                <>
                  <button
                    onClick={() => handleReview(selectedSubmission.id, 'REJECTED')}
                    className="px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 border border-rose-500/30 text-xs font-semibold transition"
                  >
                    Flag / Reject
                  </button>
                  <button
                    onClick={() => handleReview(selectedSubmission.id, 'APPROVED')}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition"
                  >
                    Certify & Approve
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubmissionsQueueView;
