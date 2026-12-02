import React, { useState, useEffect } from 'react';
import { 
  TicketIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon, 
  PlusIcon,
  RefreshIcon
} from '../icons/FaIcons';

interface Ticket {
  id: string;
  ticketNumber: string;
  contractorId: string;
  contractorName: string;
  subject: string;
  category: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  description: string;
  routedToRole: string;
  resolutionNotes?: string;
  resolvedBy?: string;
  createdAt: string;
  updatedAt: string;
}

interface TicketsViewProps {
  token?: string;
  currentUser?: any;
}

export const TicketsView: React.FC<TicketsViewProps> = ({
  token,
  currentUser
}) => {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'ALL' | 'OPEN' | 'IN_PROGRESS' | 'RESOLVED'>('ALL');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [resolutionStatus, setResolutionStatus] = useState<'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'>('RESOLVED');
  const [notification, setNotification] = useState<{ message: string; isError?: boolean } | null>(null);

  const [newTicket, setNewTicket] = useState({
    subject: '',
    category: 'TECHNICAL',
    priority: 'MEDIUM' as 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL',
    description: '',
    routedToRole: 'PM'
  });

  const authHeaders = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };

  const showNotification = (message: string, isError = false) => {
    setNotification({ message, isError });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchTickets = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/tickets', { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        setTickets(Array.isArray(data) ? data : []);
      }
    } catch {
      showNotification('Failed to load support tickets.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTicket.subject.trim() || !newTicket.description.trim()) {
      showNotification('Subject and description are required.', true);
      return;
    }

    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(newTicket)
      });

      if (res.ok) {
        showNotification('Support ticket opened successfully.');
        setShowCreateModal(false);
        setNewTicket({ subject: '', category: 'TECHNICAL', priority: 'MEDIUM', description: '', routedToRole: 'PM' });
        fetchTickets();
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to create ticket.', true);
      }
    } catch {
      showNotification('Network error creating ticket.', true);
    }
  };

  const handleResolveTicket = async () => {
    if (!selectedTicket) return;
    try {
      const res = await fetch(`/api/tickets/${selectedTicket.id}/resolve`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({
          status: resolutionStatus,
          notes: resolutionNotes
        })
      });

      if (res.ok) {
        showNotification(`Ticket ${selectedTicket.ticketNumber} updated to ${resolutionStatus}.`);
        setSelectedTicket(null);
        setResolutionNotes('');
        fetchTickets();
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to update ticket.', true);
      }
    } catch {
      showNotification('Network error resolving ticket.', true);
    }
  };

  const isContractor = currentUser?.role === 'CONTRACTOR';

  const filteredTickets = tickets.filter(t => {
    if (filter === 'ALL') return true;
    return t.status === filter;
  });

  return (
    <div className="w-full space-y-6 pb-12 animate-fadeIn text-slate-800 dark:text-slate-100">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 p-6 sm:p-8 rounded-2xl shadow-xl text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded uppercase tracking-wider">
                Support & Escalation Desk
              </span>
              <span className="text-xs text-slate-400">SLA Enforced</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {isContractor ? 'Contractor Helpdesk & Tickets' : 'Contractor Support Desk'}
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Track site bottlenecks, variation inquiries, technical platform requests, and executive escalations with full audit resolution tracking.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            {isContractor && (
              <button
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow-sm transition"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Open New Ticket</span>
              </button>
            )}
            <button
              onClick={fetchTickets}
              disabled={loading}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
            >
              <RefreshIcon className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center space-x-2 mt-6 overflow-x-auto pb-1">
          {(['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                filter === s
                  ? 'bg-amber-500 text-slate-950 font-bold shadow-sm'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300'
              }`}
            >
              {s.replace('_', ' ')}
            </button>
          ))}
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

      {/* Tickets Table / List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[10px] bg-slate-50 dark:bg-slate-950/40">
                <th className="py-3 px-4">Ticket</th>
                <th className="py-3 px-4">Subject & Description</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4">Routed To</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
              {filteredTickets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    <TicketIcon className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                    No tickets found in this queue.
                  </td>
                </tr>
              ) : (
                filteredTickets.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                      {t.ticketNumber}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <div className="font-bold text-slate-900 dark:text-white truncate">{t.subject}</div>
                      <div className="text-[11px] text-slate-400 truncate">{t.description}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {t.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        t.priority === 'CRITICAL'
                          ? 'bg-rose-500/15 text-rose-500'
                          : t.priority === 'HIGH'
                          ? 'bg-amber-500/15 text-amber-500'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}>
                        {t.priority}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-600 dark:text-slate-300">
                      {t.routedToRole}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        t.status === 'RESOLVED'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : t.status === 'IN_PROGRESS'
                          ? 'bg-blue-500/15 text-blue-500'
                          : 'bg-amber-500/15 text-amber-500'
                      }`}>
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => {
                          setSelectedTicket(t);
                          setResolutionNotes(t.resolutionNotes || '');
                          setResolutionStatus(t.status === 'OPEN' ? 'IN_PROGRESS' : (t.status as any));
                        }}
                        className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold transition"
                      >
                        {isContractor ? 'View Details' : 'Manage / Resolve'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Ticket Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Open Support Ticket</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 hover:text-white text-xs">✕ Close</button>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Subject</label>
                <input
                  type="text"
                  required
                  value={newTicket.subject}
                  onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                  placeholder="Summary of issue or request..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Category</label>
                  <select
                    value={newTicket.category}
                    onChange={(e) => setNewTicket({ ...newTicket, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                  >
                    <option value="TECHNICAL">Technical Support</option>
                    <option value="BILLING">Billing / Valuations</option>
                    <option value="SITE_ACCESS">Site Access / Security</option>
                    <option value="VARIATION">Variation Inquiries</option>
                    <option value="GENERAL">General Escalation</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Priority</label>
                  <select
                    value={newTicket.priority}
                    onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical SLA</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Route Request To</label>
                <select
                  value={newTicket.routedToRole}
                  onChange={(e) => setNewTicket({ ...newTicket, routedToRole: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                >
                  <option value="PM">Project Manager (PM)</option>
                  <option value="QS">Quantity Surveyor (QS)</option>
                  <option value="SUPERADMIN">Platform Superadmin</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Detailed Description</label>
                <textarea
                  required
                  rows={4}
                  value={newTicket.description}
                  onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                  placeholder="Detail the issue, milestone, or question..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shadow-sm"
                >
                  Submit Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Ticket Details & Resolution Modal */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <span className="text-[10px] font-mono text-emerald-500 font-bold">{selectedTicket.ticketNumber}</span>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{selectedTicket.subject}</h3>
              </div>
              <button onClick={() => setSelectedTicket(null)} className="text-slate-400 hover:text-white text-xs">✕ Close</button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 space-y-1.5 text-slate-600 dark:text-slate-300">
                <div className="flex justify-between">
                  <span className="text-slate-400">Category:</span>
                  <span className="font-semibold">{selectedTicket.category}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Priority:</span>
                  <span className="font-bold">{selectedTicket.priority}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Routed Role:</span>
                  <span className="font-semibold">{selectedTicket.routedToRole}</span>
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Contractor Query</span>
                <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl whitespace-pre-wrap leading-relaxed">
                  {selectedTicket.description}
                </div>
              </div>

              {selectedTicket.resolutionNotes && (
                <div>
                  <span className="block text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase mb-1">Resolution Summary</span>
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl whitespace-pre-wrap leading-relaxed text-emerald-800 dark:text-emerald-200">
                    {selectedTicket.resolutionNotes}
                    {selectedTicket.resolvedBy && (
                      <div className="mt-1 text-[10px] text-emerald-500">Resolved by: {selectedTicket.resolvedBy}</div>
                    )}
                  </div>
                </div>
              )}

              {!isContractor && (
                <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase">
                    Update Status & Resolution Notes
                  </label>
                  <select
                    value={resolutionStatus}
                    onChange={(e) => setResolutionStatus(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                  >
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="RESOLVED">Resolved</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                  <textarea
                    rows={3}
                    value={resolutionNotes}
                    onChange={(e) => setResolutionNotes(e.target.value)}
                    placeholder="Enter resolution notes and steps taken..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setSelectedTicket(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold"
              >
                Close
              </button>
              {!isContractor && (
                <button
                  onClick={handleResolveTicket}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm"
                >
                  Save Resolution
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TicketsView;
