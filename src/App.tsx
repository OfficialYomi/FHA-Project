import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import DashboardView from './components/DashboardView';
import OnboardingView from './components/OnboardingView';
import ProjectsView from './components/ProjectsView';
import ValuationsView from './components/ValuationsView';
import ScorecardsView from './components/ScorecardsView';
import ReportsView from './components/ReportsView';
import RiskAlertsView from './components/RiskAlertsView';
import AiAssistantView from './components/AiAssistantView';
import YomiChatWidget from './components/YomiChatWidget';
import EstatesView from './components/EstatesView';
import UsersView from './components/UsersView';
import LoginView from './components/LoginView';
import SuperadminSettingsView from './components/dashboards/SuperadminSettingsView';
import MessagesView from './components/dashboards/MessagesView';
import TicketsView from './components/dashboards/TicketsView';
import { fallbackDb } from './fallbackDb';
import { 
  Project, 
  Contractor, 
  ValuationRequest, 
  ContractorScorecard, 
  RiskAlert,
  User
} from './types';
import { 
  Building, 
  ShieldAlert, 
  RefreshCw, 
  Grid,
  Sun,
  Moon,
  Menu,
  LogOut
} from 'lucide-react';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const explicit = localStorage.getItem('nhdp_theme_mode');
    if (explicit === 'dark' || explicit === 'light') {
      return explicit;
    }
    return 'light';
  });

  useEffect(() => {
    const root = window.document.documentElement;
    const body = window.document.body;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
      body.classList.add('dark');
      body.classList.remove('light');
    } else {
      root.classList.add('light');
      root.classList.remove('dark');
      body.classList.add('light');
      body.classList.remove('dark');
    }
    localStorage.setItem('nhdp_theme_mode', theme);
    localStorage.setItem('nhdp_theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth < 768; // Auto collapse only on mobile phones (< 768px)
    }
    return false;
  });

  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    const isLoggedOut = localStorage.getItem('nhdp_logged_out') === 'true';
    if (isLoggedOut) return null;

    const cached = localStorage.getItem('nhdp_user');
    if (cached) {
      try {
        const user = JSON.parse(cached);
        if (user && user.role) {
          return user;
        }
      } catch {}
    }

    // Default persistent profile matching original repo
    const defaultUser = fallbackDb.getUsers()[0] || {
      name: "Hon. Oyetunde Oladimeji Ojo (MD)",
      username: "MD",
      role: "MD",
      email: "O.Ojo@fha.gov.ng"
    };
    localStorage.setItem('nhdp_user', JSON.stringify(defaultUser));
    return defaultUser;
  });

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('nhdp_user', JSON.stringify(currentUser));
      localStorage.removeItem('nhdp_logged_out');
    }
  }, [currentUser]);

  const [token, setToken] = useState<string>(() => {
    return localStorage.getItem('nhdp_token') || '';
  });

  const [users, setUsers] = useState<User[]>([]);
  const [activeTab, setActiveTab] = useState(() => {
    return localStorage.getItem('nhdp_active_tab') || 'dashboard';
  });

  useEffect(() => {
    if (activeTab) {
      localStorage.setItem('nhdp_active_tab', activeTab);
    }
  }, [activeTab]);

  const [projects, setProjects] = useState<Project[]>([]);
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [valuations, setValuations] = useState<ValuationRequest[]>([]);
  const [scorecards, setScorecards] = useState<ContractorScorecard[]>([]);
  const [alerts, setAlerts] = useState<RiskAlert[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Authentication headers helper
  const getAuthHeaders = (extra: Record<string, string> = {}) => {
    const t = localStorage.getItem('nhdp_token') || token || '';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...extra
    };
    if (t) {
      headers['Authorization'] = `Bearer ${t}`;
    }
    if (currentUser) {
      headers['x-user-role'] = currentUser.role;
      headers['x-username'] = currentUser.username;
      if (currentUser.contractorId) {
        headers['x-contractor-id'] = currentUser.contractorId;
      }
    }
    return headers;
  };

  // Fetch users list
  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/users', {
        headers: getAuthHeaders()
      });
      if (response.ok) {
        const data = await response.json();
        setUsers(data);
        return;
      }
    } catch (error) {
      console.warn("Backend users endpoint unavailable, using localized client database:", error);
    }
    setUsers(fallbackDb.getUsers());
  };

  // Load all overview data
  const fetchOverviewData = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/overview', {
        headers: getAuthHeaders()
      });
      if (response.ok) {
        const data = await response.json();
        setProjects(data.projects || []);
        setContractors(data.contractors || []);
        setValuations(data.valuations || []);
        setScorecards(data.scorecards || []);
        setAlerts(data.alerts || []);
        setIsLoading(false);
        return;
      }
    } catch (error) {
      console.warn("Backend overview endpoint unavailable, using localized client database:", error);
    }

    const data = fallbackDb.getOverview();
    setProjects(data.projects || []);
    setContractors(data.contractors || []);
    setValuations(data.valuations || []);
    setScorecards(data.scorecards || []);
    setAlerts(data.alerts || []);
    setIsLoading(false);
  };

  useEffect(() => {
    fetchOverviewData();
    fetchUsers();
  }, [currentUser]);

  // Role Access Guard
  useEffect(() => {
    if (!currentUser) return;
    const isSuper = currentUser.role === 'SUPERADMIN';
    const superadminTabs = ['admin-branding', 'admin-credentials', 'admin-gateways', 'superadmin-settings'];
    if (!isSuper && superadminTabs.includes(activeTab)) {
      setActiveTab('dashboard');
    }
    if (currentUser.role === 'CONTRACTOR' && (activeTab === 'assistant' || activeTab === 'yomi')) {
      setActiveTab('dashboard');
    }
  }, [activeTab, currentUser]);

  const handleLogin = async (username: string, password: string) => {
    localStorage.removeItem('nhdp_logged_out');
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.user) {
          setCurrentUser(data.user);
          localStorage.setItem('nhdp_user', JSON.stringify(data.user));
          if (data.token) {
            setToken(data.token);
            localStorage.setItem('nhdp_token', data.token);
          }
          setActiveTab('dashboard');
          return { success: true };
        }
      }
      const errData = await response.json().catch(() => ({}));
      return { success: false, error: errData.error || 'Invalid credentials' };
    } catch (error) {
      console.warn("Login API error, checking localized users:", error);
    }

    const localUsers = fallbackDb.getUsers();
    const matched = localUsers.find(u => u.username.toUpperCase() === username.toUpperCase());
    if (matched) {
      setCurrentUser(matched);
      localStorage.setItem('nhdp_user', JSON.stringify(matched));
      setActiveTab('dashboard');
      return { success: true };
    }
    return { success: false, error: 'Authentication failed' };
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setToken('');
    localStorage.removeItem('nhdp_user');
    localStorage.removeItem('nhdp_token');
    localStorage.setItem('nhdp_logged_out', 'true');
    setActiveTab('dashboard');
  };

  const handleSetupProject = async (projectData: any) => {
    try {
      const response = await fetch('/api/projects', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(projectData)
      });
      if (response.ok) {
        await fetchOverviewData();
        return;
      }
    } catch (error) {
      console.error("Error creating project:", error);
    }
    const data = fallbackDb.createProject(projectData);
    setProjects(data.projects);
    setContractors(data.contractors);
    setValuations(data.valuations);
    setScorecards(data.scorecards);
    setAlerts(data.alerts);
  };

  const handleUpdateProject = async (projectId: string, updateData: any) => {
    try {
      const response = await fetch(`/api/projects/${projectId}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(updateData)
      });
      if (response.ok) {
        await fetchOverviewData();
        return;
      }
    } catch (error) {
      console.error("Error updating project:", error);
    }
    const data = fallbackDb.updateProject(projectId, updateData);
    setProjects(data.projects);
    setContractors(data.contractors);
    setValuations(data.valuations);
    setScorecards(data.scorecards);
    setAlerts(data.alerts);
  };

  const handleAcceptProject = async (projectId: string) => {
    try {
      const response = await fetch(`/api/projects/${projectId}/accept`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
      if (response.ok) {
        await fetchOverviewData();
        return;
      }
    } catch (error) {
      console.error("Error accepting project:", error);
    }
    const data = fallbackDb.acceptProject(projectId);
    setProjects(data.projects);
    setContractors(data.contractors);
    setValuations(data.valuations);
    setScorecards(data.scorecards);
    setAlerts(data.alerts);
  };

  const handleRejectProject = async (projectId: string) => {
    try {
      const response = await fetch(`/api/projects/${projectId}/reject`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
      if (response.ok) {
        await fetchOverviewData();
        return;
      }
    } catch (error) {
      console.error("Error rejecting project:", error);
    }
    const data = fallbackDb.rejectProject(projectId);
    setProjects(data.projects);
    setContractors(data.contractors);
    setValuations(data.valuations);
    setScorecards(data.scorecards);
    setAlerts(data.alerts);
  };

  const handleOnboardContractor = async (contractorData: any) => {
    try {
      const response = await fetch('/api/contractors', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(contractorData)
      });
      if (response.ok) {
        await fetchOverviewData();
        return;
      }
    } catch (error) {
      console.error("Error onboarding contractor:", error);
    }
    const data = fallbackDb.onboardContractor(contractorData);
    setProjects(data.projects);
    setContractors(data.contractors);
    setValuations(data.valuations);
    setScorecards(data.scorecards);
    setAlerts(data.alerts);
  };

  const handleApproveContractor = async (contractorId: string) => {
    try {
      const response = await fetch(`/api/contractors/${contractorId}/approve`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
      if (response.ok) {
        await fetchOverviewData();
        return;
      }
    } catch (error) {
      console.error("Error approving contractor:", error);
    }
    const data = fallbackDb.approveContractor(contractorId);
    setProjects(data.projects);
    setContractors(data.contractors);
    setValuations(data.valuations);
    setScorecards(data.scorecards);
    setAlerts(data.alerts);
  };

  const handleRequestValuation = async (valData: any) => {
    try {
      const response = await fetch('/api/valuations', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(valData)
      });
      if (response.ok) {
        await fetchOverviewData();
        return;
      }
    } catch (error) {
      console.error("Error requesting valuation:", error);
    }
    const data = fallbackDb.requestValuation(valData);
    setProjects(data.projects);
    setContractors(data.contractors);
    setValuations(data.valuations);
    setScorecards(data.scorecards);
    setAlerts(data.alerts);
  };

  const handleApproveValuation = async (valId: string, approvalData: any) => {
    try {
      const response = await fetch(`/api/valuations/${valId}/approve`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ ...approvalData, role: currentUser?.role, actor: currentUser?.name || currentUser?.username })
      });
      if (response.ok) {
        await fetchOverviewData();
        return;
      }
    } catch (error) {
      console.error("Error approving valuation:", error);
    }
    const data = fallbackDb.approveValuation(valId, { ...approvalData, role: currentUser?.role, actor: currentUser?.name || currentUser?.username });
    setProjects(data.projects);
    setContractors(data.contractors);
    setValuations(data.valuations);
    setScorecards(data.scorecards);
    setAlerts(data.alerts);
  };

  const handleCreateScorecard = async (scorecardData: any) => {
    try {
      const response = await fetch('/api/scorecards', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(scorecardData)
      });
      if (response.ok) {
        await fetchOverviewData();
        return;
      }
    } catch (error) {
      console.error("Error creating scorecard:", error);
    }
    const data = fallbackDb.createScorecard(scorecardData);
    setProjects(data.projects);
    setContractors(data.contractors);
    setValuations(data.valuations);
    setScorecards(data.scorecards);
    setAlerts(data.alerts);
  };

  const handleTriggerAlertAction = async (alertId: string, actionType: any, details: string) => {
    try {
      const response = await fetch(`/api/alerts/${alertId}/action`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ actionType, details })
      });
      if (response.ok) {
        await fetchOverviewData();
        return;
      }
    } catch (error) {
      console.error("Error triggering alert action:", error);
    }
    const data = fallbackDb.triggerAlertAction(alertId, actionType, details);
    setProjects(data.projects);
    setContractors(data.contractors);
    setValuations(data.valuations);
    setScorecards(data.scorecards);
    setAlerts(data.alerts);
  };

  const handleResolveAlert = async (alertId: string) => {
    try {
      const response = await fetch(`/api/alerts/${alertId}/resolve`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
      if (response.ok) {
        await fetchOverviewData();
        return;
      }
    } catch (error) {
      console.error("Error resolving alert:", error);
    }
    const data = fallbackDb.resolveAlert(alertId);
    setProjects(data.projects);
    setContractors(data.contractors);
    setValuations(data.valuations);
    setScorecards(data.scorecards);
    setAlerts(data.alerts);
  };

  const handleCreateUser = async (userData: any) => {
    try {
      const response = await fetch('/api/users', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(userData)
      });
      if (response.ok) {
        await fetchUsers();
        return;
      }
    } catch (error) {
      console.error("Error creating user:", error);
    }
    const updated = fallbackDb.createUser(userData);
    setUsers(updated);
  };

  const handleDeleteUser = async (uName: string) => {
    try {
      const response = await fetch(`/api/users/${uName}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (response.ok) {
        await fetchUsers();
        return;
      }
    } catch (error) {
      console.error("Error deleting user:", error);
    }
    const updated = fallbackDb.deleteUser(uName);
    setUsers(updated);
  };

  const navigateToTab = (tabId: string) => {
    setActiveTab(tabId);
    setSelectedProjectId(null);
  };

  const handleSidebarProjectSelect = (projectId: string) => {
    setActiveTab('projects');
    setSelectedProjectId(projectId);
  };

  if (!currentUser) {
    return <LoginView onLogin={handleLogin} theme={theme} onToggleTheme={toggleTheme} />;
  }

  const pendingAlertsCount = (alerts || []).filter(a => !a.resolved).length;
  const pendingOnboardingCount = (contractors || []).filter(c => c.status === 'pending').length;
  const pendingValuationsCount = (valuations || []).filter(v => v.currentStage !== 'payment_released').length;

  return (
    <div className="flex h-screen print:h-auto print:overflow-visible bg-slate-50 dark:bg-[#050505] text-slate-800 dark:text-slate-100 font-sans overflow-hidden transition-colors duration-200">
      
      {/* 1. Left Responsive Sidebar */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={navigateToTab} 
        pendingAlertsCount={pendingAlertsCount}
        pendingOnboardingCount={pendingOnboardingCount}
        pendingValuationsCount={pendingValuationsCount}
        projects={projects}
        onSelectProject={handleSidebarProjectSelect}
        currentUser={currentUser}
        onLogout={handleLogout}
        theme={theme}
        isCollapsed={isSidebarCollapsed}
        setIsCollapsed={setIsSidebarCollapsed}
      />

      {/* 2. Main Executive Command Cockpit */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden print:overflow-visible print:h-auto print:w-full print:block">
        
        {/* Top Program Branding Bar (Flush & Mobile-Responsive) */}
        <header className="h-16 border-b border-slate-300 dark:border-white/10 shrink-0 bg-white dark:bg-[#0a0a0a] flex items-center justify-between px-3 sm:px-6 z-10 print:hidden transition-colors duration-200">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {/* Mobile Hamburger Drawer Toggle (< 768px) */}
            <button
              onClick={() => setIsSidebarCollapsed(prev => !prev)}
              className="md:hidden p-2 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-emerald-800 dark:text-emerald-400 rounded-lg border border-slate-300 dark:border-white/10 transition cursor-pointer shrink-0"
              title={isSidebarCollapsed ? "Open Navigation Menu" : "Close Navigation Menu"}
              aria-label="Toggle Navigation Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="bg-emerald-700 text-white p-2 rounded-lg flex items-center justify-center font-bold shrink-0">
              <span className="text-sm leading-none font-bold">{(currentUser.name || currentUser.username).charAt(0)}</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="text-[10px] bg-slate-100 dark:bg-white/5 text-slate-800 dark:text-slate-400 border border-slate-300 dark:border-white/10 px-1.5 py-0.5 rounded font-semibold uppercase truncate max-w-[120px] sm:max-w-[220px]">
                  {currentUser.name}
                </span>
              </div>
              <h1 className="text-xs sm:text-base font-semibold text-slate-900 dark:text-white tracking-tight font-serif truncate" style={{ fontFamily: 'Georgia, serif' }}>
                National Housing Delivery Platform
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg border border-slate-300 dark:border-white/10 transition cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-emerald-400" /> : <Moon className="w-4 h-4 text-emerald-700" />}
            </button>

            {/* Quick Synchronize Database button */}
            <button 
              onClick={fetchOverviewData}
              title="Refresh Cockpit Telemetry"
              className="p-2 bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg border border-slate-300 dark:border-white/10 transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-emerald-600' : ''}`} />
            </button>

            {/* Header Log Out Button */}
            <button
              onClick={handleLogout}
              title={`Log Out (${currentUser.name})`}
              className="flex items-center gap-1.5 px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/30 dark:hover:bg-rose-900/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/40 rounded-lg text-xs font-semibold transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Log Out</span>
            </button>
          </div>
        </header>

        {/* Dynamic Center Workstation with View Routing */}
        <main className="flex-1 overflow-y-auto print:overflow-visible print:h-auto print:bg-white print:m-0 print:p-0 bg-slate-100/50 dark:bg-black/20 p-3 sm:p-6 transition-colors duration-200">
          {isLoading && projects.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-3">
              <div className="w-10 h-10 border-4 border-emerald-500/20 border-t-emerald-500 rounded-full animate-spin" />
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider animate-pulse">Initializing Executive Control Environment...</p>
            </div>
          ) : (
            <div className="animate-fade-in duration-300">
              {/* Executive Dashboard with NigeriaMap, GanttTimelineView, KPIs */}
              {activeTab === 'dashboard' && (
                <DashboardView 
                  projects={projects}
                  alerts={alerts}
                  contractors={contractors}
                  valuations={valuations}
                  onSelectProject={handleSidebarProjectSelect}
                  onNavigateToTab={navigateToTab}
                  onUpdateProject={handleUpdateProject}
                  currentUser={currentUser}
                  onApproveValuation={handleApproveValuation}
                />
              )}

              {/* Contractor Onboarding */}
              {activeTab === 'onboarding' && (
                <OnboardingView 
                  contractors={contractors}
                  onOnboardContractor={handleOnboardContractor}
                  onApproveContractor={handleApproveContractor}
                />
              )}

              {/* Project Delivery & PM */}
              {activeTab === 'projects' && (
                <ProjectsView 
                  projects={projects}
                  contractors={contractors}
                  selectedProjectId={selectedProjectId}
                  onSelectProject={setSelectedProjectId}
                  onSetupProject={handleSetupProject}
                  onUpdateProject={handleUpdateProject}
                  currentUser={currentUser}
                  onAcceptProject={handleAcceptProject}
                  onRejectProject={handleRejectProject}
                />
              )}

              {/* All Estates Directory */}
              {activeTab === 'estates' && (
                <EstatesView 
                  projects={projects}
                  contractors={contractors}
                  onSelectProject={handleSidebarProjectSelect}
                />
              )}

              {/* Valuation & Payments */}
              {activeTab === 'valuations' && (
                <ValuationsView 
                  valuations={valuations}
                  projects={projects}
                  onRequestValuation={handleRequestValuation}
                  onApproveValuation={handleApproveValuation}
                  currentUser={currentUser}
                />
              )}

              {/* Performance Scorecards */}
              {activeTab === 'scorecards' && (
                <ScorecardsView 
                  scorecards={scorecards}
                  contractors={contractors}
                  projects={projects}
                  onCreateScorecard={handleCreateScorecard}
                />
              )}

              {/* Weekly Progress Reports */}
              {activeTab === 'reports' && (
                <ReportsView 
                  projects={projects}
                  alerts={alerts}
                  contractors={contractors}
                />
              )}

              {/* Executive AI (Yomi) - Non-Contractor Only */}
              {currentUser.role !== 'CONTRACTOR' && (activeTab === 'assistant' || activeTab === 'yomi') && (
                <AiAssistantView 
                  currentUser={currentUser}
                  projects={projects}
                />
              )}

              {/* Risk & Exception Alerts */}
              {activeTab === 'alerts' && (
                <RiskAlertsView 
                  alerts={alerts}
                  onTriggerAlertAction={handleTriggerAlertAction}
                  onResolveAlert={handleResolveAlert}
                />
              )}

              {/* Manage Users */}
              {activeTab === 'users' && (
                <UsersView 
                  users={users}
                  currentUser={currentUser}
                  onCreateUser={handleCreateUser}
                  onDeleteUser={handleDeleteUser}
                />
              )}

              {/* Superadmin Settings & Panels */}
              {currentUser.role === 'SUPERADMIN' && (activeTab === 'admin-branding' || activeTab === 'admin-credentials' || activeTab === 'admin-gateways' || activeTab === 'superadmin-settings') && (
                <SuperadminSettingsView 
                  token={token} 
                  currentUser={currentUser} 
                  onNavigate={setActiveTab} 
                  initialTab={
                    activeTab === 'admin-credentials' ? 'credentials' :
                    activeTab === 'admin-gateways' ? 'gateways' :
                    activeTab === 'superadmin-settings' ? 'roles' :
                    'branding'
                  }
                />
              )}

              {/* Direct Messaging */}
              {activeTab === 'messages' && (
                <MessagesView 
                  token={token} 
                  currentUser={currentUser} 
                />
              )}

              {/* Support Tickets */}
              {activeTab === 'tickets' && (
                <TicketsView 
                  token={token} 
                  currentUser={currentUser} 
                />
              )}
            </div>
          )}
        </main>

        {/* Floating AI Executive Advisor (Non-Contractor Only) */}
        {currentUser.role !== 'CONTRACTOR' && (
          <YomiChatWidget 
            currentUser={currentUser} 
            projects={projects} 
          />
        )}

      </div>
    </div>
  );
}
