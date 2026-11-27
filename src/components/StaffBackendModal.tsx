import React, { useState } from 'react';
import { CheckCircle2, Database, RefreshCw, X } from 'lucide-react';
import {
  getRuntimeConfig,
  resetDemoData,
  saveRuntimeConfig,
} from '../services/clinicApi';

interface StaffBackendModalProps {
  open: boolean;
  onClose: () => void;
  onConfigUpdated: () => void;
}

export const StaffBackendModal: React.FC<StaffBackendModalProps> = ({
  open,
  onClose,
  onConfigUpdated,
}) => {
  const initial = getRuntimeConfig();
  const [mode, setMode] = useState<'demo' | 'live'>(initial.mode);
  const [appsScriptUrl, setAppsScriptUrl] = useState(initial.appsScriptUrl);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    setSavedMsg('Connection settings saved.');
    onConfigUpdated();
  };

  const handleResetDemo = () => {
    resetDemoData();
    setSavedMsg('Demo clinic bookings and closures restored to initial seed data.');
    onConfigUpdated();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="backend-modal-title"
    >
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-teal-600 dark:text-teal-400" />
            <h2
              id="backend-modal-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              Backend Connection (Code.gs)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close backend settings"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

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
            <label
              htmlFor="apps-script-url"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
            >
              Deployed Google Apps Script Web App URL (/exec)
            </label>
            <input
              id="apps-script-url"
              type="url"
              value={appsScriptUrl}
              onChange={(e) => setAppsScriptUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
              POST requests automatically use Content-Type: text/plain;charset=utf-8 to bypass CORS
              preflight checks with Code.gs.
            </p>
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>
          )}

          {savedMsg && (
            <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-800 dark:text-teal-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedMsg}</span>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            {mode === 'demo' ? (
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Reset Demo Data
              </button>
            ) : (
              <span />
            )}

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
      </div>
    </div>
  );
};
