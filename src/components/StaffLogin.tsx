import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Lock, Moon, Sun } from 'lucide-react';
import { CLINIC_INFO } from '../data/clinicData';
import { fetchAdminData, getRuntimeConfig } from '../services/clinicApi';
import type { Appointment, Closure } from '../types';
import { BrandLogo } from './BrandLogo';
import { ClinicImage } from './ClinicImage';

interface StaffLoginProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onBackToSite: () => void;
  onAuthenticated: (
    pin: string,
    data: { appointments: Appointment[]; closures: Closure[] }
  ) => void;
}

export const StaffLogin: React.FC<StaffLoginProps> = ({
  isDark,
  onToggleTheme,
  onBackToSite,
  onAuthenticated,
}) => {
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cfg = getRuntimeConfig();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (email.trim().toLowerCase() !== CLINIC_INFO.adminEmail.toLowerCase()) {
      setError('Invalid admin email or Staff Portal PIN. Please try again.');
      return;
    }

    if (!pin.trim()) {
      setError('Please enter your Staff Portal PIN.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await fetchAdminData(pin.trim());
      onAuthenticated(pin.trim(), data);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : 'Invalid Staff Portal PIN. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white dark:bg-[#0b1120] text-slate-900 dark:text-slate-100">
      {/* Left Split: Clinic Photo */}
      <div className="hidden lg:block lg:col-span-6 relative bg-[#0f172a] overflow-hidden">
        <ClinicImage
          src={CLINIC_INFO.images.login}
          alt="Just Smile Dental & ENT Specialities clinic corridor"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a]/90 via-[#0f172a]/40 to-[#0f172a]/20" />
        <div className="absolute inset-0 p-10 flex flex-col justify-between text-white">
          <BrandLogo inverted />
          <div className="max-w-md space-y-3">
            <p className="text-xs font-semibold text-teal-300">Clinic Operations</p>
            <h2 className="text-3xl font-bold tracking-tight leading-tight text-white">
              Staff Portal for appointments, follow-ups, and doctor availability
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed">
              {CLINIC_INFO.name} - {CLINIC_INFO.addressShort}
            </p>
          </div>
        </div>
      </div>

      {/* Right Split: Admin Login Form */}
      <div className="lg:col-span-6 flex flex-col justify-between p-6 sm:p-10">
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to clinic website
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <div className="w-full max-w-sm mx-auto py-10">
          <div className="lg:hidden mb-6">
            <BrandLogo />
          </div>

          <div className="mb-7">
            <p className="text-xs font-semibold text-teal-700 dark:text-teal-400 mb-1.5">
              Authorized Staff Only
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Sign in to Staff Portal
            </h1>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Single shared clinic login. Self-registration is disabled.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="staff-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Admin Email
              </label>
              <input
                id="staff-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter admin email"
                autoComplete="username"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label
                htmlFor="staff-pin"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Staff Portal PIN
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="staff-pin"
                  type="password"
                  inputMode="numeric"
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Enter staff PIN"
                  autoComplete="current-password"
                  className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              {cfg.mode === 'demo' && (
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Demo mode active - default PIN is{' '}
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
                    {CLINIC_INFO.demoPin}
                  </span>
                </p>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 px-4 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white transition-colors cursor-pointer"
            >
              {submitting ? 'Verifying PIN...' : 'Sign In'}
            </button>
          </form>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center justify-between gap-2">
          <span>{CLINIC_INFO.name}</span>
          <span>Mode: {cfg.mode === 'live' ? 'Live Apps Script' : 'Demo'}</span>
        </div>
      </div>
    </div>
  );
};
