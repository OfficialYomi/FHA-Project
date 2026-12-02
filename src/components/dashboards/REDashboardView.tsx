import React from 'react';
import { 
  CameraIcon, 
  CheckCircleIcon, 
  ExclamationTriangleIcon, 
  BuildingIcon,
  ShieldCheckIcon
} from '../icons/FaIcons';

interface REDashboardViewProps {
  metrics: any;
  projects: any[];
  contractors: any[];
  valuations: any[];
  alerts: any[];
  onNavigate: (view: string) => void;
}

export const REDashboardView: React.FC<REDashboardViewProps> = ({
  metrics,
  projects,
  contractors,
  valuations,
  alerts,
  onNavigate
}) => {
  const kpis = metrics?.residentEngineerKpis || {
    sitesUnderInspection: projects.length,
    pendingSiteVerifications: valuations.filter(v => v.currentStage === 'resident_engineer_verify').length,
    forensicFlagsCount: alerts.filter(a => a.category === 'compliance' || a.title.includes('Forensic')).length,
    recentPhotoSubmissions: projects.flatMap(p => p.photoUpdates || []).length
  };

  const photoUpdates = projects.flatMap(p => (p.photoUpdates || []).map((ph: any) => ({ ...ph, projectEstate: p.estateName })));

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center space-x-2 text-purple-400 text-xs font-bold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse"></span>
              <span>Resident Engineer Site Quality & Verification Hub</span>
            </div>
            <h1 className="text-2xl font-black text-white mt-1">Physical Site Inspection & Forensics</h1>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl">
              Conduct GPS geotagged milestone verification, review photographic evidence, and run neural forensic audits on site progress.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => onNavigate('forensics')}
              className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-purple-900/40 transition flex items-center space-x-2"
            >
              <CameraIcon className="w-4 h-4" />
              <span>Forensic Photo Stream</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Sites Under Inspection</span>
            <BuildingIcon className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">{kpis.sitesUnderInspection} Schemes</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Active site supervision</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Pending Verifications</span>
            <CheckCircleIcon className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400 mt-2">{kpis.pendingSiteVerifications} Stages</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Awaiting RE Site Sign-off</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Forensic Neural Flags</span>
            <ShieldCheckIcon className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-black text-rose-400 mt-2">{kpis.forensicFlagsCount} Flags</div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">Zero synthetic photo tolerance</div>
        </div>

        <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
            <span>Recent Photo Evidence</span>
            <CameraIcon className="w-4 h-4 text-sky-400" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-2">{photoUpdates.length} Uploads</div>
          <div className="text-xs text-sky-400 mt-1">Geotagged site captures</div>
        </div>
      </div>

      {/* Recent Photographic Evidence Grid */}
      <div className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 shadow-sm dark:shadow-none rounded-2xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center space-x-2">
            <CameraIcon className="w-4 h-4 text-purple-400" />
            <span>Latest Geotagged Site Verification Photos</span>
          </h3>
          <button onClick={() => onNavigate('forensics')} className="text-xs text-purple-400 hover:underline">
            View All Forensics
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {photoUpdates.slice(0, 6).map((photo: any, idx: number) => (
            <div key={idx} className="bg-slate-800/60 rounded-xl overflow-hidden border border-slate-700/60">
              <div className="h-40 bg-slate-950 relative flex items-center justify-center">
                {photo.afterPhoto || photo.beforePhoto ? (
                  <img src={photo.afterPhoto || photo.beforePhoto} alt={photo.stage} className="w-full h-full object-cover" />
                ) : (
                  <div className="text-xs text-slate-500">Site Capture Stream</div>
                )}
                <div className="absolute top-2 right-2 px-2 py-0.5 text-[10px] font-bold rounded bg-slate-900/80 text-emerald-300 border border-emerald-500/30">
                  {photo.isAiGenerated ? 'Forensic Flag' : 'Authentic'}
                </div>
              </div>
              <div className="p-3">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">{photo.stage || 'General Site Progress'}</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{photo.projectEstate || 'Federal Housing Estate'}</div>
                <div className="text-[10px] text-slate-500 mt-1">Verified: {photo.timestamp || 'Today'}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
export default REDashboardView;
