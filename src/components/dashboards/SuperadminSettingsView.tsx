import React, { useState, useEffect, useRef } from 'react';
import { 
  UsersIcon, 
  ShieldCheckIcon, 
  KeyIcon, 
  PaletteIcon, 
  CreditCardIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon,
  TrashIcon,
  RefreshIcon,
  UploadIcon,
  EyeIcon,
  EyeOffIcon,
  EditIcon,
  CogIcon,
  ArrowRightIcon,
  FileTextIcon,
  PlusIcon,
  EnvelopeIcon
} from '../icons/FaIcons';

interface SuperadminSettingsViewProps {
  token?: string;
  currentUser?: any;
  onNavigate?: (view: string) => void;
  initialTab?: 'branding' | 'credentials' | 'gateways' | 'users' | 'roles';
}

const AVAILABLE_PERMISSIONS = [
  { key: 'projects:view', label: 'View Projects', group: 'Projects' },
  { key: 'projects:create', label: 'Create Projects', group: 'Projects' },
  { key: 'projects:edit', label: 'Edit Project Status & Budgets', group: 'Projects' },
  { key: 'valuations:view', label: 'View Valuation Claims', group: 'Valuations' },
  { key: 'valuations:certify', label: 'Certify & Approve Claims', group: 'Valuations' },
  { key: 'submissions:view', label: 'View Contractor Submissions', group: 'Submissions' },
  { key: 'submissions:review', label: 'Review & Certify Submissions', group: 'Submissions' },
  { key: 'reports:view', label: 'View Executive Analytics & Reports', group: 'Reports' },
  { key: 'users:manage', label: 'Manage Accounts & KYC Review', group: 'Administration' },
  { key: 'gateways:view', label: 'View Payment Gateways & Vault', group: 'Administration' },
  { key: 'messages:send', label: 'Direct Peer-to-Peer Messaging', group: 'Communication' },
  { key: 'tickets:manage', label: 'Manage Support Tickets Desk', group: 'Communication' },
  { key: 'audit_logs:view', label: 'Inspect Security Audit Logs', group: 'Administration' }
];

export const SuperadminSettingsView: React.FC<SuperadminSettingsViewProps> = ({
  token,
  currentUser,
  onNavigate,
  initialTab = 'branding'
}) => {
  const [activeTab, setActiveTab] = useState<'branding' | 'credentials' | 'gateways' | 'users' | 'roles'>(initialTab);
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Branding State
  const [branding, setBranding] = useState<any>({
    appName: 'Federal Housing Authority',
    primaryColor: '#047857',
    secondaryColor: '#059669',
    headerText: 'Federal Housing Authority (FHA) • Project Delivery Platform',
    footerText: '© 2026 Federal Housing Authority of Nigeria. Ministry of Housing & Urban Development.',
    logoUrl: 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png',
    darkLogoUrl: 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png',
    aiBotName: 'YOMI',
    aiBotIconUrl: ''
  });

  const lightFileInputRef = useRef<HTMLInputElement>(null);
  const darkFileInputRef = useRef<HTMLInputElement>(null);
  const aiBotIconInputRef = useRef<HTMLInputElement>(null);

  // Credentials State
  const [credentials, setCredentials] = useState<any[]>([]);
  const [editingCred, setEditingCred] = useState<any | null>(null);
  const [editSecretValue, setEditSecretValue] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [newCred, setNewCred] = useState({ serviceName: '', keyType: 'API_KEY', secretValue: '' });

  // Gateways & SMTP State
  const [gateways, setGateways] = useState<any[]>([]);
  const [selectedGatewayDoc, setSelectedGatewayDoc] = useState<string | null>(null);
  const [smtpConfig, setSmtpConfig] = useState<any>({
    host: '',
    port: 587,
    secure: false,
    senderEmail: '',
    senderName: '',
    username: '',
    password: '',
    hasPassword: false
  });
  const [smtpTestEmail, setSmtpTestEmail] = useState('');
  const [smtpTesting, setSmtpTesting] = useState(false);
  const [smtpTestResult, setSmtpTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Users & KYC State
  const [users, setUsers] = useState<any[]>([]);
  const [userFilter, setUserFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKycUser, setSelectedKycUser] = useState<any | null>(null);
  const [kycReviewNotes, setKycReviewNotes] = useState('');
  const [showCreateUserModal, setShowCreateUserModal] = useState(false);
  const [newUser, setNewUser] = useState({
    username: '',
    fullName: '',
    email: '',
    role: 'PM',
    department: 'OPERATIONS',
    password: ''
  });

  // Custom Roles & Granular RBAC State
  const [roles, setRoles] = useState<any[]>([]);
  const [showCreateRoleModal, setShowCreateRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState<any | null>(null);
  const [newRole, setNewRole] = useState({
    roleName: '',
    displayName: '',
    description: '',
    permissions: [] as string[]
  });

  const authHeaders = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };

  const showNotification = (msg: string, isError = false) => {
    if (isError) {
      setErrorMessage(msg);
      setTimeout(() => setErrorMessage(''), 5000);
    } else {
      setSuccessMessage(msg);
      setTimeout(() => setSuccessMessage(''), 4000);
    }
  };

  // Synchronize initialTab prop if it changes
  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // Load All Settings Data
  const loadSettingsData = async () => {
    setLoading(true);
    try {
      const [bRes, cRes, gRes, uRes, rRes, sRes] = await Promise.all([
        fetch('/api/branding'),
        fetch('/api/credentials', { headers: authHeaders }),
        fetch('/api/admin/gateways', { headers: authHeaders }),
        fetch('/api/admin/users', { headers: authHeaders }),
        fetch('/api/admin/roles', { headers: authHeaders }),
        fetch('/api/admin/smtp', { headers: authHeaders })
      ]);

      if (bRes.ok) {
        const bData = await bRes.json();
        setBranding({
          appName: bData.appName || 'Federal Housing Authority',
          primaryColor: bData.primaryColor || '#047857',
          secondaryColor: bData.secondaryColor || '#059669',
          headerText: bData.headerText || 'Federal Housing Authority (FHA) • Project Delivery Platform',
          footerText: bData.footerText || '© 2026 Federal Housing Authority of Nigeria. Ministry of Housing & Urban Development.',
          logoUrl: bData.logoUrl || 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png',
          darkLogoUrl: bData.darkLogoUrl || bData.logoUrl || 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png',
          aiBotName: bData.aiBotName || 'YOMI',
          aiBotIconUrl: bData.aiBotIconUrl || ''
        });
      }

      if (cRes.ok) setCredentials(await cRes.json());
      if (gRes.ok) setGateways(await gRes.json());
      if (uRes.ok) setUsers(await uRes.json());
      if (rRes.ok) setRoles(await rRes.json());
      if (sRes.ok) {
        const sData = await sRes.json();
        setSmtpConfig({
          host: sData.host || '',
          port: sData.port || 587,
          secure: Boolean(sData.secure),
          senderEmail: sData.senderEmail || '',
          senderName: sData.senderName || '',
          username: sData.username || '',
          password: '',
          hasPassword: Boolean(sData.hasPassword)
        });
      }
    } catch {
      showNotification('Failed to synchronize platform settings.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettingsData();
  }, []);

  // Handle Logo & Bot Icon Upload via Base64 FileReader
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, field: 'logoUrl' | 'darkLogoUrl' | 'aiBotIconUrl') => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) {
        showNotification('File exceeds 2MB limit. Please upload an optimized image.', true);
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setBranding((prev: any) => ({ ...prev, [field]: reader.result as string }));
        showNotification(`${field} updated with instant preview.`);
      };
      reader.readAsDataURL(file);
    }
  };

  // Save Branding
  const handleSaveBranding = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/branding', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(branding)
      });
      if (res.ok) {
        showNotification('Branding & AI Identity saved successfully.');
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to save branding.', true);
      }
    } catch {
      showNotification('Network error saving branding.', true);
    } finally {
      setLoading(false);
    }
  };

  // Store Encrypted Vault Credential
  const handleStoreCredential = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCred.serviceName || !newCred.secretValue) {
      showNotification('Service name and secret value are required.', true);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/credentials', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(newCred)
      });
      if (res.ok) {
        showNotification(`Encrypted credential for ${newCred.serviceName} securely vaulted.`);
        setNewCred({ serviceName: '', keyType: 'API_KEY', secretValue: '' });
        const refreshed = await fetch('/api/credentials', { headers: authHeaders });
        if (refreshed.ok) setCredentials(await refreshed.json());
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to vault credential.', true);
      }
    } catch {
      showNotification('Network error storing credential.', true);
    } finally {
      setLoading(false);
    }
  };

  // Delete Credential
  const handleDeleteCredential = async (id: string, name: string) => {
    if (!window.confirm(`Permanently revoke and delete credential for ${name}?`)) return;
    try {
      const res = await fetch(`/api/credentials/${id}`, { method: 'DELETE', headers: authHeaders });
      if (res.ok) {
        showNotification(`Credential for ${name} deleted.`);
        setCredentials(prev => prev.filter(c => c.id !== id));
      }
    } catch {
      showNotification('Failed to delete credential.', true);
    }
  };

  // Toggle Payment Gateway
  const handleToggleGateway = async (gw: any) => {
    try {
      const res = await fetch(`/api/admin/gateways/${gw.id}/toggle`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ isEnabled: !gw.isEnabled })
      });
      if (res.ok) {
        showNotification(`${gw.name} is now ${!gw.isEnabled ? 'ENABLED' : 'DISABLED'}.`);
        setGateways(prev => prev.map(g => g.id === gw.id ? { ...g, isEnabled: !g.isEnabled } : g));
      }
    } catch {
      showNotification('Failed to toggle gateway.', true);
    }
  };

  // Save SMTP Settings
  const handleSaveSmtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/admin/smtp', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(smtpConfig)
      });
      if (res.ok) {
        showNotification('SMTP configuration securely saved.');
        setSmtpConfig((prev: any) => ({ ...prev, password: '', hasPassword: true }));
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to save SMTP configuration.', true);
      }
    } catch {
      showNotification('Network error saving SMTP configuration.', true);
    } finally {
      setLoading(false);
    }
  };

  // Test SMTP Email Handshake
  const handleTestSmtp = async () => {
    setSmtpTesting(true);
    setSmtpTestResult(null);
    try {
      const res = await fetch('/api/admin/smtp/test', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ testEmail: smtpTestEmail })
      });
      const data = await res.json();
      if (res.ok) {
        setSmtpTestResult({ success: true, message: data.message || 'SMTP Handshake verified! Test email dispatched successfully.' });
        showNotification('SMTP verification email dispatched!');
      } else {
        setSmtpTestResult({ success: false, message: data.error || 'SMTP Handshake failed. Verify host, port, credentials, and TLS.' });
        showNotification(data.error || 'SMTP test failed.', true);
      }
    } catch {
      setSmtpTestResult({ success: false, message: 'Network connection failed during SMTP test.' });
      showNotification('Network error testing SMTP.', true);
    } finally {
      setSmtpTesting(false);
    }
  };

  // Toggle User Status
  const handleToggleUserStatus = async (u: any) => {
    const nextStatus = u.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await fetch(`/api/admin/users/${u.id}/status`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status: nextStatus })
      });
      if (res.ok) {
        showNotification(`User ${u.username} marked as ${nextStatus}.`);
        setUsers(prev => prev.map(item => item.id === u.id ? { ...item, status: nextStatus } : item));
      }
    } catch {
      showNotification('Failed to update user status.', true);
    }
  };

  // Review KYC Action (Strictly Contractors)
  const handleReviewKyc = async (userId: string, status: 'APPROVED' | 'REJECTED') => {
    try {
      const res = await fetch(`/api/admin/users/${userId}/kyc`, {
        method: 'PATCH',
        headers: authHeaders,
        body: JSON.stringify({ status, notes: kycReviewNotes })
      });
      if (res.ok) {
        showNotification(`KYC status for contractor updated to ${status}.`);
        setSelectedKycUser(null);
        setKycReviewNotes('');
        const refreshed = await fetch('/api/admin/users', { headers: authHeaders });
        if (refreshed.ok) setUsers(await refreshed.json());
      }
    } catch {
      showNotification('Failed to process KYC review.', true);
    }
  };

  // Create User
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.username || !newUser.email || !newUser.password) {
      showNotification('Username, email, and password are required.', true);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/admin/users/bulk-import', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          users: [{
            username: newUser.username,
            name: newUser.fullName || newUser.username,
            email: newUser.email,
            role: newUser.role,
            department: newUser.department,
            status: 'ACTIVE',
            kycStatus: newUser.role === 'CONTRACTOR' ? 'PENDING' : 'VERIFIED'
          }]
        })
      });
      if (res.ok) {
        showNotification(`User account for ${newUser.username} created successfully.`);
        setShowCreateUserModal(false);
        setNewUser({ username: '', fullName: '', email: '', role: 'PM', department: 'OPERATIONS', password: '' });
        const refreshed = await fetch('/api/admin/users', { headers: authHeaders });
        if (refreshed.ok) setUsers(await refreshed.json());
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to create user account.', true);
      }
    } catch {
      showNotification('Network error creating user.', true);
    } finally {
      setLoading(false);
    }
  };

  // Create Custom Role
  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRole.roleName || !newRole.displayName) {
      showNotification('Role code and display name are required.', true);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/admin/roles', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(newRole)
      });
      if (res.ok) {
        showNotification(`Custom role ${newRole.displayName} created successfully.`);
        setShowCreateRoleModal(false);
        setNewRole({ roleName: '', displayName: '', description: '', permissions: [] });
        const refreshed = await fetch('/api/admin/roles', { headers: authHeaders });
        if (refreshed.ok) setRoles(await refreshed.json());
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to create role.', true);
      }
    } catch {
      showNotification('Network error creating custom role.', true);
    } finally {
      setLoading(false);
    }
  };

  // Toggle permission in role modal
  const handleTogglePermission = (permKey: string) => {
    setNewRole(prev => {
      const exists = prev.permissions.includes(permKey);
      return {
        ...prev,
        permissions: exists ? prev.permissions.filter(p => p !== permKey) : [...prev.permissions, permKey]
      };
    });
  };

  // Delete Custom Role
  const handleDeleteRole = async (role: any) => {
    if (role.isSystem) {
      showNotification('Built-in system roles cannot be deleted.', true);
      return;
    }
    if (!window.confirm(`Permanently delete custom role ${role.displayName}? Users assigned to this role must be reassigned.`)) return;

    try {
      const res = await fetch(`/api/admin/roles/${role.id}`, { method: 'DELETE', headers: authHeaders });
      if (res.ok) {
        showNotification(`Role ${role.displayName} deleted.`);
        setRoles(prev => prev.filter(r => r.id !== role.id));
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to delete role.', true);
      }
    } catch {
      showNotification('Network error deleting role.', true);
    }
  };

  // Filtered Users
  const filteredUsers = users.filter(u => {
    const matchesRole = userFilter === 'ALL' || u.role === userFilter;
    const matchesSearch = !searchQuery || 
      (u.name && u.name.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (u.fullName && u.fullName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (u.email && u.email.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (u.username && u.username.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesRole && matchesSearch;
  });

  return (
    <div className="w-full space-y-6 pb-16 animate-fadeIn text-slate-800 dark:text-slate-100">
      {/* Settings Header */}
      <div className="bg-slate-900 border border-slate-800 p-6 sm:p-8 rounded-2xl shadow-xl text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded uppercase tracking-wider">
                System Administration
              </span>
              <span className="text-xs text-slate-400">Enterprise Data Active</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Superadmin Governance Settings</h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Centralized administrative settings for platform branding, dual-theme logos, encrypted vaults, payment gateways, SMTP dispatch, and custom RBAC permissions.
            </p>
          </div>

          {onNavigate && (
            <button
              onClick={() => onNavigate('dashboard')}
              className="inline-flex items-center space-x-2 px-4 py-2 text-xs font-semibold rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white transition self-start sm:self-center"
            >
              <span>Governance Overview</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Global Notifications */}
        {successMessage && (
          <div className="mt-4 p-3 bg-emerald-500/20 border border-emerald-500/40 rounded-xl text-emerald-200 text-xs flex items-center space-x-2">
            <CheckCircleIcon className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="mt-4 p-3 bg-rose-500/20 border border-rose-500/40 rounded-xl text-rose-200 text-xs flex items-center space-x-2">
            <ExclamationTriangleIcon className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Main Settings Navigation Tabs - Clean labels without numeric count badges */}
        <div className="flex items-center space-x-2 mt-6 overflow-x-auto pb-1 scrollbar-none">
          <button
            onClick={() => setActiveTab('branding')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'branding'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <PaletteIcon className="w-4 h-4" />
            <span>Branding & Dual Logos</span>
          </button>

          <button
            onClick={() => setActiveTab('credentials')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'credentials'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <ShieldCheckIcon className="w-4 h-4" />
            <span>Encrypted Vault</span>
          </button>

          <button
            onClick={() => setActiveTab('gateways')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'gateways'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <CreditCardIcon className="w-4 h-4" />
            <span>Payment Gateways & SMTP</span>
          </button>

          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'users'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <UsersIcon className="w-4 h-4" />
            <span>User Accounts & KYC</span>
          </button>

          <button
            onClick={() => setActiveTab('roles')}
            className={`flex items-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === 'roles'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950/40'
                : 'bg-white/5 hover:bg-white/10 text-slate-300'
            }`}
          >
            <KeyIcon className="w-4 h-4" />
            <span>Custom Roles & RBAC</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 1. BRANDING & DUAL LOGOS TAB */}
      {/* ========================================================================= */}
      {activeTab === 'branding' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h2 className="text-lg font-bold">Platform Branding & AI Identity</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize logos for light & dark themes with instant live preview, configure platform typography, and customize the AI bot name & icon.
            </p>
          </div>

          <form onSubmit={handleSaveBranding} className="space-y-6 text-xs">
            {/* Logo Uploads & Previews Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Light Theme Logo */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-3">
                <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
                  Light Theme Logo (Dark Graphic for Daylight)
                </span>
                <div className="h-28 rounded-xl bg-white border border-slate-200 flex items-center justify-center p-3 shadow-inner">
                  {branding.logoUrl ? (
                    <img src={branding.logoUrl} alt="Light Logo Preview" className="max-h-20 max-w-full object-contain" />
                  ) : (
                    <span className="text-slate-400 text-xs">No light logo uploaded</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={branding.logoUrl}
                    onChange={(e) => setBranding({ ...branding, logoUrl: e.target.value })}
                    placeholder="URL or upload image..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
                  />
                  <input
                    type="file"
                    ref={lightFileInputRef}
                    onChange={(e) => handleFileUpload(e, 'logoUrl')}
                    accept="image/*"
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => lightFileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center space-x-1"
                  >
                    <UploadIcon className="w-3.5 h-3.5" />
                    <span>Upload</span>
                  </button>
                </div>
              </div>

              {/* Dark Theme Logo */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-3">
                <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[11px]">
                  Dark Theme Logo (Light Graphic for Midnight Mode)
                </span>
                <div className="h-28 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center p-3 shadow-inner">
                  {branding.darkLogoUrl ? (
                    <img src={branding.darkLogoUrl} alt="Dark Logo Preview" className="max-h-20 max-w-full object-contain" />
                  ) : (
                    <span className="text-slate-500 text-xs">No dark logo uploaded</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={branding.darkLogoUrl}
                    onChange={(e) => setBranding({ ...branding, darkLogoUrl: e.target.value })}
                    placeholder="URL or upload image..."
                    className="flex-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
                  />
                  <input
                    type="file"
                    ref={darkFileInputRef}
                    onChange={(e) => handleFileUpload(e, 'darkLogoUrl')}
                    accept="image/*"
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => darkFileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center space-x-1"
                  >
                    <UploadIcon className="w-3.5 h-3.5" />
                    <span>Upload</span>
                  </button>
                </div>
              </div>
            </div>

            {/* AI Bot Custom Identity Config */}
            <div className="p-4 rounded-xl border border-emerald-500/30 bg-emerald-50/30 dark:bg-emerald-950/20 space-y-4">
              <div>
                <h3 className="font-bold text-sm text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                  <PaletteIcon className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Executive AI Bot Identity & Icon</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Configure the custom name and floating launcher orb icon for the Executive AI Assistant.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    AI Bot Name
                  </label>
                  <input
                    type="text"
                    value={branding.aiBotName || 'YOMI'}
                    onChange={(e) => setBranding({ ...branding, aiBotName: e.target.value })}
                    placeholder="e.g. YOMI, FHA Copilot, Oracle"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-emerald-500 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Custom AI Icon Preview & Upload
                  </label>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-emerald-700 flex items-center justify-center overflow-hidden border border-emerald-400 shrink-0">
                      {branding.aiBotIconUrl ? (
                        <img src={branding.aiBotIconUrl} alt="AI Bot" className="w-full h-full object-cover" />
                      ) : (
                        <PaletteIcon className="w-5 h-5 text-white" />
                      )}
                    </div>
                    <input
                      type="text"
                      value={branding.aiBotIconUrl || ''}
                      onChange={(e) => setBranding({ ...branding, aiBotIconUrl: e.target.value })}
                      placeholder="Icon URL or upload file..."
                      className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
                    />
                    <input
                      type="file"
                      ref={aiBotIconInputRef}
                      onChange={(e) => handleFileUpload(e, 'aiBotIconUrl')}
                      accept="image/*"
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => aiBotIconInputRef.current?.click()}
                      className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shrink-0"
                    >
                      Upload
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Platform Text Settings */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Platform Name</label>
                <input
                  type="text"
                  value={branding.appName}
                  onChange={(e) => setBranding({ ...branding, appName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Header Subtext</label>
                <input
                  type="text"
                  value={branding.headerText}
                  onChange={(e) => setBranding({ ...branding, headerText: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Footer Copyright / Disclaimer</label>
              <input
                type="text"
                value={branding.footerText}
                onChange={(e) => setBranding({ ...branding, footerText: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-md transition"
              >
                {loading ? 'Saving...' : 'Save Branding & Identity'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 2. ENCRYPTED VAULT TAB */}
      {/* ========================================================================= */}
      {activeTab === 'credentials' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
            <h2 className="text-lg font-bold">Encrypted Credentials Vault (AES-256-GCM)</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Hardware-grade encrypted secret store for payment gateway keys, Google Gemini AI keys, and internal API tokens. Zero plaintext storage.
            </p>
          </div>

          {/* New Credential Form */}
          <form onSubmit={handleStoreCredential} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-3 text-xs">
            <div className="font-bold text-slate-800 dark:text-slate-200">Vault New Secret Key</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Service Name (e.g. GEMINI_API_KEY, PAYSTACK_SECRET)"
                value={newCred.serviceName}
                onChange={(e) => setNewCred({ ...newCred, serviceName: e.target.value.toUpperCase() })}
                className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs outline-none"
              />
              <select
                value={newCred.keyType}
                onChange={(e) => setNewCred({ ...newCred, keyType: e.target.value })}
                className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs outline-none"
              >
                <option value="API_KEY">API Key</option>
                <option value="SECRET_KEY">Secret Key</option>
                <option value="WEBHOOK_SECRET">Webhook Secret</option>
                <option value="AUTH_TOKEN">Auth Token</option>
              </select>
              <div className="relative">
                <input
                  type={showSecret ? "text" : "password"}
                  required
                  placeholder="Secret Value (will be AES-256-GCM encrypted)"
                  value={newCred.secretValue}
                  onChange={(e) => setNewCred({ ...newCred, secretValue: e.target.value })}
                  className="w-full px-3 py-2 pr-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSecret(!showSecret)}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600"
                >
                  {showSecret ? <EyeOffIcon className="w-3.5 h-3.5" /> : <EyeIcon className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition"
              >
                Encrypt & Vault Secret
              </button>
            </div>
          </form>

          {/* Credentials Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Service</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Masked Value</th>
                  <th className="py-3 px-4">Cipher Method</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {credentials.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900 dark:text-white">
                      {c.serviceName}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {c.keyType}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-500">
                      {c.maskedSecret || '••••••••••••••••'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                        AES-256-GCM
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => handleDeleteCredential(c.id, c.serviceName)}
                        className="p-1.5 text-slate-400 hover:text-rose-500 transition"
                        title="Delete Credential"
                      >
                        <TrashIcon className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 3. PAYMENT GATEWAYS & SMTP DISPATCH TAB */}
      {/* ========================================================================= */}
      {activeTab === 'gateways' && (
        <div className="space-y-6">
          {/* Gateways Section */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
              <h2 className="text-lg font-bold">Payment Gateways Governance</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage Remita, Flutterwave, and Paystack settlement providers for contractor disbursements and registration fees.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {gateways.map((gw) => (
                <div key={gw.id} className="p-5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-4 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm text-slate-900 dark:text-white">{gw.name}</h3>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        gw.isEnabled ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-200 dark:bg-slate-700 text-slate-400'
                      }`}>
                        {gw.isEnabled ? 'ENABLED' : 'DISABLED'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{gw.description}</p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-700/60">
                    <button
                      onClick={() => setSelectedGatewayDoc(gw.id)}
                      className="text-xs text-emerald-600 dark:text-emerald-400 hover:underline font-semibold"
                    >
                      Documentation ↗
                    </button>
                    <button
                      onClick={() => handleToggleGateway(gw)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                        gw.isEnabled
                          ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-500'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                      }`}
                    >
                      {gw.isEnabled ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* SMTP Configuration & Email Verification Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
            <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <EnvelopeIcon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                <span>SMTP Email Notifications & Transactional Relay</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure corporate email relay for dispatching automated valuation alerts, ticket notifications, and peer-to-peer message updates. Passwords are AES-256-GCM encrypted.
              </p>
            </div>

            <form onSubmit={handleSaveSmtp} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    SMTP Host / Server
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. smtp.gmail.com, mail.fha.gov.ng"
                    value={smtpConfig.host}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, host: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Port
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="587 or 465"
                    value={smtpConfig.port}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, port: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="flex items-center pt-5">
                  <label className="flex items-center space-x-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={smtpConfig.secure}
                      onChange={(e) => setSmtpConfig({ ...smtpConfig, secure: e.target.checked })}
                      className="w-4 h-4 rounded text-emerald-600"
                    />
                    <span className="font-bold text-slate-800 dark:text-slate-200">Use SSL / TLS (Port 465)</span>
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Sender Display Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. FHA Project Delivery Platform"
                    value={smtpConfig.senderName}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, senderName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    Sender Email Address
                  </label>
                  <input
                    type="email"
                    placeholder="notifications@fha.gov.ng"
                    value={smtpConfig.senderEmail}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, senderEmail: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    SMTP Username / Login
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="account@fha.gov.ng or api_key"
                    value={smtpConfig.username}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, username: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                    SMTP Password {smtpConfig.hasPassword && <span className="text-emerald-500 font-normal">(Encrypted in Vault)</span>}
                  </label>
                  <input
                    type="password"
                    placeholder={smtpConfig.hasPassword ? "•••••••••••••••• (Leave blank to keep existing)" : "Enter SMTP password..."}
                    value={smtpConfig.password}
                    onChange={(e) => setSmtpConfig({ ...smtpConfig, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-md transition"
                >
                  Save SMTP Configuration
                </button>
              </div>
            </form>

            {/* Test Email Handshake Tool */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 space-y-3 text-xs">
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-200">Live SMTP Handshake Verification Tool</span>
                <p className="text-[11px] text-slate-500">Send an authenticated test handshake email to verify TLS encryption and relay credentials.</p>
              </div>

              <div className="flex gap-2">
                <input
                  type="email"
                  placeholder="recipient@example.com"
                  value={smtpTestEmail}
                  onChange={(e) => setSmtpTestEmail(e.target.value)}
                  className="flex-1 px-3.5 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none"
                />
                <button
                  type="button"
                  onClick={handleTestSmtp}
                  disabled={smtpTesting}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold transition"
                >
                  {smtpTesting ? 'Sending Handshake...' : 'Send Verification Email'}
                </button>
              </div>

              {smtpTestResult && (
                <div className={`p-3 rounded-xl ${
                  smtpTestResult.success ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                }`}>
                  {smtpTestResult.message}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. USER ACCOUNTS & KYC TAB (100% EXCLUSIVE TO CONTRACTORS) */}
      {/* ========================================================================= */}
      {activeTab === 'users' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-bold">User Accounts & Contractor KYC Compliance</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Manage platform accounts and inspect contractor KYC documents. KYC verification is strictly exclusive to the Contractor role.
              </p>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => setShowCreateUserModal(true)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition"
              >
                <PlusIcon className="w-3.5 h-3.5" />
                <span>Create User</span>
              </button>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search user..."
                className="px-3.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs outline-none"
              />
              <select
                value={userFilter}
                onChange={(e) => setUserFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold outline-none"
              >
                <option value="ALL">All Roles</option>
                <option value="SUPERADMIN">Superadmin</option>
                <option value="MD">Managing Director</option>
                <option value="PM">Project Manager</option>
                <option value="QS">Quantity Surveyor</option>
                <option value="RE">Resident Engineer</option>
                <option value="FD">Finance Director</option>
                <option value="CONTRACTOR">Contractor</option>
              </select>
            </div>
          </div>

          {/* User Roster Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Department</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">KYC Compliance (Contractor Only)</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-slate-900 dark:text-white">{u.fullName || u.name}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{u.email}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-400">
                      {u.department || 'Operations'}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        u.status === 'ACTIVE'
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : 'bg-rose-500/15 text-rose-500'
                      }`}>
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      {/* CRITICAL: KYC IS 100% EXCLUSIVE TO CONTRACTOR ROLE */}
                      {u.role === 'CONTRACTOR' ? (
                        <div className="flex items-center space-x-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                            u.kycStatus === 'VERIFIED'
                              ? 'bg-emerald-500/15 text-emerald-500'
                              : u.kycStatus === 'PENDING'
                              ? 'bg-amber-500/15 text-amber-500'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                          }`}>
                            {u.kycStatus || 'UNVERIFIED'}
                          </span>
                          <button
                            onClick={() => {
                              setSelectedKycUser(u);
                              setKycReviewNotes('');
                            }}
                            className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-500/10 hover:bg-blue-500/20 text-blue-500 transition"
                          >
                            Review KYC
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">N/A (FHA Official)</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      {u.role !== 'SUPERADMIN' && (
                        <button
                          onClick={() => handleToggleUserStatus(u)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                            u.status === 'ACTIVE'
                              ? 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-500'
                              : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500'
                          }`}
                        >
                          {u.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. CUSTOM ROLES & GRANULAR RBAC TAB */}
      {/* ========================================================================= */}
      {activeTab === 'roles' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-bold">Custom Roles & Dynamic RBAC Governance</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create custom organizational roles with granular permissions evaluated dynamically by backend middleware.
              </p>
            </div>

            <button
              onClick={() => setShowCreateRoleModal(true)}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-sm transition"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              <span>Create Custom Role</span>
            </button>
          </div>

          {/* Roles Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Role Code</th>
                  <th className="py-3 px-4">Display Title</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Permissions</th>
                  <th className="py-3 px-4">Role Type</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 font-medium">
                {roles.map((r) => {
                  const perms = Array.isArray(r.permissions) ? r.permissions : [];
                  return (
                    <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        {r.roleName}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900 dark:text-white">
                        {r.displayName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 max-w-xs truncate">
                        {r.description || 'System defined role'}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                          {perms.length} Permissions Active
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          r.isSystem ? 'bg-slate-100 dark:bg-slate-800 text-slate-500' : 'bg-emerald-500/15 text-emerald-500'
                        }`}>
                          {r.isSystem ? 'CORE BUILT-IN' : 'CUSTOM ROLE'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {!r.isSystem && (
                          <button
                            onClick={() => handleDeleteRole(r)}
                            className="p-1.5 text-slate-400 hover:text-rose-500 transition"
                            title="Delete custom role"
                          >
                            <TrashIcon className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE CUSTOM ROLE MODAL */}
      {showCreateRoleModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-5 animate-scaleUp max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Create Custom Platform Role</h3>
              <button onClick={() => setShowCreateRoleModal(false)} className="text-slate-400 hover:text-white text-xs">✕ Close</button>
            </div>

            <form onSubmit={handleCreateRole} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Role Code</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. AUDITOR, SITE_SURVEYOR"
                    value={newRole.roleName}
                    onChange={(e) => setNewRole({ ...newRole, roleName: e.target.value.toUpperCase().replace(/\s+/g, '_') })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Display Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Senior Compliance Auditor"
                    value={newRole.displayName}
                    onChange={(e) => setNewRole({ ...newRole, displayName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">Description</label>
                <input
                  type="text"
                  placeholder="Role scope and authority summary..."
                  value={newRole.description}
                  onChange={(e) => setNewRole({ ...newRole, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-700 dark:text-slate-300 mb-2">
                  Granular Permissions ({newRole.permissions.length} selected)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                  {AVAILABLE_PERMISSIONS.map((p) => {
                    const isChecked = newRole.permissions.includes(p.key);
                    return (
                      <label key={p.key} className="flex items-center space-x-2 cursor-pointer p-1.5 hover:bg-white dark:hover:bg-slate-700/50 rounded-lg">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleTogglePermission(p.key)}
                          className="w-3.5 h-3.5 rounded text-emerald-600"
                        />
                        <span className="text-slate-800 dark:text-slate-200">{p.label}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateRoleModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-sm"
                >
                  {loading ? 'Creating...' : 'Create Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE USER MODAL */}
      {showCreateUserModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Provision New Account</h3>
              <button onClick={() => setShowCreateUserModal(false)} className="text-slate-400 hover:text-white text-xs">✕ Close</button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Username</label>
                <input
                  type="text"
                  required
                  value={newUser.username}
                  onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                  placeholder="e.g. pm_north_director"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Full Legal Name</label>
                <input
                  type="text"
                  required
                  value={newUser.fullName}
                  onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
                  placeholder="e.g. Engr. Aisha Bello"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    placeholder="official@fha.gov.ng"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Role</label>
                  <select
                    value={newUser.role}
                    onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                  >
                    <option value="SUPERADMIN">Superadmin</option>
                    <option value="MD">Managing Director</option>
                    <option value="PM">Project Manager</option>
                    <option value="QS">Quantity Surveyor</option>
                    <option value="RE">Resident Engineer</option>
                    <option value="FD">Finance Director</option>
                    <option value="CONTRACTOR">Contractor</option>
                    {roles.filter(r => !r.isSystem).map(cr => (
                      <option key={cr.roleName} value={cr.roleName}>{cr.displayName} (Custom)</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">Initial Password</label>
                <input
                  type="password"
                  required
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  placeholder="Temporary password..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none font-mono"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowCreateUserModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-sm"
                >
                  Create User Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* KYC REVIEW MODAL (STRICTLY CONTRACTORS) */}
      {selectedKycUser && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl p-6 max-w-xl w-full shadow-2xl space-y-4 animate-scaleUp">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">Contractor KYC Review</h3>
              <button onClick={() => setSelectedKycUser(null)} className="text-slate-400 hover:text-white text-xs">✕ Close</button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800 space-y-1">
                <div className="font-bold text-slate-900 dark:text-white">{selectedKycUser.name || selectedKycUser.fullName}</div>
                <div className="text-slate-400 font-mono">{selectedKycUser.email}</div>
                <div className="text-emerald-500 font-semibold">Contractor Role Verified</div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-700 dark:text-slate-300 mb-1">
                  Audit Notes & Verification Remarks
                </label>
                <textarea
                  rows={3}
                  value={kycReviewNotes}
                  onChange={(e) => setKycReviewNotes(e.target.value)}
                  placeholder="Enter CAC, Tax Clearance, and Bank Verification audit findings..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setSelectedKycUser(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={() => handleReviewKyc(selectedKycUser.id, 'REJECTED')}
                className="px-4 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 border border-rose-500/30 font-semibold"
              >
                Reject KYC
              </button>
              <button
                onClick={() => handleReviewKyc(selectedKycUser.id, 'APPROVED')}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold shadow-sm"
              >
                Approve & Certify KYC
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperadminSettingsView;
