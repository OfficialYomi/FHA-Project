import React, { useState, useEffect } from 'react';
import { FhaLogo } from './FhaLogo';
import { 
  Lock, 
  Mail, 
  Eye, 
  EyeOff, 
  ArrowRight,
  AlertCircle,
  Sun,
  Moon,
  ShieldCheck
} from 'lucide-react';

interface LoginViewProps {
  onLogin: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export default function LoginView({ onLogin, theme, onToggleTheme }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [branding, setBranding] = useState({
    appName: 'Federal Housing Authority',
    logoUrl: 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png',
    darkLogoUrl: 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png',
    headerText: 'Federal Housing Authority (FHA) • Executive Project Command',
    footerText: '© 2026 Federal Housing Authority of Nigeria. All Rights Reserved.'
  });

  useEffect(() => {
    fetch('/api/branding')
      .then(r => r.json())
      .then(data => {
        if (data && data.appName) {
          setBranding(prev => ({
            ...prev,
            ...data,
            footerText: data.footerText || prev.footerText
          }));
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setIsSubmitting(true);
    setError('');

    try {
      const res = await onLogin(cleanEmail, password);
      if (!res.success) {
        setError(res.error || 'Access denied. Incorrect email or password.');
      }
    } catch (err: any) {
      setError(err.message || 'Server error during authentication.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#050505] text-slate-800 dark:text-white flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 relative overflow-hidden font-sans select-none transition-colors duration-200">
      
      {/* Floating Theme Toggle */}
      <div className="absolute top-5 right-5 z-20">
        <button
          type="button"
          onClick={onToggleTheme}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
          className="p-2.5 bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl transition shadow-sm dark:shadow-md cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-emerald-400" /> : <Moon className="w-4 h-4 text-emerald-700" />}
        </button>
      </div>

      {/* Decorative Ambient Gradients */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[450px] bg-emerald-500/[0.05] dark:bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-[550px] h-[550px] bg-emerald-600/[0.05] dark:bg-emerald-600/10 rounded-full blur-[120px] pointer-events-none" />

      {/* Main Container */}
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center relative z-10 py-6">
        
        {/* Left column: Official Branding */}
        <div className="lg:col-span-5 space-y-6 text-center lg:text-left">
          
          {/* Prominent Official FHA Logo Banner with Theme-Aware Switch */}
          <div className="flex justify-center lg:justify-start">
            <div className="p-3.5 rounded-2xl bg-white/80 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 shadow-lg dark:shadow-emerald-950/20 backdrop-blur-sm">
              <FhaLogo 
                size={140} 
                theme={theme}
                logoUrl={branding.logoUrl}
                darkLogoUrl={branding.darkLogoUrl}
                className="w-28 h-28 sm:w-36 sm:h-36 md:w-40 md:h-40 drop-shadow-md" 
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold uppercase tracking-widest">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Secure Executive Gateway</span>
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-slate-900 dark:text-white leading-none font-serif" style={{ fontFamily: 'Georgia, serif' }}>
              FEDERAL HOUSING <br />
              <span className="text-emerald-700 dark:text-emerald-400">AUTHORITY</span>
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto lg:mx-0 font-medium leading-relaxed">
              {branding.headerText}
            </p>
          </div>

          <div className="border-l-2 border-emerald-500/40 pl-4 space-y-1.5 hidden lg:block text-left">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">Institutional Portal</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-500 leading-relaxed">
              Real-time synchronization of physical site works (WBS), contractor rating metric scorecards, progress valuation claims, on-site telemetry photo validation, and multi-tier executive approval loops with robust enterprise data persistence.
            </p>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium tracking-wide">
            Powered by{' '}
            <a 
              href="https://yonahtech.com" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-emerald-700 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300 font-bold hover:underline transition-all"
            >
              Yonahtech Limited
            </a>
          </div>
        </div>

        {/* Right column: Login Form */}
        <div className="lg:col-span-7 bg-white dark:bg-black/80 border border-slate-300 dark:border-white/10 rounded-3xl p-6 sm:p-8 md:p-10 backdrop-blur-md shadow-xl dark:shadow-2xl relative transition-colors duration-200">
          
          <div className="flex items-center justify-between pb-5 border-b border-slate-200 dark:border-white/10 mb-6">
            <div>
              <h2 className="text-xl font-serif text-slate-900 dark:text-white tracking-tight" style={{ fontFamily: 'Georgia, serif' }}>
                Account Sign In
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">Enter your registered institutional email address and password to sign in.</p>
            </div>
            
            {/* Header Badge Logo with Theme-Aware Switch */}
            <div className="p-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-sm flex items-center justify-center">
              <FhaLogo 
                size={68} 
                theme={theme}
                logoUrl={branding.logoUrl}
                darkLogoUrl={branding.darkLogoUrl}
                className="w-14 h-14 sm:w-16 sm:h-16 drop-shadow-sm" 
              />
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="bg-rose-500/10 border border-rose-300 dark:border-rose-500/20 text-rose-700 dark:text-rose-400 p-3.5 rounded-xl text-xs flex items-center gap-2 animate-shake">
                <AlertCircle className="w-4.5 h-4.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Email Address Input */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  placeholder="e.g. name@fha.gov.ng"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  autoComplete="email"
                  className="w-full bg-slate-50 dark:bg-black/90 border border-slate-300 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600 transition-all shadow-inner font-medium"
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-700 dark:text-slate-400 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3.5 w-4 h-4 text-slate-400 dark:text-slate-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="w-full bg-slate-50 dark:bg-black/90 border border-slate-300 dark:border-white/10 rounded-xl pl-10 pr-10 py-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600 transition-all shadow-inner font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-900 dark:hover:text-white transition cursor-pointer"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Sign In Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-600 disabled:bg-emerald-700/50 text-white text-xs font-bold rounded-xl transition-all shadow-md shadow-emerald-700/20 flex items-center justify-center gap-2 font-serif cursor-pointer"
            >
              <span>{isSubmitting ? 'Authenticating...' : 'Sign In to Portal'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Secure Institutional Help */}
          <div className="mt-8 pt-5 border-t border-slate-200 dark:border-white/10 text-center">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Need account access or password assistance? Contact the <span className="font-semibold text-emerald-700 dark:text-emerald-400">FHA ICT Support Desk</span>.
            </p>
          </div>

        </div>
      </div>
      
      {/* Dynamic Footer copyright */}
      <footer className="absolute bottom-4 left-0 right-0 text-center text-[10px] text-slate-400 dark:text-slate-600 font-bold uppercase tracking-widest pointer-events-none z-10 px-4">
        {branding.footerText}
      </footer>
    </div>
  );
}
