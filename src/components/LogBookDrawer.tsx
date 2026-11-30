import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Edit3,
  History,
  MessageCircle,
  Phone,
  X,
} from 'lucide-react';
import type { Appointment, SaveClinicalNotesPayload } from '../types';
import {
  formatISTDateOnly,
  formatISTDateTime,
  formatISTTimeOnly,
  formatPhoneDisplay,
} from '../utils/istTime';

interface LogBookDrawerProps {
  open: boolean;
  initialView: 'notes' | 'history';
  appointment: Appointment | null;
  patientHistory: Appointment[];
  onClose: () => void;
  onSaveNotes: (payload: SaveClinicalNotesPayload) => Promise<void>;
}

export function hasClinicalNotes(appt: Appointment): boolean {
  return Boolean(
    (appt.Diagnosis && appt.Diagnosis.trim()) ||
      (appt.SessionNotes && appt.SessionNotes.trim()) ||
      (appt.Prescription && appt.Prescription.trim()) ||
      (appt.FollowUpAdvice && appt.FollowUpAdvice.trim())
  );
}

export const LogBookDrawer: React.FC<LogBookDrawerProps> = ({
  open,
  initialView,
  appointment,
  patientHistory,
  onClose,
  onSaveNotes,
}) => {
  const [view, setView] = useState<'notes' | 'history'>(initialView);
  const [activeVisitId, setActiveVisitId] = useState<string>('');
  const [diagnosis, setDiagnosis] = useState('');
  const [sessionNotes, setSessionNotes] = useState('');
  const [prescription, setPrescription] = useState('');
  const [followUpAdvice, setFollowUpAdvice] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const activeVisit =
    patientHistory.find((v) => v.ID === activeVisitId) ||
    (appointment && appointment.ID === activeVisitId ? appointment : appointment);

  useEffect(() => {
    if (!open || !appointment) return;
    setView(initialView);
    setActiveVisitId(appointment.ID);
    setError(null);
    setSavedNotice(false);
  }, [open, initialView, appointment?.ID]);

  useEffect(() => {
    if (!open || !activeVisit) return;
    setDiagnosis(String(activeVisit.Diagnosis ?? ''));
    setSessionNotes(String(activeVisit.SessionNotes ?? ''));
    setPrescription(String(activeVisit.Prescription ?? ''));
    setFollowUpAdvice(String(activeVisit.FollowUpAdvice ?? ''));
    setError(null);
  }, [open, activeVisit?.ID, activeVisit?.NotesUpdatedAt]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || !appointment || !activeVisit) return null;

  const cleanPhoneDigits = String(activeVisit.Phone ?? '').replace(/\D/g, '');
  const completedHistoryCount = patientHistory.length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      await onSaveNotes({
        id: activeVisit.ID,
        diagnosis: diagnosis.trim(),
        sessionNotes: sessionNotes.trim(),
        prescription: prescription.trim(),
        followUpAdvice: followUpAdvice.trim(),
      });
      setSavedNotice(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save clinical notes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logbook-drawer-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div className="relative z-10 w-full max-w-2xl h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2
                id="logbook-drawer-title"
                className="text-lg font-bold text-slate-900 dark:text-white truncate"
              >
                {activeVisit.PatientName}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <a
                  href={`tel:+${cleanPhoneDigits}`}
                  className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5" />
                  {formatPhoneDisplay(String(activeVisit.Phone ?? ''))}
                </a>
                <span aria-hidden="true">·</span>
                <span>{activeVisit.Area}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {completedHistoryCount}{' '}
                  {completedHistoryCount === 1 ? 'completed visit' : 'completed visits'}
                </span>
                <span aria-hidden="true">·</span>
                <a
                  href={activeVisit.WhatsAppLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-400 hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  WhatsApp
                </a>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close clinical notes drawer"
              className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Drawer View Switcher */}
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setView('notes');
                setSavedNotice(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 h-8 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'notes'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              Session Notes ({activeVisit.ID})
            </button>
            <button
              type="button"
              onClick={() => {
                setView('history');
                setSavedNotice(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3 h-8 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                view === 'history'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              Patient History ({completedHistoryCount})
            </button>
          </div>
        </div>

        {/* VIEW 1: STRUCTURED CLINICAL NOTES EDITOR */}
        {view === 'notes' && (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
            {/* Selected Visit Context */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                  {formatISTDateOnly(activeVisit.StartISO)} · {formatISTTimeOnly(activeVisit.StartISO)}{' '}
                  IST
                </span>
                <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeVisit.ID} · {activeVisit.Status}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {activeVisit.Doctor} · {activeVisit.ConsultationType} · {activeVisit.PatientStatus}{' '}
                patient
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200/80 dark:border-slate-800">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Reported symptoms:{' '}
                </span>
                {activeVisit.Symptoms || 'No symptoms recorded at booking'}
              </p>
              {activeVisit.NotesUpdatedAt && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
                  Last notes update: {formatISTDateTime(activeVisit.NotesUpdatedAt)} IST
                </p>
              )}
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="clinical-diagnosis"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Diagnosis / Clinical Issue
                </label>
                <input
                  id="clinical-diagnosis"
                  type="text"
                  value={diagnosis}
                  onChange={(e) => {
                    setDiagnosis(e.target.value);
                    setSavedNotice(false);
                  }}
                  placeholder="e.g. Acute maxillary sinusitis, Dental caries #46, Impacted ear wax"
                  className="w-full h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label
                  htmlFor="clinical-session-notes"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Session Notes &amp; Procedures
                </label>
                <textarea
                  id="clinical-session-notes"
                  rows={4}
                  value={sessionNotes}
                  onChange={(e) => {
                    setSessionNotes(e.target.value);
                    setSavedNotice(false);
                  }}
                  placeholder="Examination findings, procedures performed, tooth/ear/throat observations..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 leading-relaxed"
                />
              </div>

              <div>
                <label
                  htmlFor="clinical-prescription"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Prescription / Medication Notes
                </label>
                <textarea
                  id="clinical-prescription"
                  rows={3}
                  value={prescription}
                  onChange={(e) => {
                    setPrescription(e.target.value);
                    setSavedNotice(false);
                  }}
                  placeholder="Medications, dosage, frequency, and duration..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 leading-relaxed"
                />
              </div>

              <div>
                <label
                  htmlFor="clinical-followup"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Follow-up &amp; Care Advice
                </label>
                <textarea
                  id="clinical-followup"
                  rows={2}
                  value={followUpAdvice}
                  onChange={(e) => {
                    setFollowUpAdvice(e.target.value);
                    setSavedNotice(false);
                  }}
                  placeholder="Next review date, home care advice, red-flag precautions..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 leading-relaxed"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {savedNotice && !error && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-2 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Clinical notes saved for {activeVisit.ID}.</span>
              </div>
            )}

            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setView('history')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                View all visits ({completedHistoryCount})
              </button>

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
                  disabled={saving}
                  className="px-5 h-10 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white transition-colors cursor-pointer"
                >
                  {saving ? 'Saving notes...' : 'Save Clinical Notes'}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* VIEW 2: CHRONOLOGICAL PATIENT HISTORY TIMELINE */}
        {view === 'history' && (
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing all completed consultations matched by phone number (newest first).
              </p>
            </div>

            {patientHistory.length === 0 ? (
              <div className="p-8 rounded-xl border border-slate-200 dark:border-slate-800 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  No completed visits recorded yet
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Completed visits for this patient will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {patientHistory.map((visit) => {
                  const documented = hasClinicalNotes(visit);
                  const isSelected = visit.ID === activeVisit.ID;
                  return (
                    <article
                      key={visit.ID}
                      className={`rounded-xl border p-4 sm:p-5 space-y-3 ${
                        isSelected
                          ? 'border-teal-500/70 bg-teal-50/30 dark:bg-teal-950/20'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                              {formatISTDateOnly(visit.StartISO)}
                            </span>
                            <span className="text-xs font-medium text-teal-700 dark:text-teal-400 tabular-nums">
                              {formatISTTimeOnly(visit.StartISO)} IST
                            </span>
                            <span className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                              · {visit.ID}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {visit.Doctor} · {visit.ConsultationType}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setActiveVisitId(visit.ID);
                            setView('notes');
                            setSavedNotice(false);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 h-8 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {documented ? 'Edit Notes' : 'Add Notes'}
                        </button>
                      </div>

                      <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5 text-xs">
                        <div>
                          <span className="font-semibold text-slate-700 dark:text-slate-300">
                            Reported Symptoms:{' '}
                          </span>
                          <span className="text-slate-600 dark:text-slate-400">
                            {visit.Symptoms || 'None noted'}
                          </span>
                        </div>

                        {documented ? (
                          <div className="space-y-2.5 pt-1">
                            {visit.Diagnosis && (
                              <div>
                                <p className="font-semibold text-slate-800 dark:text-slate-200">
                                  Diagnosis / Issue
                                </p>
                                <p className="mt-0.5 text-slate-700 dark:text-slate-300 leading-relaxed">
                                  {visit.Diagnosis}
                                </p>
                              </div>
                            )}

                            {visit.SessionNotes && (
                              <div>
                                <p className="font-semibold text-slate-800 dark:text-slate-200">
                                  Session Notes
                                </p>
                                <p className="mt-0.5 text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                                  {visit.SessionNotes}
                                </p>
                              </div>
                            )}

                            {visit.Prescription && (
                              <div>
                                <p className="font-semibold text-slate-800 dark:text-slate-200">
                                  Prescription / Medication
                                </p>
                                <p className="mt-0.5 text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                                  {visit.Prescription}
                                </p>
                              </div>
                            )}

                            {visit.FollowUpAdvice && (
                              <div>
                                <p className="font-semibold text-slate-800 dark:text-slate-200">
                                  Follow-up &amp; Advice
                                </p>
                                <p className="mt-0.5 text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                                  {visit.FollowUpAdvice}
                                </p>
                              </div>
                            )}

                            {visit.NotesUpdatedAt && (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums pt-1">
                                Updated {formatISTDateTime(visit.NotesUpdatedAt)} IST
                              </p>
                            )}
                          </div>
                        ) : (
                          <p className="text-amber-700 dark:text-amber-400 font-medium">
                            Clinical notes pending for this visit.
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
