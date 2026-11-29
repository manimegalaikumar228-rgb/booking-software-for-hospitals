import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  Globe,
  RefreshCw,
  RotateCcw,
  Wifi,
  X,
} from 'lucide-react';
import { CLINIC_INFO } from '../data/clinicData';
import {
  clearRuntimeConfigOverride,
  getConfigSource,
  getRuntimeConfig,
  resetDemoData,
  saveRuntimeConfig,
  testAppsScriptConnection,
  type RuntimeConfigSource,
} from '../services/clinicApi';
import { CODE_GS_VERSION, generateConfiguredCodeGs } from '../utils/appsScriptTemplate';

interface StaffBackendModalProps {
  open: boolean;
  onClose: () => void;
  onConfigUpdated: () => void;
}

type ModalTab = 'connection' | 'apps_script' | 'publish';

const CHECKLIST_STORAGE_KEY = 'just_smile_launch_checklist_v1';

const LAUNCH_STEPS = [
  {
    id: 'apps_script',
    title: '1. Deploy Code.gs as a Web App',
    detail:
      'Use the "Get /exec URL (Code.gs)" tab here to copy your configured Code.gs, paste it into Google Sheets -> Extensions -> Apps Script, run setupSheets(), and deploy as Web App (Execute as: Me, Who has access: Anyone).',
  },
  {
    id: 'git_push',
    title: '2. Push to GitHub cleanly',
    detail:
      'Push your repo including .nvmrc, .node-version, wrangler.jsonc, and public/_headers. Do not add a catch-all /* /index.html 200 rule in public/_redirects because wrangler.jsonc handles SPA routing natively.',
  },
  {
    id: 'cloudflare_build',
    title: '3. Set Cloudflare build & 3 env vars',
    detail:
      'Set Build command to "npm run build" and Build output directory to "dist". Under Settings -> Environment variables, add NODE_VERSION=22, VITE_APP_MODE=live, and VITE_APPS_SCRIPT_URL (skip GEMINI_API_KEY and APP_URL), then retry deployment.',
  },
  {
    id: 'cloudflare_domain',
    title: '4. Attach your Cloudflare custom domain',
    detail:
      'Open your Cloudflare project -> Settings -> Domains & Routes -> Add custom domain. Because your domain is already on Cloudflare, DNS and free HTTPS SSL are configured automatically.',
  },
];

const CLOUDFLARE_FIXES = [
  'Redirect loop error [code: 100324]: Ensure public/_redirects is deleted; wrangler.jsonc already handles SPA fallback via not_found_handling.',
  'Node 18 / Vite 8 build crash: Add NODE_VERSION=22 in Cloudflare Settings -> Environment variables, then Clear cache and retry deployment.',
  'Worker name warning: wrangler.jsonc matches your Cloudflare Worker name (booking-software-for-hospitals) and serves ./dist automatically.',
];

const APPS_SCRIPT_STEPS = [
  `Sign in to Google as the clinic account (${CLINIC_INFO.adminEmail}) and create or open your Google Sheet named "Just Smile Clinic".`,
  `In Google Calendar under ${CLINIC_INFO.doctorNotificationEmail}, share the doctor calendar with ${CLINIC_INFO.adminEmail} using "Make changes to events" permission (and accept/add it in ${CLINIC_INFO.adminEmail}).`,
  'In the Google Sheet, click Extensions -> Apps Script, replace all code with your copied Code.gs script, and click Save (Ctrl+S).',
  'Choose "setupSheets" in the function dropdown and click Run once (approve Sheets, Calendar, and Gmail permissions). Then run "testCalendarSync" to verify calendar access.',
  'Click Deploy -> New deployment (or Manage deployments -> Edit -> New version) -> Web app -> Execute as: Me -> Who has access: Anyone -> Deploy.',
  'Copy the Web app URL ending in /exec, verify it in "Connection & Test", and save it as VITE_APPS_SCRIPT_URL in Cloudflare Environment Variables.',
];

function loadChecklist(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Ignore storage error
  }
  return {};
}

function describeConfigSource(source: RuntimeConfigSource): string {
  switch (source) {
    case 'override':
      return 'Browser override (this device only)';
    case 'env':
      return 'Hosting environment variables (all visitors)';
    case 'window':
      return 'index.html window.APP_CONFIG';
    default:
      return 'Default demo mode';
  }
}

export const StaffBackendModal: React.FC<StaffBackendModalProps> = ({
  open,
  onClose,
  onConfigUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('connection');
  const [mode, setMode] = useState<'demo' | 'live'>('demo');
  const [appsScriptUrl, setAppsScriptUrl] = useState('');
  const [source, setSource] = useState<RuntimeConfigSource>('default');

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Pre-configured Code.gs generator inputs (PIN stays transient and is cleared on close)
  const [siteUrl, setSiteUrl] = useState(CLINIC_INFO.liveSiteUrl);
  const [adminPin, setAdminPin] = useState('');
  const [drPremEmail, setDrPremEmail] = useState(CLINIC_INFO.doctorNotificationEmail);
  const [drPremCalId, setDrPremCalId] = useState(CLINIC_INFO.doctorNotificationEmail);
  const [drRamyaEmail, setDrRamyaEmail] = useState(CLINIC_INFO.doctorNotificationEmail);
  const [drRamyaCalId, setDrRamyaCalId] = useState(CLINIC_INFO.doctorNotificationEmail);
  const [copiedCodeGs, setCopiedCodeGs] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>(() => loadChecklist());
  const [copiedEnv, setCopiedEnv] = useState(false);

  useEffect(() => {
    if (!open) {
      // Clear sensitive transient PIN when dialog closes
      setAdminPin('');
      setDrPremEmail(CLINIC_INFO.doctorNotificationEmail);
      setDrPremCalId(CLINIC_INFO.doctorNotificationEmail);
      setDrRamyaEmail(CLINIC_INFO.doctorNotificationEmail);
      setDrRamyaCalId(CLINIC_INFO.doctorNotificationEmail);
      setCopiedCodeGs(false);
      setShowPreview(false);
      return;
    }
    const cfg = getRuntimeConfig();
    setMode(cfg.mode);
    setAppsScriptUrl(cfg.appsScriptUrl);
    setSource(getConfigSource());
    setError(null);
    setSavedMsg(null);
    setTestResult(null);
    setCopiedEnv(false);
  }, [open]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);

    if (mode === 'live') {
      const trimmed = appsScriptUrl.trim();
      if (!trimmed || !trimmed.startsWith('https://')) {
        setError('Please enter your deployed Google Apps Script https://.../exec URL.');
        return;
      }
    }

    saveRuntimeConfig({ mode, appsScriptUrl: appsScriptUrl.trim() });
    setSource(getConfigSource());
    setSavedMsg('Connection settings saved for this browser.');
    onConfigUpdated();
  };

  const handleTestConnection = async () => {
    setError(null);
    setSavedMsg(null);
    setTestResult(null);
    setTesting(true);
    try {
      const res = await testAppsScriptConnection(appsScriptUrl);
      setTestResult(
        `Connected successfully: ${res.bookedCount} active booked slot(s) and ${res.closureCount} closure(s) found in Google Sheets.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to connect to Apps Script.');
    } finally {
      setTesting(false);
    }
  };

  const handleResetOverride = () => {
    const next = clearRuntimeConfigOverride();
    setMode(next.mode);
    setAppsScriptUrl(next.appsScriptUrl);
    setSource(getConfigSource());
    setError(null);
    setTestResult(null);
    setSavedMsg('Reverted to hosting environment / default configuration.');
    onConfigUpdated();
  };

  const handleResetDemo = () => {
    resetDemoData();
    setSavedMsg('Demo clinic bookings and closures restored to initial seed data.');
    onConfigUpdated();
  };

  const buildCodeGsText = () =>
    generateConfiguredCodeGs({
      siteUrl,
      adminPin,
      drPremEmail,
      drPremCalendarId: drPremCalId,
      drRamyaEmail,
      drRamyaCalendarId: drRamyaCalId,
    });

  const handleCopyCodeGs = async () => {
    try {
      await navigator.clipboard.writeText(buildCodeGsText());
      setCopiedCodeGs(true);
      setTimeout(() => setCopiedCodeGs(false), 3000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadCodeGs = () => {
    const blob = new Blob([buildCodeGsText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Code.gs';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      return next;
    });
  };

  const envSnippet = `NODE_VERSION=22\nVITE_APP_MODE=live\nVITE_APPS_SCRIPT_URL=${
    appsScriptUrl.trim() || 'https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec'
  }`;

  const handleCopyEnv = async () => {
    try {
      await navigator.clipboard.writeText(envSnippet);
      setCopiedEnv(true);
      setTimeout(() => setCopiedEnv(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const pinWarning = !adminPin.trim() || adminPin.trim() === '1234';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backend-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <Database className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0" />
            <div className="min-w-0">
              <h2
                id="backend-modal-title"
                className="text-base font-bold text-slate-900 dark:text-white truncate"
              >
                Backend Connection &amp; Go-Live
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Source: {describeConfigSource(source)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backend settings"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="px-6 pt-3 border-b border-slate-200 dark:border-slate-800 flex items-center gap-5 text-xs font-semibold overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('connection')}
            className={`pb-3 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'connection'
                ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Connection &amp; Test
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('apps_script')}
            className={`pb-3 border-b-2 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'apps_script'
                ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Get /exec URL (Code.gs)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('publish')}
            className={`pb-3 border-b-2 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'publish'
                ? 'border-teal-600 text-teal-700 dark:border-teal-400 dark:text-teal-400'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Domain Launch Guide
          </button>
        </div>

        {/* Tab Body */}
        <div className="overflow-y-auto flex-1">
          {activeTab === 'connection' && (
            <form onSubmit={handleSave} className="p-6 space-y-5">
              <div>
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                  Data Source Mode
                </span>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setMode('demo')}
                    className={`h-9 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mode === 'demo'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Demo Mode (Local)
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('live')}
                    className={`h-9 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      mode === 'live'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    Live (Google Apps Script)
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <label
                    htmlFor="apps-script-url"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Deployed Google Apps Script Web App URL (/exec)
                  </label>
                  <button
                    type="button"
                    onClick={() => setActiveTab('apps_script')}
                    className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Need a /exec URL?
                  </button>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    id="apps-script-url"
                    type="url"
                    value={appsScriptUrl}
                    onChange={(e) => {
                      setAppsScriptUrl(e.target.value);
                      setTestResult(null);
                      setError(null);
                    }}
                    placeholder="https://script.google.com/macros/s/.../exec"
                    className="flex-1 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <button
                    type="button"
                    disabled={testing || !appsScriptUrl.trim()}
                    onClick={handleTestConnection}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 h-10 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Wifi className={`w-3.5 h-3.5 ${testing ? 'animate-pulse' : ''}`} />
                    {testing ? 'Testing...' : 'Test Connection'}
                  </button>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  In Cloudflare Pages Environment Variables, add{' '}
                  <code className="font-mono text-slate-700 dark:text-slate-300">
                    NODE_VERSION=22
                  </code>
                  ,{' '}
                  <code className="font-mono text-slate-700 dark:text-slate-300">
                    VITE_APP_MODE=live
                  </code>
                  , and{' '}
                  <code className="font-mono text-slate-700 dark:text-slate-300">
                    VITE_APPS_SCRIPT_URL
                  </code>
                  . Skip <code className="font-mono">GEMINI_API_KEY</code> and{' '}
                  <code className="font-mono">APP_URL</code>.
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {testResult && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{testResult}</span>
                </div>
              )}

              {savedMsg && (
                <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-800 dark:text-teal-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{savedMsg}</span>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  {source === 'override' && (
                    <button
                      type="button"
                      onClick={handleResetOverride}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Use Hosting Defaults
                    </button>
                  )}
                  {mode === 'demo' && (
                    <button
                      type="button"
                      onClick={handleResetDemo}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Reset Demo Data
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 h-10 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="px-5 h-10 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                  >
                    Save Settings
                  </button>
                </div>
              </div>
            </form>
          )}

          {activeTab === 'apps_script' && (
            <div className="p-6 space-y-5">
              <div className="p-3.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/70 space-y-1.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-teal-900 dark:text-teal-200">
                    Code.gs {CODE_GS_VERSION} - Calendar Sync &amp; Clinic Reconfig
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-teal-700 dark:text-teal-300">
                    Includes setupSheets + testCalendarSync
                  </span>
                </div>
                <p className="text-teal-900/90 dark:text-teal-200/90 leading-relaxed">
                  Clinic Account (Apps Script host):{' '}
                  <code className="font-mono font-semibold">{CLINIC_INFO.adminEmail}</code>{' '}
                  -&gt; Doctor Calendar &amp; Emails:{' '}
                  <code className="font-mono font-semibold">
                    {CLINIC_INFO.doctorNotificationEmail}
                  </code>
                </p>
              </div>

              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                Verify your clinic details below, enter your Staff Portal PIN, and copy your
                ready-to-paste <code className="font-mono font-semibold">Code.gs</code> script.
                Your PIN stays strictly in this browser tab and clears when you close this window.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Clinic Site URL (for #cancel links)
                  </label>
                  <input
                    type="url"
                    value={siteUrl}
                    onChange={(e) => setSiteUrl(e.target.value)}
                    placeholder="https://justsmilemadipakkam.in"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    New Staff Portal PIN (invent your own)
                  </label>
                  <input
                    type="text"
                    value={adminPin}
                    onChange={(e) => setAdminPin(e.target.value)}
                    placeholder="e.g. 847291"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Dr. M. Prem Kumar Gmail
                  </label>
                  <input
                    type="email"
                    value={drPremEmail}
                    onChange={(e) => setDrPremEmail(e.target.value)}
                    placeholder="drprem@gmail.com"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Dr. M. Prem Kumar Calendar ID
                  </label>
                  <input
                    type="text"
                    value={drPremCalId}
                    onChange={(e) => setDrPremCalId(e.target.value)}
                    placeholder="primary"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Dr. Ramya C.V. Gmail
                  </label>
                  <input
                    type="email"
                    value={drRamyaEmail}
                    onChange={(e) => setDrRamyaEmail(e.target.value)}
                    placeholder="drramya@gmail.com"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Dr. Ramya C.V. Calendar ID
                  </label>
                  <input
                    type="text"
                    value={drRamyaCalId}
                    onChange={(e) => setDrRamyaCalId(e.target.value)}
                    placeholder="primary"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Calendar setup: Run <code className="font-mono">Code.gs</code> inside the clinic
                account (<code className="font-mono">{CLINIC_INFO.adminEmail}</code>). Share the
                doctor calendar from{' '}
                <code className="font-mono">{CLINIC_INFO.doctorNotificationEmail}</code> to{' '}
                <code className="font-mono">{CLINIC_INFO.adminEmail}</code> with &quot;Make changes
                to events&quot; permission so appointments write directly onto it (if not shared
                yet, <code className="font-mono">Code.gs</code> automatically books on the clinic
                default calendar and sends a calendar invite to the doctor email).
              </p>

              {pinWarning && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Choose a strong custom Staff Portal PIN above before going live instead of
                    leaving the default 1234.
                  </span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyCodeGs}
                  className="inline-flex items-center justify-center gap-2 px-4 h-10 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition-colors cursor-pointer"
                >
                  {copiedCodeGs ? (
                    <>
                      <Check className="w-4 h-4" />
                      Copied Configured Code.gs
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Copy Configured Code.gs
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCodeGs}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 h-10 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Code.gs
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview((prev) => !prev)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 h-10 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {showPreview ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      Hide Preview
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      Preview Script ({CODE_GS_VERSION})
                    </>
                  )}
                </button>
              </div>

              {showPreview && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 overflow-hidden">
                  <div className="px-3.5 py-2 border-b border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>Code.gs ({CODE_GS_VERSION})</span>
                    <span>Contains setupSheets() &amp; testCalendarSync()</span>
                  </div>
                  <pre className="p-3.5 max-h-64 overflow-auto text-[11px] font-mono leading-relaxed text-slate-200">
                    {buildCodeGsText()}
                  </pre>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  How to get your /exec URL in Google Sheets (Free)
                </h3>
                <ol className="space-y-2 text-xs text-slate-600 dark:text-slate-300 list-decimal pl-4 leading-relaxed">
                  {APPS_SCRIPT_STEPS.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>
            </div>
          )}

          {activeTab === 'publish' && (
            <div className="p-6 space-y-5">
              <div className="p-3.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/70 text-xs text-teal-900 dark:text-teal-200 leading-relaxed">
                <strong className="font-semibold">Cloudflare Pages Build Settings:</strong> Build
                command <code className="font-mono font-semibold">npm run build</code>, Build
                output directory <code className="font-mono font-semibold">dist</code>, and add the
                3 environment variables below (<code className="font-mono">NODE_VERSION=22</code>,{' '}
                <code className="font-mono">VITE_APP_MODE=live</code>,{' '}
                <code className="font-mono">VITE_APPS_SCRIPT_URL</code>). Skip{' '}
                <code className="font-mono">GEMINI_API_KEY</code> and{' '}
                <code className="font-mono">APP_URL</code>.
              </div>

              <div className="space-y-3">
                {LAUNCH_STEPS.map((step) => {
                  const done = Boolean(checkedSteps[step.id]);
                  return (
                    <label
                      key={step.id}
                      className="flex items-start gap-3 p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => toggleStep(step.id)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-teal-600 focus:ring-teal-500"
                      />
                      <div className="space-y-1">
                        <p
                          className={`text-xs font-bold ${
                            done
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {step.title}
                        </p>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                          {step.detail}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Cloudflare Pages Environment Variables
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyEnv}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    {copiedEnv ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <pre className="text-[11px] font-mono text-slate-700 dark:text-slate-300 overflow-x-auto leading-relaxed">
                  {envSnippet}
                </pre>
              </div>

              <div className="p-4 rounded-lg bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 space-y-2">
                <h3 className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  Fix Common Cloudflare Build Errors
                </h3>
                <ul className="space-y-1.5 text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                  {CLOUDFLARE_FIXES.map((tip) => (
                    <li key={tip}>- {tip}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 h-10 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
