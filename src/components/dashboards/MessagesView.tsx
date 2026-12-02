import React, { useState, useEffect, useRef } from 'react';
import { 
  EnvelopeIcon, 
  UsersIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon, 
  RefreshIcon
} from '../icons/FaIcons';

interface Contact {
  id: string;
  username: string;
  name: string;
  role: string;
  email?: string;
  unreadCount?: number;
}

interface Message {
  id: string;
  senderId: string;
  senderName: string;
  senderRole: string;
  recipientId: string;
  recipientName: string;
  recipientRole: string;
  content: string;
  isRead: boolean;
  createdAt: string;
}

interface MessagesViewProps {
  token?: string;
  currentUser?: any;
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  token,
  currentUser
}) => {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageText, setMessageText] = useState('');
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [notification, setNotification] = useState<{ message: string; isError?: boolean } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const authHeaders = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };

  const showNotification = (message: string, isError = false) => {
    setNotification({ message, isError });
    setTimeout(() => setNotification(null), 4000);
  };

  const fetchContacts = async () => {
    setLoadingContacts(true);
    try {
      const res = await fetch('/api/messages/contacts', { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        setContacts(Array.isArray(data) ? data : []);
        if (data.length > 0 && !selectedContact) {
          setSelectedContact(data[0]);
        }
      }
    } catch {
      showNotification('Failed to load messaging contacts.', true);
    } finally {
      setLoadingContacts(false);
    }
  };

  const fetchMessages = async (contactId: string) => {
    setLoadingMessages(true);
    try {
      const res = await fetch(`/api/messages/${contactId}`, { headers: authHeaders });
      if (res.ok) {
        const data = await res.json();
        setMessages(Array.isArray(data) ? data : []);
        // Mark as read
        fetch(`/api/messages/${contactId}/read`, { method: 'PATCH', headers: authHeaders }).catch(() => {});
      }
    } catch {
      showNotification('Failed to load message thread.', true);
    } finally {
      setLoadingMessages(false);
    }
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  useEffect(() => {
    if (selectedContact) {
      fetchMessages(selectedContact.id);
    }
  }, [selectedContact]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loadingMessages]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim() || !selectedContact || sending) return;

    setSending(true);
    try {
      const res = await fetch('/api/messages', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recipientId: selectedContact.id,
          content: messageText.trim()
        })
      });

      if (res.ok) {
        const newMsg = await res.json();
        setMessages(prev => [...prev, newMsg]);
        setMessageText('');
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to dispatch message.', true);
      }
    } catch {
      showNotification('Network error dispatching message.', true);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="w-full space-y-4 pb-12 animate-fadeIn text-slate-800 dark:text-slate-100">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl shadow-xl text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 rounded uppercase tracking-wider">
                Direct Communication
              </span>
              <span className="text-xs text-slate-400">Scoped Relationship Matrix</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Secure Platform Dispatch</h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Encrypted peer-to-peer and contractor communications channel with transactional email synchronization.
            </p>
          </div>

          <button
            onClick={() => {
              fetchContacts();
              if (selectedContact) fetchMessages(selectedContact.id);
            }}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition self-start sm:self-center"
          >
            <RefreshIcon className="w-3.5 h-3.5" />
            <span>Sync Dispatch</span>
          </button>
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

      {/* Dual Pane Dispatch Messenger */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden flex flex-col md:flex-row h-[600px]">
        {/* Contacts Sidebar */}
        <div className="w-full md:w-80 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 bg-slate-50/50 dark:bg-slate-950/30">
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              Permitted Contacts ({contacts.length})
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {contacts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                {loadingContacts ? 'Loading contacts...' : 'No contacts in your role matrix.'}
              </div>
            ) : (
              contacts.map((c) => {
                const isSelected = selectedContact?.id === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => setSelectedContact(c)}
                    className={`w-full text-left p-3.5 flex items-center space-x-3 transition cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-l-4 border-emerald-600'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-xs text-slate-700 dark:text-slate-200 shrink-0">
                      {(c.name || c.username).charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                          {c.name || c.username}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          {c.role}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 truncate font-mono">
                        {c.email || c.username}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Message Thread */}
        <div className="flex-1 flex flex-col bg-white dark:bg-slate-900">
          {selectedContact ? (
            <>
              {/* Thread Header */}
              <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                    {(selectedContact.name || selectedContact.username).charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 className="font-bold text-xs text-slate-900 dark:text-white">
                      {selectedContact.name || selectedContact.username}
                    </h3>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                      Role: {selectedContact.role}
                    </span>
                  </div>
                </div>
              </div>

              {/* Message History Bubble Stream */}
              <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-slate-50/50 dark:bg-slate-950/20">
                {loadingMessages ? (
                  <div className="p-6 text-center text-xs text-slate-400">Loading conversation history...</div>
                ) : messages.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400 space-y-1">
                    <EnvelopeIcon className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
                    <p>No messages exchanged yet with {selectedContact.name || selectedContact.username}.</p>
                    <p className="text-[11px]">Send a note below to start the conversation.</p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.senderId === currentUser?.id || m.senderRole === currentUser?.role;
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[75%] p-3 rounded-2xl text-xs leading-relaxed ${
                            isMine
                              ? 'bg-emerald-700 text-white rounded-br-none shadow-xs'
                              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 rounded-bl-none shadow-xs'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{m.content}</p>
                        </div>
                        <span className="text-[10px] text-slate-400 mt-1 px-1">
                          {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Compose Form */}
              <form onSubmit={handleSend} className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center space-x-2 shrink-0 bg-white dark:bg-slate-900">
                <input
                  type="text"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder={`Send secure note to ${selectedContact.name || selectedContact.username}...`}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  disabled={sending || !messageText.trim()}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 text-white text-xs font-semibold shadow-sm transition"
                >
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-center text-xs text-slate-400">
              Select a contact from the roster on the left to begin messaging.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MessagesView;
