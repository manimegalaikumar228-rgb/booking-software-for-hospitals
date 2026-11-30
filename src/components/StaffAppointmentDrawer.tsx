import React, { useEffect, useState } from 'react';
import { AlertCircle, Trash2, X } from 'lucide-react';
import { DOCTORS } from '../data/clinicData';
import type {
  Appointment,
  AppointmentStatus,
  ConsultationType,
  DoctorName,
  EditBookingPayload,
  PatientStatus,
} from '../types';
import {
  buildISTIso,
  format24To12,
  formatISTDateTime,
  getDoctorSlotTimes24,
  getISTDateString,
  getISTWeekdayIndex,
} from '../utils/istTime';

interface StaffAppointmentDrawerProps {
  open: boolean;
  mode: 'add' | 'edit';
  appointment: Appointment | null;
  onClose: () => void;
  onSaveAdd: (payload: {
    doctor: DoctorName;
    startISO: string;
    patientName: string;
    phone: string;
    area: string;
    consultationType: ConsultationType;
    patientStatus: PatientStatus;
    symptoms: string;
    consent: boolean;
  }) => Promise<void>;
  onSaveEdit: (payload: EditBookingPayload) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const ALL_STATUSES: AppointmentStatus[] = [
  'Scheduled',
  'Confirmed',
  'Completed',
  'No-Show',
  'Cancelled',
];

function extractISTTime24(iso: string): string {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '10:00';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const h = parts.find((p) => p.type === 'hour')?.value || '10';
  const m = parts.find((p) => p.type === 'minute')?.value || '00';
  return `${h}:${m}`;
}

export const StaffAppointmentDrawer: React.FC<StaffAppointmentDrawerProps> = ({
  open,
  mode,
  appointment,
  onClose,
  onSaveAdd,
  onSaveEdit,
  onDelete,
}) => {
  const [doctor, setDoctor] = useState<DoctorName>('Dr. M. Prem Kumar');
  const [dateStr, setDateStr] = useState(getISTDateString());
  const [time24, setTime24] = useState('10:00');
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');
  const [consultationType, setConsultationType] = useState<ConsultationType>('In-Person');
  const [patientStatus, setPatientStatus] = useState<PatientStatus>('New');
  const [symptoms, setSymptoms] = useState('');
  const [status, setStatus] = useState<AppointmentStatus>('Scheduled');
  const [diagnosis, setDiagnosis] = useState('');
  const [sessionNotes, setSessionNotes] = useState('');
  const [prescription, setPrescription] = useState('');
  const [followUpAdvice, setFollowUpAdvice] = useState('');

  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setConfirmDelete(false);

    if (mode === 'edit' && appointment) {
      setDoctor(appointment.Doctor);
      setDateStr(getISTDateString(new Date(appointment.StartISO)));
      setTime24(extractISTTime24(appointment.StartISO));
      setPatientName(String(appointment.PatientName ?? ''));
      const rawPhone = String(appointment.Phone ?? '').replace(/\D/g, '');
      setPhone(rawPhone.length === 12 && rawPhone.startsWith('91') ? rawPhone.slice(2) : rawPhone);
      setArea(String(appointment.Area ?? ''));
      setConsultationType(appointment.ConsultationType);
      setPatientStatus(appointment.PatientStatus);
      setSymptoms(String(appointment.Symptoms ?? ''));
      setStatus(appointment.Status);
      setDiagnosis(String(appointment.Diagnosis ?? ''));
      setSessionNotes(String(appointment.SessionNotes ?? ''));
      setPrescription(String(appointment.Prescription ?? ''));
      setFollowUpAdvice(String(appointment.FollowUpAdvice ?? ''));
    } else {
      const today = getISTDateString();
      setDoctor('Dr. M. Prem Kumar');
      setDateStr(today);
      setTime24('18:30');
      setPatientName('');
      setPhone('');
      setArea('Madipakkam');
      setConsultationType('In-Person');
      setPatientStatus('New');
      setSymptoms('');
      setStatus('Scheduled');
      setDiagnosis('');
      setSessionNotes('');
      setPrescription('');
      setFollowUpAdvice('');
    }
  }, [open, mode, appointment]);

  if (!open) return null;

  const weekdayIndex = getISTWeekdayIndex(dateStr);
  const suggestedSlots = getDoctorSlotTimes24(doctor, weekdayIndex);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!patientName.trim() || !phone.trim() || !area.trim()) {
      setError('Patient name, mobile number, and area are required.');
      return;
    }

    const startISO = buildISTIso(dateStr, time24);
    setSaving(true);
    try {
      if (mode === 'add') {
        await onSaveAdd({
          doctor,
          startISO,
          patientName: patientName.trim(),
          phone: phone.trim(),
          area: area.trim(),
          consultationType,
          patientStatus,
          symptoms: symptoms.trim(),
          consent: true,
        });
      } else if (appointment) {
        await onSaveEdit({
          id: appointment.ID,
          doctor,
          startISO,
          patientName: patientName.trim(),
          phone: phone.trim(),
          area: area.trim(),
          consultationType,
          patientStatus,
          symptoms: symptoms.trim(),
          status,
          diagnosis: diagnosis.trim(),
          sessionNotes: sessionNotes.trim(),
          prescription: prescription.trim(),
          followUpAdvice: followUpAdvice.trim(),
        });
      }
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save appointment.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!appointment) return;
    setSaving(true);
    setError(null);
    try {
      await onDelete(appointment.ID);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to delete appointment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
    >
      <div className="w-full max-w-lg h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 id="drawer-title" className="text-lg font-bold text-slate-900 dark:text-white">
              {mode === 'add' ? 'Add Appointment' : `Edit ${appointment?.ID}`}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All times are saved in IST (+05:30)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Doctor
            </label>
            <select
              value={doctor}
              onChange={(e) => setDoctor(e.target.value as DoctorName)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {DOCTORS.map((d) => (
                <option key={d.name} value={d.name}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date (IST)
              </label>
              <input
                type="date"
                required
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Start Time (IST)
              </label>
              <input
                type="time"
                required
                value={time24}
                onChange={(e) => setTime24(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {suggestedSlots.length > 0 && (
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
                Standard slots for {doctor} on this day:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {suggestedSlots.map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setTime24(slot)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border tabular-nums cursor-pointer transition-colors ${
                      time24 === slot
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-teal-500'
                    }`}
                  >
                    {format24To12(slot)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Patient Name *
            </label>
            <input
              type="text"
              required
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="Full name"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Mobile (10 digits) *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 12))}
                placeholder="9840012345"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Area *
              </label>
              <input
                type="text"
                required
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="Madipakkam"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Visit Type
              </label>
              <select
                value={consultationType}
                onChange={(e) => setConsultationType(e.target.value as ConsultationType)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="In-Person">In-Person</option>
                <option value="WhatsApp Video">WhatsApp Video</option>
                <option value="Phone Call">Phone Call</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Patient Status
              </label>
              <select
                value={patientStatus}
                onChange={(e) => setPatientStatus(e.target.value as PatientStatus)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                <option value="New">New</option>
                <option value="Returning">Returning</option>
              </select>
            </div>
          </div>

          {mode === 'edit' && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Booking Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {ALL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Patient Symptoms (at booking)
            </label>
            <textarea
              rows={2}
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              placeholder="Optional symptoms or front-desk note..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            />
          </div>

          {mode === 'edit' && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Doctor Session Notes
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Saved for future reference and indexed in the Log Book when Completed
                  </p>
                </div>
                {appointment?.NotesUpdatedAt && (
                  <span className="text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
                    Updated {formatISTDateTime(appointment.NotesUpdatedAt)}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Diagnosis / Clinical Issue
                </label>
                <input
                  type="text"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  placeholder="Primary clinical diagnosis or issue..."
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Session Notes &amp; Procedures
                </label>
                <textarea
                  rows={3}
                  value={sessionNotes}
                  onChange={(e) => setSessionNotes(e.target.value)}
                  placeholder="Examination findings, procedures performed, observations..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Prescription / Medication Notes
                </label>
                <textarea
                  rows={2}
                  value={prescription}
                  onChange={(e) => setPrescription(e.target.value)}
                  placeholder="Medicines, dosage, and course duration..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Follow-up &amp; Care Advice
                </label>
                <textarea
                  rows={2}
                  value={followUpAdvice}
                  onChange={(e) => setFollowUpAdvice(e.target.value)}
                  placeholder="Next visit guidance and home care instructions..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            {mode === 'edit' && appointment ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDelete}
                    className="px-3 py-2 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-400 cursor-pointer"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Booking
                </button>
              )
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="px-4 h-10 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 h-10 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white cursor-pointer"
              >
                {saving ? 'Saving...' : mode === 'add' ? 'Create Booking' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
