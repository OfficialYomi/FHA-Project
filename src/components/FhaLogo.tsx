import React, { useState } from 'react';

interface FhaLogoProps {
  className?: string;
  size?: number | string;
  showText?: boolean;
  theme?: 'light' | 'dark';
  logoUrl?: string;
  darkLogoUrl?: string;
}

export function FhaLogo({ 
  className = '', 
  size = 80, 
  theme = 'light',
  logoUrl,
  darkLogoUrl
}: FhaLogoProps) {
  const [hasError, setHasError] = useState(false);
  const sizeStyle = typeof size === 'number' ? `${size}px` : size;

  // Select logo based on active theme
  const effectiveUrl = theme === 'dark'
    ? (darkLogoUrl || logoUrl || 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png')
    : (logoUrl || 'https://fha.gov.ng/themes/fha/assets/images/fha-logo.png');

  if (hasError) {
    return (
      <div 
        className={`flex items-center justify-center rounded-2xl ${theme === 'dark' ? 'bg-emerald-800' : 'bg-emerald-700'} p-2.5 shadow-lg border border-emerald-500/30 ${className}`}
        style={{ width: sizeStyle, height: sizeStyle, minWidth: sizeStyle, minHeight: sizeStyle }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-full h-full">
          <path d="M3 21h18" />
          <path d="M5 21V7l8-4 6 4v14" />
          <circle cx="9" cy="9" r="1.5" fill="white" />
          <path d="M9 21v-4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v4" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={effectiveUrl}
      alt="Federal Housing Authority Logo"
      className={`object-contain select-none transition-all drop-shadow-md ${className}`}
      style={{ width: sizeStyle, height: sizeStyle, minWidth: sizeStyle, minHeight: sizeStyle }}
      onError={() => setHasError(true)}
      referrerPolicy="no-referrer"
    />
  );
}
export default FhaLogo;
