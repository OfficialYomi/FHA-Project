import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bot, 
  Send, 
  User as UserIcon, 
  X, 
  Minus, 
  RotateCcw, 
  Copy, 
  Check, 
  ShieldCheck, 
  Sparkles
} from 'lucide-react';
import { Project, User } from '../types';
import FormattedChatResponse from './FormattedChatResponse';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  source?: string;
}

interface YomiChatWidgetProps {
  currentUser: User | null;
  projects: Project[];
}

export default function YomiChatWidget({ currentUser, projects }: YomiChatWidgetProps) {
  // CRITICAL REQUIREMENT: Strictly NOT available to contractors
  if (!currentUser || currentUser.role === 'CONTRACTOR') {
    return null;
  }

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('ALL');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [botName, setBotName] = useState<string>('YOMI');
  const [botIconUrl, setBotIconUrl] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Fetch dynamic branding to honor custom AI name and custom AI icon
  useEffect(() => {
    fetch('/api/branding')
      .then(res => res.json())
      .then(data => {
        if (data && data.aiBotName) setBotName(data.aiBotName);
        if (data && data.aiBotIconUrl) setBotIconUrl(data.aiBotIconUrl);
      })
      .catch(() => {});
  }, []);

  // Initialize initial greeting
  useEffect(() => {
    if (messages.length === 0) {
      const initialGreeting: Message = {
        id: 'init-msg',
        role: 'assistant',
        content: `I am ${botName}, the Executive AI Advisor for the Federal Housing Authority (FHA). How may I assist your portfolio governance today?`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages([initialGreeting]);
    }
  }, [currentUser, botName]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen, messages, isLoading]);

  const getSuggestions = () => {
    if (currentUser.role === 'MD') {
      return [
        { label: 'Delayed Projects', query: 'Which projects are delayed or need immediate executive attention?' },
        { label: 'Disbursement Audit', query: 'What is the total expenditure vs budget across all estates?' },
        { label: 'Roofing Readiness', query: 'Which projects have reached or are ready for roofing stage?' },
        { label: 'Contractor Scorecards', query: 'Show performance comparison of active contractors' }
      ];
    } else if (currentUser.role === 'QS') {
      return [
        { label: 'Pending Valuations', query: 'Which valuation claims are currently awaiting QS certification?' },
        { label: 'Certified vs Requested', query: 'Compare total amounts requested against certified sums' },
        { label: 'Gwarinpa Claims', query: 'Show certified valuation history for Gwarinpa Vista Heights' }
      ];
    } else if (currentUser.role === 'RE') {
      return [
        { label: 'Kada Hill Stages', query: 'What is the current stage progress for Kada Hill Estate Phase 1?' },
        { label: 'Site Photo Inspections', query: 'What are the latest photo inspections and GPS tags logged on sites?' },
        { label: 'Next Critical Milestones', query: 'Which stages are pending before blockwork begins in Kaduna?' }
      ];
    } else if (currentUser.role === 'PM') {
      return [
        { label: 'Schedule Variance', query: 'Which estates are behind schedule and by how many days?' },
        { label: 'Milestones Summary', query: 'Give me a tactical breakdown of completed WBS stages across all sites' },
        { label: 'Underperforming Contractors', query: 'Which contractors have overdue milestone deliverables?' }
      ];
    } else {
      return [
        { label: 'Total Payments Released', query: 'How much has been remitted through CBN RTGS to date?' },
        { label: 'Budget Utilization', query: 'What is the capital spending rate across active housing estates?' }
      ];
    }
  };

  const handleSend = async (queryText?: string) => {
    const textToSend = queryText || input;
    if (!textToSend.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: textToSend.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const token = localStorage.getItem('nhdp_token') || '';
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-user-role': currentUser.role,
        'x-username': currentUser.username || 'Executive'
      };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const historyPayload = messages.slice(-4).map(m => ({
        role: m.role,
        content: m.content
      }));

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: textToSend.trim(),
          history: historyPayload,
          scopeProjectId: selectedProjectId !== 'ALL' ? selectedProjectId : undefined
        })
      });

      if (!res.ok) {
        throw new Error(`Server responded with HTTP ${res.status}`);
      }

      const data = await res.json();
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.reply || 'No information available for this inquiry.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        source: data.source || 'gemini'
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (err: any) {
      setMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: 'I was unable to complete the query at this moment. Please verify your connection or try again.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: Date.now().toString(),
        role: 'assistant',
        content: `Conversation refreshed. I am ${botName}, ready for your portfolio queries.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  const availableProjects = projects || [];

  return (
    <>
      {/* DRAGGABLE EXECUTIVE ORB LAUNCHER */}
      <AnimatePresence>
        {!isOpen && (
          <motion.div
            drag
            dragConstraints={{ left: -window.innerWidth + 100, right: 0, top: -window.innerHeight + 100, bottom: 0 }}
            dragMomentum={false}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="fixed bottom-6 right-6 z-50 select-none cursor-grab active:cursor-grabbing print:hidden"
          >
            <div className="group relative flex items-center">
              {/* Executive Pulsing Orb Button */}
              <button
                id="yomi-floating-trigger"
                onClick={() => setIsOpen(true)}
                className="relative w-14 h-14 rounded-full bg-emerald-700 p-0.5 shadow-xl border border-emerald-600 flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95 cursor-pointer"
                title={`Open ${botName} - Executive AI Advisor`}
                aria-label={`Open ${botName} AI Assistant`}
              >
                {/* Outer radar pulse */}
                <span className="absolute -inset-1 rounded-full bg-emerald-500/30 animate-ping opacity-60 pointer-events-none" />
                
                {/* Inner orb surface */}
                <div className="w-full h-full rounded-full bg-slate-950/40 backdrop-blur-md flex items-center justify-center overflow-hidden">
                  {botIconUrl ? (
                    <img src={botIconUrl} alt={botName} className="w-7 h-7 rounded-full object-cover" />
                  ) : (
                    <Bot className="w-6 h-6 text-white drop-shadow-md" />
                  )}
                </div>

                {/* Subtle online beacon */}
                <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-emerald-400 border-2 border-slate-900 rounded-full" />
              </button>

              {/* Hover Badge Pill */}
              <div className="absolute right-16 hidden group-hover:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/90 text-white text-xs font-semibold backdrop-blur-md border border-slate-700 shadow-xl whitespace-nowrap">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>{botName} • AI Advisor</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* EXPANDED CHAT WINDOW */}
      <div className="fixed bottom-6 right-6 z-50 print:hidden select-none">
        <AnimatePresence>
          {isOpen && (
            <motion.div
              id="yomi-chat-window"
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              className="w-[430px] max-w-[calc(100vw-1.5rem)] sm:max-w-[calc(100vw-2rem)] h-[620px] max-h-[calc(100vh-4rem)] sm:max-h-[calc(100vh-5rem)] bg-white dark:bg-[#0c0f12] border border-slate-300 dark:border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-800 dark:text-slate-100 backdrop-blur-xl"
            >
              {/* Header Bar */}
              <div className="p-3.5 bg-emerald-800 text-white flex items-center justify-between border-b border-emerald-700 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="relative shrink-0">
                    <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center text-white shadow-inner overflow-hidden">
                      {botIconUrl ? (
                        <img src={botIconUrl} alt={botName} className="w-full h-full object-cover" />
                      ) : (
                        <Bot className="w-5 h-5" />
                      )}
                    </div>
                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-400 border border-emerald-900" />
                    </span>
                  </div>

                  <div className="min-w-0">
                    <h3 className="font-serif font-bold text-sm text-white tracking-tight">{botName}</h3>
                    <p className="text-[10px] text-emerald-100 tracking-tight truncate max-w-[150px] sm:max-w-[220px]">
                      {currentUser?.name || 'Executive AI Advisor'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={handleResetChat}
                    title="Clear Conversation"
                    className="p-1.5 text-emerald-200 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setIsOpen(false)}
                    title="Minimize"
                    className="p-1.5 text-emerald-200 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setIsOpen(false)}
                    title="Close"
                    className="p-1.5 text-emerald-200 hover:text-white hover:bg-white/10 rounded-lg transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Project Scope Subheader */}
              <div className="px-3.5 py-2 bg-slate-50 dark:bg-black/40 border-b border-slate-300 dark:border-white/10 flex items-center justify-between gap-2 shrink-0 text-xs">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Bot className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate">
                    FHA Project Delivery Platform
                  </span>
                </div>

                {availableProjects.length > 0 && (
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[10px] text-slate-600 dark:text-slate-300 font-semibold uppercase">Focus:</span>
                    <select
                      value={selectedProjectId}
                      onChange={(e) => setSelectedProjectId(e.target.value)}
                      className="bg-white dark:bg-[#15191e] border border-slate-300 dark:border-white/15 text-[11px] rounded px-1.5 py-0.5 text-slate-800 dark:text-slate-200 font-medium outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      <option value="ALL">All Active Projects</option>
                      {availableProjects.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.estateName} ({p.state})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Chat Message Stream */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/70 dark:bg-black/20">
                {messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2.5 max-w-[88%] ${isUser ? 'ml-auto flex-row-reverse' : 'mr-auto'}`}
                    >
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs shadow-sm overflow-hidden ${
                          isUser
                            ? 'bg-amber-600 text-white font-bold'
                            : 'bg-emerald-600 text-white font-bold'
                        }`}
                      >
                        {isUser ? (
                          <UserIcon className="w-3.5 h-3.5" />
                        ) : botIconUrl ? (
                          <img src={botIconUrl} alt={botName} className="w-full h-full object-cover" />
                        ) : (
                          <Bot className="w-3.5 h-3.5" />
                        )}
                      </div>

                      <div className="flex flex-col gap-1 min-w-0">
                        <div
                          className={`p-3 rounded-2xl text-xs leading-relaxed shadow-xs ${
                            isUser
                              ? 'bg-emerald-700 text-white rounded-tr-none'
                              : 'bg-white dark:bg-[#151a1f] border border-slate-200 dark:border-white/10 text-slate-800 dark:text-slate-200 rounded-tl-none'
                          }`}
                        >
                          {isUser ? (
                            <p className="whitespace-pre-wrap">{msg.content}</p>
                          ) : (
                            <FormattedChatResponse content={msg.content} />
                          )}
                        </div>

                        <div className={`flex items-center gap-1.5 text-[9px] text-slate-600 dark:text-slate-300 px-1 ${isUser ? 'justify-end' : 'justify-start'}`}>
                          <span>{msg.timestamp}</span>
                          {!isUser && (
                            <button
                              onClick={() => handleCopy(msg.id, msg.content)}
                              className="text-slate-600 dark:text-slate-300 hover:text-emerald-500 transition cursor-pointer flex items-center gap-0.5 ml-1"
                              title="Copy response"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check className="w-2.5 h-2.5 text-emerald-400" />
                                  <span className="text-emerald-400">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-2.5 h-2.5" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {isLoading && (
                  <div className="flex gap-2.5 mr-auto max-w-[85%] items-center">
                    <div className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <Bot className="w-3.5 h-3.5" />
                    </div>
                    <div className="p-3 bg-white dark:bg-[#12171c] border border-slate-300 dark:border-white/10 rounded-2xl rounded-tl-none shadow-sm flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                        {botName} is querying project metrics...
                      </span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Suggestions Pills */}
              <div className="px-3 py-2 bg-slate-50 dark:bg-[#0c0f12] border-t border-slate-300 dark:border-white/10 shrink-0">
                <div className="text-[10px] text-slate-600 dark:text-slate-300 font-bold uppercase tracking-wider mb-1 flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    <span>Inquiry Shortcuts</span>
                  </div>
                  <span className="text-[9px] font-normal text-slate-400 dark:text-slate-500 lowercase">scroll →</span>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-thin">
                  {getSuggestions().map((s, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSend(s.query)}
                      disabled={isLoading}
                      className="shrink-0 whitespace-nowrap bg-white dark:bg-[#161c22] hover:bg-emerald-50 dark:hover:bg-emerald-950/30 text-slate-700 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-300 border border-slate-300 dark:border-white/10 hover:border-emerald-400 dark:hover:border-emerald-700 rounded-full px-2.5 py-1 text-[11px] font-medium transition disabled:opacity-50 cursor-pointer shadow-xs"
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Input Footer */}
              <div className="p-3 bg-white dark:bg-[#0a0c0e] border-t border-slate-300 dark:border-white/10 shrink-0">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="flex gap-2"
                >
                  <input
                    ref={inputRef}
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    disabled={isLoading}
                    placeholder={`Ask ${botName} about progress or valuations...`}
                    className="flex-1 bg-slate-50 dark:bg-white/5 border border-slate-300 dark:border-white/10 focus:border-emerald-500 py-2.5 px-3 rounded-xl text-xs text-slate-900 dark:text-white outline-none placeholder:text-slate-500 dark:placeholder:text-slate-400 transition"
                  />
                  <button
                    type="submit"
                    disabled={isLoading || !input.trim()}
                    className="bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-white/10 disabled:text-slate-500 text-white font-medium p-2.5 rounded-xl transition shrink-0 flex items-center justify-center cursor-pointer shadow-sm"
                    title={`Send message to ${botName}`}
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>

                <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 px-1">
                  <span>Authorized governance inquiry channel.</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    FHA Engine
                  </span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
