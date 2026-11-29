import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Phone,
  Stethoscope,
  Video,
  Building2,
  X,
} from 'lucide-react';
import { CLINIC_INFO, DOCTORS } from '../data/clinicData';
import { createBooking, fetchPublicSlots } from '../services/clinicApi';
import type {
  BookingConfirmation,
  ConsultationType,
  DoctorName,
  PatientStatus,
  PublicAvailability,
} from '../types';
import {
  getAvailableSlotsForDate,
  getDayClosureNote,
  getNext14ISTDays,
} from '../utils/istTime';

interface BookingModalProps {
  open: boolean;
  initialDoctor?: DoctorName;
  onClose: () => void;
  onOpenPrivacy: () => void;
  onOpenCancelCode: (code: string) => void;
}

const CONSULTATION_MODES: Array<{
  value: ConsultationType;
  label: string;
  hint: string;
  icon: React.FC<{ className?: string }>;
}> = [
  {
    value: 'In-Person',
    label: 'In-Person',
    hint: 'Visit clinic in Madipakkam',
    icon: Building2,
  },
  {
    value: 'WhatsApp Video',
    label: 'WhatsApp Video',
    hint: 'Video consult from home',
    icon: Video,
  },
  {
    value: 'Phone Call',
    label: 'Phone Call',
    hint: 'Voice consult on mobile',
    icon: Phone,
  },
];

export const BookingModal: React.FC<BookingModalProps> = ({
  open,
  initialDoctor,
  onClose,
  onOpenPrivacy,
  onOpenCancelCode,
}) => {
  const [doctor, setDoctor] = useState<DoctorName>(initialDoctor || 'Dr. M. Prem Kumar');
  const [consultationType, setConsultationType] = useState<ConsultationType>('In-Person');
  const [availability, setAvailability] = useState<PublicAvailability>({
    bookedSlots: [],
    closures: [],
  });
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  const days = useMemo(() => getNext14ISTDays(), [open]);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [selectedStartISO, setSelectedStartISO] = useState<string>('');

  // Patient form state
  const [patientName, setPatientName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');
  const [patientStatus, setPatientStatus] = useState<PatientStatus>('New');
  const [symptoms, setSymptoms] = useState('');
  const [consent, setConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Sync initial doctor when modal opens
  useEffect(() => {
    if (!open) return;
    if (initialDoctor) setDoctor(initialDoctor);
    setConfirmation(null);
    setSubmitError(null);
    setCopiedLink(false);
  }, [open, initialDoctor]);

  // Fetch public availability whenever modal opens
  const loadAvailability = async () => {
    setLoadingSlots(true);
    setSlotsError(null);
    try {
      const data = await fetchPublicSlots();
      setAvailability(data);
    } catch (err: unknown) {
      setSlotsError(
        err instanceof Error ? err.message : 'Unable to load available slots right now.'
      );
    } finally {
      setLoadingSlots(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadAvailability();
    }
  }, [open]);

  // Pick first available date automatically when doctor or availability changes
  useEffect(() => {
    if (!open) return;
    const currentDayObj = days.find((d) => d.dateStr === selectedDate);
    if (currentDayObj && !currentDayObj.isSunday) {
      const check = getAvailableSlotsForDate(
        doctor,
        currentDayObj.dateStr,
        availability.bookedSlots,
        availability.closures
      );
      if (check.slots.length > 0) {
        if (!check.slots.some((s) => s.startISO === selectedStartISO)) {
          setSelectedStartISO(check.slots[0].startISO);
        }
        return;
      }
    }

    const firstOpen = days.find((d) => {
      if (d.isSunday) return false;
      const check = getAvailableSlotsForDate(
        doctor,
        d.dateStr,
        availability.bookedSlots,
        availability.closures
      );
      return check.slots.length > 0;
    });

    if (firstOpen) {
      setSelectedDate(firstOpen.dateStr);
      const check = getAvailableSlotsForDate(
        doctor,
        firstOpen.dateStr,
        availability.bookedSlots,
        availability.closures
      );
      setSelectedStartISO(check.slots[0]?.startISO || '');
    } else {
      const firstNonSun = days.find((d) => !d.isSunday) || days[0];
      setSelectedDate(firstNonSun?.dateStr || '');
      setSelectedStartISO('');
    }
  }, [open, doctor, availability, days]);

  const activeDaySlots = useMemo(() => {
    if (!selectedDate) return { slots: [], closedReason: null };
    return getAvailableSlotsForDate(
      doctor,
      selectedDate,
      availability.bookedSlots,
      availability.closures
    );
  }, [doctor, selectedDate, availability]);

  const handleSelectDate = (dateStr: string) => {
    setSelectedDate(dateStr);
    const next = getAvailableSlotsForDate(
      doctor,
      dateStr,
      availability.bookedSlots,
      availability.closures
    );
    setSelectedStartISO(next.slots[0]?.startISO || '');
    setSubmitError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!selectedStartISO) {
      setSubmitError('Please select an available date and time slot.');
      return;
    }

    const cleanDigits = phone.replace(/\D/g, '');
    const normalized10 =
      cleanDigits.length === 12 && cleanDigits.startsWith('91')
        ? cleanDigits.slice(2)
        : cleanDigits;

    if (!patientName.trim()) {
      setSubmitError('Please enter the patient name.');
      return;
    }
    if (normalized10.length !== 10) {
      setSubmitError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!area.trim()) {
      setSubmitError('Please enter your area or locality (for example, Madipakkam).');
      return;
    }
    if (!consent) {
      setSubmitError('Please provide DPDP privacy consent to complete your booking.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await createBooking({
        doctor,
        startISO: selectedStartISO,
        patientName: patientName.trim(),
        phone: normalized10,
        area: area.trim(),
        consultationType,
        patientStatus,
        symptoms: symptoms.trim(),
        consent,
      });
      setConfirmation(result);
      // Reset form fields for next booking
      setPatientName('');
      setPhone('');
      setArea('');
      setSymptoms('');
      setConsent(false);
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to book this slot. Please try again.'
      );
      // Refresh slots in case of race-condition conflict
      loadAvailability();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCancelLink = async () => {
    if (!confirmation) return;
    try {
      await navigator.clipboard.writeText(confirmation.cancelUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  if (!open) return null;

  const selectedDocProfile = DOCTORS.find((d) => d.name === doctor) || DOCTORS[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div>
            <h2
              id="booking-modal-title"
              className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white"
            >
              {confirmation ? 'Appointment Confirmed' : 'Book an Appointment'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              All times shown in Indian Standard Time (IST) - No upfront online payment required
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking window"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto flex-1 px-5 sm:px-6 py-5">
          {confirmation ? (
            <div className="max-w-xl mx-auto py-4 space-y-6">
              <div className="flex items-start gap-3.5 p-4 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/70">
                <CheckCircle2 className="w-6 h-6 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Your slot is reserved
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
                    {confirmation.doctor} has received your booking details. Payment is accepted
                    offline at the clinic or via UPI after your consultation.
                  </p>
                </div>
              </div>

              <dl className="divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800 text-sm">
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Booking ID</dt>
                  <dd className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                    {confirmation.id}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Doctor</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white text-right">
                    {confirmation.doctor}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Date &amp; Time (IST)</dt>
                  <dd className="font-semibold text-teal-700 dark:text-teal-400 text-right tabular-nums">
                    {confirmation.istFormatted} IST
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Consultation Mode</dt>
                  <dd className="font-medium text-slate-900 dark:text-white">
                    {confirmation.consultationType}
                  </dd>
                </div>
                <div className="py-3 flex justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400">Clinic Reception</dt>
                  <dd>
                    <a
                      href={CLINIC_INFO.phoneHref}
                      className="inline-flex items-center gap-1.5 font-semibold text-teal-700 dark:text-teal-400 hover:underline tabular-nums"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      {CLINIC_INFO.phoneDisplay}
                    </a>
                  </dd>
                </div>
              </dl>

              {/* Private self-service cancel link */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Private Cancellation Link (save for your records)
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Need to cancel later? Use this private link or call {CLINIC_INFO.phoneDisplay}.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <code className="flex-1 px-3 py-2 text-xs font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-700 dark:text-slate-300 truncate">
                    {confirmation.cancelUrl}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyCancelLink}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy Link
                      </>
                    )}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenCancelCode(confirmation.cancelCode);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  View cancellation page
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>

              <div className="flex flex-wrap justify-end gap-3 pt-2">
                <a
                  href={CLINIC_INFO.phoneHref}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  Call Clinic
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Doctor, Consultation Mode, 14-day Date & Slot Picker */}
              <div className="lg:col-span-7 space-y-6">
                {/* 1. Doctor Selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    1. Select Specialist
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {DOCTORS.map((doc) => {
                      const active = doctor === doc.name;
                      return (
                        <button
                          key={doc.name}
                          type="button"
                          onClick={() => {
                            setDoctor(doc.name);
                            setSubmitError(null);
                          }}
                          className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'border-teal-600 dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/40'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-900'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-8 h-8 rounded-md text-xs font-bold inline-flex items-center justify-center shrink-0 ${
                                active
                                  ? 'bg-teal-600 text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                              }`}
                            >
                              {doc.initials}
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                {doc.name}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {doc.specialty}
                              </p>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    Hours: {selectedDocProfile.timingsSummary}
                  </p>
                </div>

                {/* 2. Consultation Type */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                    2. Consultation Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {CONSULTATION_MODES.map((mode) => {
                      const Icon = mode.icon;
                      const active = consultationType === mode.value;
                      return (
                        <button
                          key={mode.value}
                          type="button"
                          onClick={() => setConsultationType(mode.value)}
                          className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-teal-600 dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/40 text-teal-900 dark:text-teal-100'
                              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <Icon
                            className={`w-4 h-4 mb-1 ${
                              active ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400'
                            }`}
                          />
                          <div className="text-xs font-semibold whitespace-nowrap truncate">
                            {mode.label}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. 14-Day IST Date Picker */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      3. Choose Date (Next 14 Days - IST)
                    </label>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Sundays closed
                    </span>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                    {days.map((day) => {
                      const closureNote = getDayClosureNote(
                        doctor,
                        day.dateStr,
                        availability.closures
                      );
                      const disabled = day.isSunday || Boolean(closureNote);
                      const isSelected = selectedDate === day.dateStr;

                      return (
                        <button
                          key={day.dateStr}
                          type="button"
                          disabled={disabled}
                          onClick={() => handleSelectDate(day.dateStr)}
                          title={
                            day.isSunday
                              ? 'Sunday - Clinic Closed'
                              : closureNote
                                ? `Closed: ${closureNote}`
                                : `${day.weekdayLong}, ${day.dayNum} ${day.monthShort}`
                          }
                          className={`py-2 px-1 rounded-lg border text-center transition-colors ${
                            disabled
                              ? 'border-slate-100 dark:border-slate-800/60 bg-slate-50 dark:bg-slate-950/40 text-slate-400 dark:text-slate-600 cursor-not-allowed'
                              : isSelected
                                ? 'border-teal-600 bg-teal-600 text-white cursor-pointer'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-teal-500 text-slate-800 dark:text-slate-200 cursor-pointer'
                          }`}
                        >
                          <div
                            className={`text-[11px] font-medium ${
                              isSelected
                                ? 'text-teal-100'
                                : disabled
                                  ? 'text-slate-400 dark:text-slate-600'
                                  : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {day.isToday ? 'Today' : day.weekdayShort}
                          </div>
                          <div className="text-sm font-bold tabular-nums leading-tight mt-0.5">
                            {day.dayNum}
                          </div>
                          <div
                            className={`text-[10px] leading-tight mt-0.5 ${
                              isSelected
                                ? 'text-teal-100'
                                : disabled
                                  ? 'text-slate-400 dark:text-slate-600'
                                  : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {disabled ? 'Closed' : day.monthShort}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Available Time Slots (IST) */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      4. Select Time Slot (35-min consultation, IST)
                    </label>
                  </div>

                  {loadingSlots ? (
                    <div className="grid grid-cols-3 gap-2">
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <div
                          key={n}
                          className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
                        />
                      ))}
                    </div>
                  ) : slotsError ? (
                    <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-3">
                      <span>{slotsError}</span>
                      <button
                        type="button"
                        onClick={loadAvailability}
                        className="font-semibold underline shrink-0 cursor-pointer"
                      >
                        Retry
                      </button>
                    </div>
                  ) : activeDaySlots.slots.length === 0 ? (
                    <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-sm text-slate-600 dark:text-slate-400">
                      {activeDaySlots.closedReason ||
                        'No remaining open slots on this date. Please pick another day.'}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {activeDaySlots.slots.map((slot) => {
                        const active = selectedStartISO === slot.startISO;
                        return (
                          <button
                            key={slot.startISO}
                            type="button"
                            onClick={() => setSelectedStartISO(slot.startISO)}
                            className={`h-11 px-3 rounded-lg border text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                              active
                                ? 'border-teal-600 bg-teal-600 text-white'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-teal-500'
                            }`}
                          >
                            {slot.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Patient Details & DPDP Consent */}
              <div className="lg:col-span-5 lg:border-l lg:border-slate-200 lg:dark:border-slate-800 lg:pl-6 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <Stethoscope className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  5. Patient Details
                </div>

                <div>
                  <label
                    htmlFor="booking-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Patient Full Name *
                  </label>
                  <input
                    id="booking-name"
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="e.g. Anitha Balaji"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="booking-phone"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      10-Digit Mobile *
                    </label>
                    <div className="flex">
                      <span className="inline-flex items-center px-2.5 h-10 rounded-l-lg border border-r-0 border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                        +91
                      </span>
                      <input
                        id="booking-phone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        value={phone}
                        onChange={(e) =>
                          setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                        }
                        placeholder="9840012345"
                        className="w-full h-10 px-3 rounded-r-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="booking-area"
                      className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      Area / Locality *
                    </label>
                    <input
                      id="booking-area"
                      type="text"
                      required
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder="e.g. Madipakkam"
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Patient Status *
                  </span>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    {(['New', 'Returning'] as PatientStatus[]).map((statusOption) => (
                      <button
                        key={statusOption}
                        type="button"
                        onClick={() => setPatientStatus(statusOption)}
                        className={`h-8 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          patientStatus === statusOption
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {statusOption} Patient
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="booking-symptoms"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Symptoms or Reason for Visit (Optional)
                  </label>
                  <textarea
                    id="booking-symptoms"
                    rows={2}
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    placeholder="Briefly describe tooth pain, ear discomfort, sinus issues, or follow-up need..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consent}
                    onChange={(e) => setConsent(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 dark:border-slate-600 text-teal-600 focus:ring-teal-500"
                  />
                  <span>
                    I consent to {CLINIC_INFO.name} using my details solely for appointment
                    scheduling and doctor follow-up under the{' '}
                    <button
                      type="button"
                      onClick={onOpenPrivacy}
                      className="font-semibold text-teal-700 dark:text-teal-400 underline cursor-pointer"
                    >
                      DPDP Privacy Policy
                    </button>
                    .
                  </span>
                </label>

                {submitError && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-start gap-2 text-xs text-red-700 dark:text-red-300">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{submitError}</span>
                  </div>
                )}

                <div className="pt-1 space-y-2.5">
                  <button
                    type="submit"
                    disabled={submitting || loadingSlots || Boolean(slotsError) || !selectedStartISO}
                    className="w-full h-11 px-4 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white transition-colors cursor-pointer"
                  >
                    {submitting ? 'Confirming Appointment...' : 'Confirm Appointment'}
                  </button>
                  <p className="text-[11px] text-center text-slate-500 dark:text-slate-400">
                    No online payment required now. Pay offline at the clinic or via UPI.
                  </p>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
