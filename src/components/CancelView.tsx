import React, { useEffect, useState } from 'react';
import { AlertCircle, ArrowLeft, Calendar, CheckCircle2, Phone, Stethoscope } from 'lucide-react';
import { CLINIC_INFO } from '../data/clinicData';
import { lookupCancelCode, patientCancelBooking } from '../services/clinicApi';
import type { CancelLookupAppointment } from '../types';
import { BrandLogo } from './BrandLogo';

interface CancelViewProps {
  cancelCode: string;
  onGoHome: () => void;
  onOpenBooking: () => void;
}

export const CancelView: React.FC<CancelViewProps> = ({
  cancelCode,
  onGoHome,
  onOpenBooking,
}) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [appointment, setAppointment] = useState<CancelLookupAppointment | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelledSuccess, setCancelledSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setCancelledSuccess(false);

    lookupCancelCode(cancelCode)
      .then((res) => {
        if (!active) return;
        setAppointment(res);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to locate this appointment.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [cancelCode]);

  const handleConfirmCancel = async () => {
    if (!appointment) return;
    setCancelling(true);
    setError(null);
    try {
      await patientCancelBooking(cancelCode);
      setCancelledSuccess(true);
      setAppointment({ ...appointment, status: 'Cancelled', canCancel: false });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Could not cancel this appointment.');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0b1120]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="min-w-0 flex items-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-lg"
          >
            <BrandLogo />
          </button>
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Clinic Home
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8">
          <p className="text-xs font-medium text-teal-700 dark:text-teal-400 mb-2">
            Self-Service Appointment Cancellation
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Manage your appointment
          </h1>

          {loading ? (
            <div className="py-10 space-y-3" aria-live="polite">
              <div className="h-5 w-2/3 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
              <div className="h-4 w-1/2 bg-slate-200 dark:bg-slate-800 rounded animate-pulse" />
              <div className="h-16 w-full bg-slate-100 dark:bg-slate-800/60 rounded-lg animate-pulse mt-4" />
            </div>
          ) : error && !appointment ? (
            <div className="mt-6 space-y-5">
              <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex gap-3 text-sm text-red-800 dark:text-red-300">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Unable to find appointment</p>
                  <p className="mt-1">{error}</p>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Need assistance with a booking? Call the clinic reception directly.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={CLINIC_INFO.phoneHref}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  Call {CLINIC_INFO.phoneDisplay}
                </a>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  Back to Clinic
                </button>
              </div>
            </div>
          ) : appointment ? (
            <div className="mt-6 space-y-6">
              {cancelledSuccess && (
                <div className="p-4 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/70 flex gap-3 text-sm text-teal-900 dark:text-teal-200">
                  <CheckCircle2 className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Appointment cancelled</p>
                    <p className="mt-1">
                      Your slot has been released and the doctor has been notified. You can book a
                      new time whenever convenient.
                    </p>
                  </div>
                </div>
              )}

              {error && (
                <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-sm text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <dl className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 text-sm">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Booking ID</dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {appointment.id}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Stethoscope className="w-4 h-4" /> Doctor
                  </dt>
                  <dd className="font-semibold text-slate-900 dark:text-white text-right">
                    {appointment.doctor}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4" /> Date &amp; Time (IST)
                  </dt>
                  <dd className="font-medium text-slate-900 dark:text-white text-right tabular-nums">
                    {appointment.istFormatted} IST
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Visit Mode</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">
                    {appointment.consultationType}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Current Status</dt>
                  <dd
                    className={`font-semibold ${
                      appointment.status === 'Cancelled'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-teal-700 dark:text-teal-400'
                    }`}
                  >
                    {appointment.status}
                  </dd>
                </div>
              </dl>

              {appointment.canCancel ? (
                <div className="space-y-3">
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Cancelling this appointment immediately reopens the time slot for other patients.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={cancelling}
                      onClick={handleConfirmCancel}
                      className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white transition-colors cursor-pointer"
                    >
                      {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
                    </button>
                    <button
                      type="button"
                      onClick={onGoHome}
                      className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      Keep Appointment
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {!cancelledSuccess && (
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      This appointment can no longer be cancelled online (it is either in the past
                      or marked as {appointment.status.toLowerCase()}).
                    </p>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        onGoHome();
                        onOpenBooking();
                      }}
                      className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition-colors cursor-pointer"
                    >
                      Book New Appointment
                    </button>
                    <a
                      href={CLINIC_INFO.phoneHref}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Phone className="w-4 h-4" />
                      Call {CLINIC_INFO.phoneDisplay}
                    </a>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
};
