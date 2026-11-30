import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CalendarOff,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Database,
  Edit3,
  ExternalLink,
  History,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Moon,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Sun,
  Trash2,
  UserX,
  X,
} from 'lucide-react';
import { DOCTORS } from '../data/clinicData';
import {
  addClosure,
  createBooking,
  deleteBooking,
  editBooking,
  fetchAdminData,
  getRuntimeConfig,
  removeClosure,
  saveClinicalNotes,
  updateBookingStatus,
} from '../services/clinicApi';
import type {
  Appointment,
  AppointmentStatus,
  Closure,
  ConsultationType,
  DoctorName,
  EditBookingPayload,
  PatientStatus,
  SaveClinicalNotesPayload,
} from '../types';
import {
  addDaysToISTDate,
  buildISTIso,
  formatISTDateOnly,
  formatISTDateTime,
  formatISTTimeOnly,
  formatPhoneDisplay,
  getClashingAppointments,
  getISTDateString,
} from '../utils/istTime';
import { BrandLogo } from './BrandLogo';
import { hasClinicalNotes, LogBookDrawer } from './LogBookDrawer';
import { StaffAppointmentDrawer } from './StaffAppointmentDrawer';
import { StaffBackendModal } from './StaffBackendModal';

interface StaffPortalProps {
  pin: string;
  initialAppointments: Appointment[];
  initialClosures: Closure[];
  isDark: boolean;
  onToggleTheme: () => void;
  onGoPublicSite: () => void;
  onSignOut: () => void;
}

type PortalTab = 'dashboard' | 'appointments' | 'logbook' | 'availability';

function normalizePhoneLookupKey(phone: string): string {
  const digits = String(phone ?? '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

const STATUS_ORDER: AppointmentStatus[] = [
  'Scheduled',
  'Confirmed',
  'Completed',
  'No-Show',
  'Cancelled',
];

function getStatusTextClass(status: AppointmentStatus): string {
  switch (status) {
    case 'Confirmed':
      return 'text-teal-700 dark:text-teal-400';
    case 'Completed':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'No-Show':
      return 'text-amber-700 dark:text-amber-400';
    case 'Cancelled':
      return 'text-red-600 dark:text-red-400';
    default:
      return 'text-slate-700 dark:text-slate-300';
  }
}

function getStatusBarClass(status: AppointmentStatus): string {
  switch (status) {
    case 'Scheduled':
      return 'bg-slate-500 dark:bg-slate-400';
    case 'Confirmed':
      return 'bg-teal-600 dark:bg-teal-400';
    case 'Completed':
      return 'bg-emerald-600 dark:bg-emerald-400';
    case 'No-Show':
      return 'bg-amber-500';
    case 'Cancelled':
      return 'bg-red-500';
  }
}

export const StaffPortal: React.FC<StaffPortalProps> = ({
  pin,
  initialAppointments,
  initialClosures,
  isDark,
  onToggleTheme,
  onGoPublicSite,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<PortalTab>('dashboard');
  const [appointments, setAppointments] = useState<Appointment[]>(initialAppointments);
  const [closures, setClosures] = useState<Closure[]>(initialClosures);
  const [refreshing, setRefreshing] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [portalError, setPortalError] = useState<string | null>(null);

  // Appointments filters
  const [doctorFilter, setDoctorFilter] = useState<'All' | DoctorName>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | AppointmentStatus>('All');
  const [dateShortcut, setDateShortcut] = useState<'all' | 'today' | 'upcoming'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Log Book lookup filters (Completed patients only)
  const [logNameQuery, setLogNameQuery] = useState('');
  const [logPhoneQuery, setLogPhoneQuery] = useState('');
  const [logIssueQuery, setLogIssueQuery] = useState('');
  const [logVisitDate, setLogVisitDate] = useState('');
  const [logDoctorFilter, setLogDoctorFilter] = useState<'All' | DoctorName>('All');
  const [logNoteFilter, setLogNoteFilter] = useState<'all' | 'documented' | 'pending'>('all');

  // Drawers, Modals & Row Action Menu
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'add' | 'edit'>('add');
  const [editingAppt, setEditingAppt] = useState<Appointment | null>(null);
  const [notesDrawerOpen, setNotesDrawerOpen] = useState(false);
  const [notesDrawerView, setNotesDrawerView] = useState<'notes' | 'history'>('notes');
  const [notesDrawerApptId, setNotesDrawerApptId] = useState<string | null>(null);
  const [cancelConfirmAppt, setCancelConfirmAppt] = useState<Appointment | null>(null);
  const [backendModalOpen, setBackendModalOpen] = useState(false);
  const [openActionRowKey, setOpenActionRowKey] = useState<string | null>(null);

  useEffect(() => {
    if (!openActionRowKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenActionRowKey(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openActionRowKey]);

  // Availability Closure Form
  const todayIST = getISTDateString();
  const [closureDoctor, setClosureDoctor] = useState<DoctorName | ''>('');
  const [closureAllDay, setClosureAllDay] = useState(true);
  const [closureDate, setClosureDate] = useState(addDaysToISTDate(todayIST, 1));
  const [closureEndDate, setClosureEndDate] = useState(addDaysToISTDate(todayIST, 1));
  const [closureStartTime, setClosureStartTime] = useState('10:00');
  const [closureEndTime, setClosureEndTime] = useState('12:30');
  const [closureReason, setClosureReason] = useState('');
  const [savingClosure, setSavingClosure] = useState(false);

  const cfg = getRuntimeConfig();

  // Keep local state in sync if parent App.tsx passes updated initial props
  useEffect(() => {
    console.log('[StaffPortal] initialAppointments prop received:', {
      propCount: Array.isArray(initialAppointments) ? initialAppointments.length : 'invalid',
      closureCount: Array.isArray(initialClosures) ? initialClosures.length : 'invalid',
      mode: cfg.mode,
    });
    setAppointments(Array.isArray(initialAppointments) ? initialAppointments : []);
    setClosures(Array.isArray(initialClosures) ? initialClosures : []);
  }, [initialAppointments, initialClosures]);

  const reloadData = async () => {
    setRefreshing(true);
    setPortalError(null);
    try {
      const data = await fetchAdminData(pin);
      console.log('[StaffPortal] reloadData fetched:', {
        appointmentCount: data.appointments.length,
        closureCount: data.closures.length,
      });
      setAppointments(data.appointments);
      setClosures(data.closures);
    } catch (err: unknown) {
      console.error('[StaffPortal] reloadData failed:', err);
      setPortalError(err instanceof Error ? err.message : 'Unable to refresh clinic data.');
    } finally {
      setRefreshing(false);
    }
  };

  /* ============================================================================
   * DASHBOARD KPIs & LISTS
   * ============================================================================ */

  const dashboardStats = useMemo(() => {
    const nowMs = Date.now();
    const todayStr = getISTDateString();
    const weekEndStr = addDaysToISTDate(todayStr, 6);
    const thirtyDaysAgoMs = nowMs - 30 * 24 * 60 * 60 * 1000;

    let scheduledToCome = 0;
    let visitsToday = 0;
    let visitsThisWeek = 0;
    let completed30d = 0;
    let resolved30d = 0;
    let noShowOrCancelled30d = 0;

    const byDoctor: Record<DoctorName, number> = {
      'Dr. M. Prem Kumar': 0,
      'Dr. Ramya C.V.': 0,
    };

    const byStatus: Record<AppointmentStatus, number> = {
      Scheduled: 0,
      Confirmed: 0,
      Completed: 0,
      'No-Show': 0,
      Cancelled: 0,
    };

    for (const appt of appointments) {
      const startMs = new Date(appt.StartISO).getTime();
      const apptDateStr = isNaN(startMs) ? '' : getISTDateString(new Date(startMs));

      if (byDoctor[appt.Doctor] !== undefined) {
        byDoctor[appt.Doctor]++;
      }
      if (byStatus[appt.Status] !== undefined) {
        byStatus[appt.Status]++;
      }

      if (
        (appt.Status === 'Scheduled' || appt.Status === 'Confirmed') &&
        !isNaN(startMs) &&
        startMs >= nowMs - 35 * 60 * 1000
      ) {
        scheduledToCome++;
      }

      if (apptDateStr === todayStr && appt.Status !== 'Cancelled') {
        visitsToday++;
      }

      if (
        apptDateStr >= todayStr &&
        apptDateStr <= weekEndStr &&
        appt.Status !== 'Cancelled'
      ) {
        visitsThisWeek++;
      }

      if (!isNaN(startMs) && startMs >= thirtyDaysAgoMs && startMs <= nowMs + 24 * 3600 * 1000) {
        if (appt.Status === 'Completed') {
          completed30d++;
          resolved30d++;
        } else if (appt.Status === 'No-Show' || appt.Status === 'Cancelled') {
          noShowOrCancelled30d++;
          resolved30d++;
        }
      }
    }

    const completedShare =
      resolved30d > 0 ? Math.round((completed30d / resolved30d) * 100) : 0;

    const nextUp = appointments
      .filter((a) => {
        const ms = new Date(a.StartISO).getTime();
        return (
          (a.Status === 'Scheduled' || a.Status === 'Confirmed') &&
          !isNaN(ms) &&
          ms >= nowMs - 35 * 60 * 1000
        );
      })
      .sort((a, b) => new Date(a.StartISO).getTime() - new Date(b.StartISO).getTime())
      .slice(0, 6);

    const newest = [...appointments]
      .sort((a, b) => new Date(b.CreatedAt).getTime() - new Date(a.CreatedAt).getTime())
      .slice(0, 6);

    return {
      scheduledToCome,
      visitsToday,
      visitsThisWeek,
      completedShare,
      completed30d,
      resolved30d,
      noShowOrCancelled30d,
      byDoctor,
      byStatus,
      nextUp,
      newest,
    };
  }, [appointments]);

  /* ============================================================================
   * FILTERED APPOINTMENTS
   * ============================================================================ */

  const filteredAppointments = useMemo(() => {
    const todayStr = getISTDateString();
    const nowMs = Date.now();
    const q = searchQuery.trim().toLowerCase();

    return appointments
      .filter((appt) => {
        if (doctorFilter !== 'All' && appt.Doctor !== doctorFilter) return false;
        if (statusFilter !== 'All' && appt.Status !== statusFilter) return false;

        const startMs = new Date(appt.StartISO).getTime();
        if (dateShortcut === 'today') {
          if (isNaN(startMs) || getISTDateString(new Date(startMs)) !== todayStr) return false;
        } else if (dateShortcut === 'upcoming') {
          if (
            isNaN(startMs) ||
            startMs < nowMs - 35 * 60 * 1000 ||
            appt.Status === 'Cancelled' ||
            appt.Status === 'Completed' ||
            appt.Status === 'No-Show'
          ) {
            return false;
          }
        }

        if (q) {
          const hay = [
            appt.ID,
            appt.PatientName,
            appt.Phone,
            appt.Area,
            appt.Symptoms,
            appt.Doctor,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const msA = new Date(a.StartISO).getTime();
        const msB = new Date(b.StartISO).getTime();
        return (Number.isFinite(msB) ? msB : 0) - (Number.isFinite(msA) ? msA : 0);
      });
  }, [appointments, doctorFilter, statusFilter, dateShortcut, searchQuery]);

  useEffect(() => {
    console.log('[StaffPortal] render state:', {
      activeTab,
      totalAppointments: appointments.length,
      filteredCount: filteredAppointments.length,
      filters: { doctorFilter, statusFilter, dateShortcut, searchQuery },
    });
  }, [
    activeTab,
    appointments.length,
    filteredAppointments.length,
    doctorFilter,
    statusFilter,
    dateShortcut,
    searchQuery,
  ]);

  /* ============================================================================
   * APPOINTMENT ACTIONS
   * ============================================================================ */

  const handleStatusChange = async (appt: Appointment, nextStatus: AppointmentStatus) => {
    setActionBusyId(appt.ID);
    setPortalError(null);
    try {
      await updateBookingStatus(pin, appt.ID, nextStatus);
      setAppointments((prev) =>
        prev.map((row) => (row.ID === appt.ID ? { ...row, Status: nextStatus } : row))
      );
    } catch (err: unknown) {
      setPortalError(err instanceof Error ? err.message : 'Unable to update status.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleSaveAdd = async (payload: {
    doctor: DoctorName;
    startISO: string;
    patientName: string;
    phone: string;
    area: string;
    consultationType: ConsultationType;
    patientStatus: PatientStatus;
    symptoms: string;
    consent: boolean;
  }) => {
    await createBooking(payload);
    await reloadData();
  };

  const handleSaveEdit = async (payload: EditBookingPayload) => {
    await editBooking(pin, payload);
    await reloadData();
  };

  const handleDeleteBooking = async (id: string) => {
    await deleteBooking(pin, id);
    await reloadData();
  };

  const handleSaveClinicalNotes = async (payload: SaveClinicalNotesPayload) => {
    const { notesUpdatedAt } = await saveClinicalNotes(pin, payload);
    setAppointments((prev) =>
      prev.map((row) =>
        row.ID === payload.id
          ? {
              ...row,
              Diagnosis: payload.diagnosis.trim(),
              SessionNotes: payload.sessionNotes.trim(),
              Prescription: payload.prescription.trim(),
              FollowUpAdvice: payload.followUpAdvice.trim(),
              NotesUpdatedAt: notesUpdatedAt,
            }
          : row
      )
    );
  };

  const openClinicalDrawer = (appt: Appointment, initialView: 'notes' | 'history') => {
    setNotesDrawerApptId(appt.ID);
    setNotesDrawerView(initialView);
    setNotesDrawerOpen(true);
  };

  /* ============================================================================
   * LOG BOOK (COMPLETED APPOINTMENTS + PATIENT HISTORY MAP)
   * ============================================================================ */

  const completedAppointments = useMemo(() => {
    return appointments
      .filter((a) => a.Status === 'Completed')
      .sort((a, b) => {
        const msA = new Date(a.StartISO).getTime();
        const msB = new Date(b.StartISO).getTime();
        return (Number.isFinite(msB) ? msB : 0) - (Number.isFinite(msA) ? msA : 0);
      });
  }, [appointments]);

  const completedHistoryByPhone = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const appt of completedAppointments) {
      const key = normalizePhoneLookupKey(appt.Phone);
      if (!key) continue;
      const existing = map.get(key) || [];
      existing.push(appt);
      map.set(key, existing);
    }
    return map;
  }, [completedAppointments]);

  const logBookSummary = useMemo(() => {
    let documented = 0;
    for (const appt of completedAppointments) {
      if (hasClinicalNotes(appt)) documented++;
    }
    return {
      total: completedAppointments.length,
      documented,
      pending: completedAppointments.length - documented,
    };
  }, [completedAppointments]);

  const hasActiveLogFilters = Boolean(
    logNameQuery.trim() ||
      logPhoneQuery.trim() ||
      logIssueQuery.trim() ||
      logVisitDate ||
      logDoctorFilter !== 'All' ||
      logNoteFilter !== 'all'
  );

  const clearLogFilters = () => {
    setLogNameQuery('');
    setLogPhoneQuery('');
    setLogIssueQuery('');
    setLogVisitDate('');
    setLogDoctorFilter('All');
    setLogNoteFilter('all');
  };

  const filteredLogBook = useMemo(() => {
    const nameQ = logNameQuery.trim().toLowerCase();
    const phoneDigitsQ = logPhoneQuery.replace(/\D/g, '');
    const issueQ = logIssueQuery.trim().toLowerCase();

    return completedAppointments.filter((appt) => {
      if (logDoctorFilter !== 'All' && appt.Doctor !== logDoctorFilter) return false;

      if (logNoteFilter === 'documented' && !hasClinicalNotes(appt)) return false;
      if (logNoteFilter === 'pending' && hasClinicalNotes(appt)) return false;

      if (nameQ) {
        const nameMatch =
          String(appt.PatientName ?? '').toLowerCase().includes(nameQ) ||
          String(appt.ID ?? '').toLowerCase().includes(nameQ);
        if (!nameMatch) return false;
      }

      if (phoneDigitsQ) {
        const apptDigits = String(appt.Phone ?? '').replace(/\D/g, '');
        if (!apptDigits.includes(phoneDigitsQ)) return false;
      }

      if (issueQ) {
        const issueHay = [
          appt.Diagnosis || '',
          appt.Symptoms || '',
          appt.SessionNotes || '',
          appt.Prescription || '',
        ]
          .join(' ')
          .toLowerCase();
        if (!issueHay.includes(issueQ)) return false;
      }

      if (logVisitDate) {
        const ms = new Date(appt.StartISO).getTime();
        if (isNaN(ms) || getISTDateString(new Date(ms)) !== logVisitDate) return false;
      }

      return true;
    });
  }, [
    completedAppointments,
    logNameQuery,
    logPhoneQuery,
    logIssueQuery,
    logVisitDate,
    logDoctorFilter,
    logNoteFilter,
  ]);

  const activeNotesAppointment = useMemo(
    () => (notesDrawerApptId ? appointments.find((a) => a.ID === notesDrawerApptId) || null : null),
    [appointments, notesDrawerApptId]
  );

  const activePatientHistory = useMemo(() => {
    if (!activeNotesAppointment) return [];
    const key = normalizePhoneLookupKey(activeNotesAppointment.Phone);
    if (!key) return activeNotesAppointment.Status === 'Completed' ? [activeNotesAppointment] : [];
    return completedHistoryByPhone.get(key) || [];
  }, [activeNotesAppointment, completedHistoryByPhone]);

  /* ============================================================================
   * AVAILABILITY CLOSURES + LIVE CLASH WARNING
   * ============================================================================ */

  const proposedClosureRange = useMemo(() => {
    if (!closureDate) return { fromISO: '', toISO: '' };
    if (closureAllDay) {
      const endD = closureEndDate >= closureDate ? closureEndDate : closureDate;
      return {
        fromISO: buildISTIso(closureDate, '00:00:00'),
        toISO: buildISTIso(endD, '23:59:59'),
      };
    }
    return {
      fromISO: buildISTIso(closureDate, closureStartTime),
      toISO: buildISTIso(closureDate, closureEndTime),
    };
  }, [closureAllDay, closureDate, closureEndDate, closureStartTime, closureEndTime]);

  const clashingAppointments = useMemo(() => {
    if (!proposedClosureRange.fromISO || !proposedClosureRange.toISO) return [];
    return getClashingAppointments(
      closureDoctor,
      proposedClosureRange.fromISO,
      proposedClosureRange.toISO,
      appointments
    );
  }, [closureDoctor, proposedClosureRange, appointments]);

  const handleAddClosure = async (e: React.FormEvent) => {
    e.preventDefault();
    setPortalError(null);

    if (
      !proposedClosureRange.fromISO ||
      !proposedClosureRange.toISO ||
      new Date(proposedClosureRange.toISO).getTime() <=
        new Date(proposedClosureRange.fromISO).getTime()
    ) {
      setPortalError('Closure end date/time must be after the start date/time.');
      return;
    }

    setSavingClosure(true);
    try {
      await addClosure(pin, {
        doctor: closureDoctor,
        closedFromISO: proposedClosureRange.fromISO,
        closedToISO: proposedClosureRange.toISO,
        allDay: closureAllDay,
        reason: closureReason.trim(),
      });
      setClosureReason('');
      await reloadData();
    } catch (err: unknown) {
      setPortalError(err instanceof Error ? err.message : 'Unable to add closure.');
    } finally {
      setSavingClosure(false);
    }
  };

  const handleRemoveClosure = async (id: string) => {
    setActionBusyId(id);
    setPortalError(null);
    try {
      await removeClosure(pin, id);
      setClosures((prev) => prev.filter((c) => c.id !== id));
    } catch (err: unknown) {
      setPortalError(err instanceof Error ? err.message : 'Unable to remove closure.');
    } finally {
      setActionBusyId(null);
    }
  };

  const totalAppointments = appointments.length || 1;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Staff Top Navigation */}
      <header className="sticky top-0 z-30 bg-white dark:bg-[#0f172a] border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6 min-w-0">
            <button
              type="button"
              onClick={onGoPublicSite}
              className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-lg"
            >
              <BrandLogo />
            </button>

            <nav aria-label="Staff Portal sections" className="hidden md:flex items-center gap-1">
              {(
                [
                  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
                  { id: 'appointments', label: 'Appointments', icon: Calendar },
                  { id: 'logbook', label: 'Log Book', icon: BookOpen },
                  { id: 'availability', label: 'Availability', icon: CalendarOff },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-3.5 h-9 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 font-semibold'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setBackendModalOpen(true)}
              title="Backend Connection Settings"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              {cfg.mode === 'live' ? 'Live Sheet' : 'Demo Mode'}
            </button>

            <button
              type="button"
              onClick={reloadData}
              disabled={refreshing}
              aria-label="Refresh appointments"
              title="Refresh data"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onGoPublicSite}
              className="hidden lg:inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Public Site
              <ExternalLink className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Bar */}
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 px-4 py-2 flex items-center gap-1 overflow-x-auto">
          {(
            [
              { id: 'dashboard', label: 'Dashboard' },
              { id: 'appointments', label: 'Appointments' },
              { id: 'logbook', label: 'Log Book' },
              { id: 'availability', label: 'Availability' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 h-9 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-teal-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {portalError && (
          <div className="mb-6 p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 flex items-center justify-between gap-3 text-sm text-red-700 dark:text-red-300">
            <span>{portalError}</span>
            <button
              type="button"
              onClick={() => setPortalError(null)}
              aria-label="Dismiss error"
              className="p-1 hover:bg-red-100 dark:hover:bg-red-900/40 rounded cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* ====================================================================
         * TAB 1: DASHBOARD
         * ==================================================================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Clinic Dashboard
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Live overview in Indian Standard Time (IST)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerMode('add');
                  setEditingAppt(null);
                  setDrawerOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-4 h-10 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Appointment
              </button>
            </div>

            {/* 5 KPI Tiles */}
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Scheduled to come
                </p>
                <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {dashboardStats.scheduledToCome}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Scheduled + Confirmed
                </p>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Visits today
                </p>
                <p className="mt-2 text-3xl font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                  {dashboardStats.visitsToday}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Active today (IST)
                </p>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Visits this week
                </p>
                <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {dashboardStats.visitsThisWeek}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Next 7 days (IST)
                </p>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Completed share (30d)
                </p>
                <p className="mt-2 text-3xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {dashboardStats.completedShare}%
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {dashboardStats.completed30d} of {dashboardStats.resolved30d} resolved
                </p>
              </div>

              <div className="col-span-2 lg:col-span-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  No-shows + Cancelled
                </p>
                <p className="mt-2 text-3xl font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                  {dashboardStats.noShowOrCancelled30d}
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Last 30 days
                </p>
              </div>
            </div>

            {/* 2 Charts: Bookings by Doctor & Visits by Status */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
                <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                  Bookings by Doctor
                </h2>
                <div className="space-y-4">
                  {DOCTORS.map((doc) => {
                    const count = dashboardStats.byDoctor[doc.name] || 0;
                    const pct = Math.round((count / totalAppointments) * 100);
                    return (
                      <div key={doc.name}>
                        <div className="flex items-center justify-between text-sm mb-1.5">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {doc.name}
                          </span>
                          <span className="text-slate-600 dark:text-slate-400 tabular-nums font-medium">
                            {count} ({pct}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              doc.initials === 'PK'
                                ? 'bg-teal-600 dark:bg-teal-400'
                                : 'bg-[#0f172a] dark:bg-sky-400'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
                <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">
                  Visits by Status
                </h2>
                <div className="space-y-3">
                  {STATUS_ORDER.map((statusKey) => {
                    const count = dashboardStats.byStatus[statusKey] || 0;
                    const pct = Math.round((count / totalAppointments) * 100);
                    return (
                      <div key={statusKey} className="grid grid-cols-12 items-center gap-3 text-sm">
                        <span
                          className={`col-span-3 font-medium text-xs ${getStatusTextClass(
                            statusKey
                          )}`}
                        >
                          {statusKey}
                        </span>
                        <div className="col-span-7 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${getStatusBarClass(statusKey)}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="col-span-2 text-right text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                          {count}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 2 Lists: Next up & Newest bookings */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">Next up</h2>
                  <button
                    type="button"
                    onClick={() => {
                      setDateShortcut('upcoming');
                      setActiveTab('appointments');
                    }}
                    className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                {dashboardStats.nextUp.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
                    No upcoming scheduled or confirmed visits.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                    {dashboardStats.nextUp.map((appt) => (
                      <li
                        key={appt.ID}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {appt.PatientName}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                              · {appt.ConsultationType}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            {formatISTDateTime(appt.StartISO)} · {appt.Doctor}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={appt.WhatsAppLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Contact patient via WhatsApp"
                            className="inline-flex items-center gap-1 px-2.5 h-8 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </a>
                          {appt.Status === 'Scheduled' && (
                            <button
                              type="button"
                              disabled={actionBusyId === appt.ID}
                              onClick={() => handleStatusChange(appt, 'Confirmed')}
                              className="inline-flex items-center gap-1 px-2.5 h-8 text-xs font-semibold rounded-md bg-teal-600 hover:bg-teal-700 text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Confirm
                            </button>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Newest bookings
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setDateShortcut('all');
                      setActiveTab('appointments');
                    }}
                    className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Open log
                  </button>
                </div>
                {dashboardStats.newest.length === 0 ? (
                  <p className="p-6 text-sm text-slate-500 dark:text-slate-400">
                    No bookings recorded yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                    {dashboardStats.newest.map((appt) => (
                      <li
                        key={appt.ID}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              {appt.ID}
                            </span>
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {appt.PatientName}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              ({appt.Area})
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            Slot: {formatISTDateTime(appt.StartISO)} · {appt.Doctor}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-semibold whitespace-nowrap shrink-0 ${getStatusTextClass(
                            appt.Status
                          )}`}
                        >
                          {appt.Status}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================
         * TAB 2: APPOINTMENTS
         * ==================================================================== */}
        {activeTab === 'appointments' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Appointments
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                  Showing {filteredAppointments.length} of {appointments.length} total records
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerMode('add');
                  setEditingAppt(null);
                  setDrawerOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-4 h-10 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add
              </button>
            </div>

            {/* Filter Toolbar */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Doctor Toggle */}
                <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full">
                  {(['All', 'Dr. M. Prem Kumar', 'Dr. Ramya C.V.'] as const).map((docOpt) => (
                    <button
                      key={docOpt}
                      type="button"
                      onClick={() => setDoctorFilter(docOpt)}
                      className={`px-3 h-8 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        doctorFilter === docOpt
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {docOpt}
                    </button>
                  ))}
                </div>

                {/* Today / Upcoming Shortcuts + Status Dropdown */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setDateShortcut((prev) => (prev === 'today' ? 'all' : 'today'))
                    }
                    className={`px-3 h-9 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      dateShortcut === 'today'
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDateShortcut((prev) => (prev === 'upcoming' ? 'all' : 'upcoming'))
                    }
                    className={`px-3 h-9 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      dateShortcut === 'upcoming'
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    Upcoming
                  </button>
                  <select
                    aria-label="Filter by status"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as 'All' | AppointmentStatus)}
                    className="h-9 px-3 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="All">All Statuses</option>
                    {STATUS_ORDER.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Search bar */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by patient name, phone number, area, or Booking ID..."
                  className="w-full h-10 pl-10 pr-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {/* Appointments Data Table */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-visible">
              {filteredAppointments.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    No matching appointments
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Try clearing one of the filters or add a new appointment manually.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto md:overflow-visible">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <th className="py-3 px-4 rounded-tl-xl">Date &amp; Doctor</th>
                        <th className="py-3 px-4">Patient, Phone &amp; Area</th>
                        <th className="py-3 px-4">Visit Type &amp; Symptoms</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right rounded-tr-xl">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredAppointments.map((appt, rowIdx) => {
                        const rowKey = appt.ID || `${appt.StartISO}-${rowIdx}`;
                        const busy = actionBusyId === appt.ID;
                        const menuOpen = openActionRowKey === rowKey;
                        const openUpward =
                          filteredAppointments.length > 2 &&
                          rowIdx >= filteredAppointments.length - 2;
                        return (
                          <tr
                            key={rowKey}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 align-top"
                          >
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-semibold text-slate-900 dark:text-white tabular-nums">
                                {formatISTDateOnly(appt.StartISO)}
                              </div>
                              <div className="text-xs font-medium text-teal-700 dark:text-teal-400 tabular-nums mt-0.5">
                                {formatISTTimeOnly(appt.StartISO)} IST
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                {appt.Doctor} · <span className="font-mono">{appt.ID}</span>
                              </div>
                            </td>

                            <td className="py-3.5 px-4">
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {appt.PatientName}
                                <span className="ml-1.5 text-xs font-normal text-slate-500 dark:text-slate-400">
                                  ({appt.PatientStatus})
                                </span>
                              </div>
                              <a
                                href={`tel:+${String(appt.Phone ?? '').replace(/\D/g, '')}`}
                                className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 tabular-nums block mt-0.5"
                              >
                                {formatPhoneDisplay(String(appt.Phone ?? ''))}
                              </a>
                              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {appt.Area}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 max-w-xs">
                              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                {appt.ConsultationType}
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                                {appt.Symptoms || 'No symptoms noted'}
                              </p>
                              {hasClinicalNotes(appt) && (
                                <p className="text-xs text-teal-700 dark:text-teal-400 mt-1.5 leading-relaxed line-clamp-1">
                                  Notes: {appt.Diagnosis || appt.SessionNotes}
                                </p>
                              )}
                            </td>

                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold ${getStatusTextClass(
                                  appt.Status
                                )}`}
                              >
                                {appt.Status}
                              </span>
                            </td>

                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="relative inline-block text-left">
                                <button
                                  type="button"
                                  disabled={busy}
                                  aria-haspopup="menu"
                                  aria-expanded={menuOpen}
                                  onClick={() =>
                                    setOpenActionRowKey(menuOpen ? null : rowKey)
                                  }
                                  className={`inline-flex items-center gap-1.5 px-3 h-8 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60 ${
                                    menuOpen
                                      ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                  }`}
                                >
                                  <span>{busy ? 'Updating...' : 'Actions'}</span>
                                  <ChevronDown
                                    className={`w-3.5 h-3.5 transition-transform ${
                                      menuOpen ? 'rotate-180' : ''
                                    }`}
                                  />
                                </button>

                                {menuOpen && (
                                  <>
                                    <div
                                      className="fixed inset-0 z-30"
                                      onClick={() => setOpenActionRowKey(null)}
                                    />
                                    <div
                                      role="menu"
                                      className={`absolute right-0 z-40 w-52 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl py-1.5 text-left ${
                                        openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                                      }`}
                                    >
                                      <a
                                        role="menuitem"
                                        href={appt.WhatsAppLink}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => setOpenActionRowKey(null)}
                                        className="w-full px-3.5 py-2 text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/40 flex items-center gap-2.5"
                                      >
                                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                        Contact via WhatsApp
                                      </a>

                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setOpenActionRowKey(null);
                                          setDrawerMode('edit');
                                          setEditingAppt(appt);
                                          setDrawerOpen(true);
                                        }}
                                        className="w-full px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                                      >
                                        <Edit3 className="w-3.5 h-3.5 shrink-0" />
                                        Edit Appointment
                                      </button>

                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setOpenActionRowKey(null);
                                          openClinicalDrawer(appt, 'notes');
                                        }}
                                        className="w-full px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2.5 cursor-pointer"
                                      >
                                        <ClipboardList className="w-3.5 h-3.5 shrink-0" />
                                        {hasClinicalNotes(appt) ? 'Edit Session Notes' : 'Session Notes'}
                                      </button>

                                      <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

                                      {appt.Status !== 'Confirmed' &&
                                        appt.Status !== 'Completed' && (
                                          <button
                                            type="button"
                                            role="menuitem"
                                            disabled={busy}
                                            onClick={() => {
                                              setOpenActionRowKey(null);
                                              handleStatusChange(appt, 'Confirmed');
                                            }}
                                            className="w-full px-3.5 py-2 text-xs font-medium text-teal-800 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 flex items-center gap-2.5 cursor-pointer"
                                          >
                                            <Check className="w-3.5 h-3.5 shrink-0" />
                                            Mark Confirmed
                                          </button>
                                        )}

                                      {appt.Status !== 'Completed' && (
                                        <button
                                          type="button"
                                          role="menuitem"
                                          disabled={busy}
                                          onClick={() => {
                                            setOpenActionRowKey(null);
                                            handleStatusChange(appt, 'Completed');
                                          }}
                                          className="w-full px-3.5 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 flex items-center gap-2.5 cursor-pointer"
                                        >
                                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                          Mark Completed
                                        </button>
                                      )}

                                      {appt.Status !== 'No-Show' && (
                                        <button
                                          type="button"
                                          role="menuitem"
                                          disabled={busy}
                                          onClick={() => {
                                            setOpenActionRowKey(null);
                                            handleStatusChange(appt, 'No-Show');
                                          }}
                                          className="w-full px-3.5 py-2 text-xs font-medium text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40 flex items-center gap-2.5 cursor-pointer"
                                        >
                                          <UserX className="w-3.5 h-3.5 shrink-0" />
                                          Mark No-Show
                                        </button>
                                      )}

                                      {appt.Status !== 'Cancelled' && (
                                        <>
                                          <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
                                          <button
                                            type="button"
                                            role="menuitem"
                                            disabled={busy}
                                            onClick={() => {
                                              setOpenActionRowKey(null);
                                              setCancelConfirmAppt(appt);
                                            }}
                                            className="w-full px-3.5 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-2.5 cursor-pointer"
                                          >
                                            <X className="w-3.5 h-3.5 shrink-0" />
                                            Cancel Appointment
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ====================================================================
         * TAB 3: LOG BOOK (COMPLETED PATIENTS & CLINICAL NOTES)
         * ==================================================================== */}
        {activeTab === 'logbook' && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Patient Log Book
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Completed consultations mapped directly from Appointments with clinical notes and
                  visit history
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                <span>
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {logBookSummary.total}
                  </strong>{' '}
                  completed
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                  {logBookSummary.documented} notes saved
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 dark:text-amber-400 font-medium">
                  {logBookSummary.pending} pending notes
                </span>
              </div>
            </div>

            {/* Dedicated 4-Field Lookup Bar */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label
                    htmlFor="logbook-lookup-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Patient Name
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="logbook-lookup-name"
                      type="text"
                      value={logNameQuery}
                      onChange={(e) => setLogNameQuery(e.target.value)}
                      placeholder="Search name or ID..."
                      className="w-full h-9 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="logbook-lookup-phone"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Phone Number
                  </label>
                  <input
                    id="logbook-lookup-phone"
                    type="tel"
                    value={logPhoneQuery}
                    onChange={(e) => setLogPhoneQuery(e.target.value)}
                    placeholder="e.g. 9840112233"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="logbook-lookup-issue"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Issue / Diagnosis
                  </label>
                  <input
                    id="logbook-lookup-issue"
                    type="text"
                    value={logIssueQuery}
                    onChange={(e) => setLogIssueQuery(e.target.value)}
                    placeholder="e.g. sinusitis, crown, scaling"
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="logbook-lookup-date"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                  >
                    Date of Visit (IST)
                  </label>
                  <input
                    id="logbook-lookup-date"
                    type="date"
                    value={logVisitDate}
                    onChange={(e) => setLogVisitDate(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Doctor Segmented Filter */}
                  <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-x-auto max-w-full">
                    {(['All', 'Dr. M. Prem Kumar', 'Dr. Ramya C.V.'] as const).map((docOpt) => (
                      <button
                        key={docOpt}
                        type="button"
                        onClick={() => setLogDoctorFilter(docOpt)}
                        className={`px-3 h-7 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          logDoctorFilter === docOpt
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {docOpt}
                      </button>
                    ))}
                  </div>

                  {/* Notes Status Segmented Filter */}
                  <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    {(
                      [
                        { id: 'all', label: 'All Completed' },
                        { id: 'documented', label: 'Notes Added' },
                        { id: 'pending', label: 'Needs Notes' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLogNoteFilter(opt.id)}
                        className={`px-2.5 h-7 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          logNoteFilter === opt.id
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Showing {filteredLogBook.length} of {completedAppointments.length}
                  </span>
                  {hasActiveLogFilters && (
                    <button
                      type="button"
                      onClick={clearLogFilters}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Clear Filters
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Log Book Results Table */}
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              {completedAppointments.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    No completed visits in the Log Book yet
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                    Once an appointment is marked Completed in the Appointments tab, it will appear
                    here automatically so doctors can document diagnoses, session notes, and
                    prescriptions.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('appointments')}
                    className="inline-flex items-center gap-1.5 px-4 h-9 text-xs font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition-colors cursor-pointer"
                  >
                    Go to Appointments
                  </button>
                </div>
              ) : filteredLogBook.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    No completed visits match your lookup criteria
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Try adjusting the patient name, phone number, issue keyword, or visit date.
                  </p>
                  <button
                    type="button"
                    onClick={clearLogFilters}
                    className="inline-flex items-center gap-1.5 px-4 h-9 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Clear Filters
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-xs font-semibold text-slate-500 dark:text-slate-400">
                        <th className="py-3 px-4">Date of Visit</th>
                        <th className="py-3 px-4">Patient &amp; Phone</th>
                        <th className="py-3 px-4">Doctor &amp; Visit</th>
                        <th className="py-3 px-4">Issue &amp; Clinical Notes</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {filteredLogBook.map((appt) => {
                        const phoneKey = normalizePhoneLookupKey(appt.Phone);
                        const visitCount = phoneKey
                          ? (completedHistoryByPhone.get(phoneKey) || []).length
                          : 1;
                        const documented = hasClinicalNotes(appt);
                        return (
                          <tr
                            key={appt.ID}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 align-top"
                          >
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-semibold text-slate-900 dark:text-white tabular-nums">
                                {formatISTDateOnly(appt.StartISO)}
                              </div>
                              <div className="text-xs font-medium text-teal-700 dark:text-teal-400 tabular-nums mt-0.5">
                                {formatISTTimeOnly(appt.StartISO)} IST
                              </div>
                              <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                                {appt.ID}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {appt.PatientName}
                              </div>
                              <a
                                href={`tel:+${String(appt.Phone ?? '').replace(/\D/g, '')}`}
                                className="text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 tabular-nums block mt-0.5"
                              >
                                {formatPhoneDisplay(String(appt.Phone ?? ''))}
                              </a>
                              <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                <span>{appt.Area}</span>
                                <span aria-hidden="true">·</span>
                                <button
                                  type="button"
                                  onClick={() => openClinicalDrawer(appt, 'history')}
                                  className="font-medium text-teal-700 dark:text-teal-400 hover:underline tabular-nums cursor-pointer"
                                >
                                  {visitCount} {visitCount === 1 ? 'visit' : 'visits'}
                                </button>
                              </div>
                            </td>

                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                {appt.Doctor}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {appt.ConsultationType} · {appt.PatientStatus}
                              </div>
                              <div
                                className={`text-xs font-semibold mt-1.5 ${
                                  documented
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {documented ? 'Notes saved' : 'Notes pending'}
                              </div>
                            </td>

                            <td className="py-3.5 px-4 max-w-md">
                              <div className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                                {appt.Diagnosis || appt.Symptoms || 'No issue recorded'}
                              </div>
                              {appt.Diagnosis && appt.Symptoms && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                  Reported: {appt.Symptoms}
                                </p>
                              )}
                              {appt.SessionNotes && (
                                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed line-clamp-2">
                                  {appt.SessionNotes}
                                </p>
                              )}
                              {appt.Prescription && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                                  <span className="font-medium text-slate-700 dark:text-slate-300">
                                    Rx:{' '}
                                  </span>
                                  {appt.Prescription}
                                </p>
                              )}
                              {!documented && (
                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                                  Click &quot;Add Notes&quot; to record diagnosis, treatment notes,
                                  and prescription.
                                </p>
                              )}
                            </td>

                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openClinicalDrawer(appt, 'notes')}
                                  className={`inline-flex items-center gap-1.5 px-3 h-8 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                                    documented
                                      ? 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                                      : 'bg-teal-600 hover:bg-teal-700 text-white'
                                  }`}
                                >
                                  <ClipboardList className="w-3.5 h-3.5" />
                                  {documented ? 'Edit Notes' : 'Add Notes'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openClinicalDrawer(appt, 'history')}
                                  title="View patient visit history"
                                  className="inline-flex items-center gap-1.5 px-2.5 h-8 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <History className="w-3.5 h-3.5" />
                                  History
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ====================================================================
         * TAB 4: AVAILABILITY & CLOSURES
         * ==================================================================== */}
        {activeTab === 'availability' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Doctor Availability &amp; Clinic Closures
              </h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Block whole days or specific IST time windows for one specialist or the entire
                clinic.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Add Closure Form */}
              <form
                onSubmit={handleAddClosure}
                className="lg:col-span-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4"
              >
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Add Closure Window
                </h2>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Applies To
                  </label>
                  <select
                    value={closureDoctor}
                    onChange={(e) => setClosureDoctor(e.target.value as DoctorName | '')}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="">Whole Clinic (Both Doctors)</option>
                    {DOCTORS.map((d) => (
                      <option key={d.name} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Duration Type
                  </span>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setClosureAllDay(true)}
                      className={`h-8 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        closureAllDay
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Whole Day(s)
                    </button>
                    <button
                      type="button"
                      onClick={() => setClosureAllDay(false)}
                      className={`h-8 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                        !closureAllDay
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      Time Range (IST)
                    </button>
                  </div>
                </div>

                {closureAllDay ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        From Date
                      </label>
                      <input
                        type="date"
                        required
                        value={closureDate}
                        onChange={(e) => {
                          setClosureDate(e.target.value);
                          if (closureEndDate < e.target.value) {
                            setClosureEndDate(e.target.value);
                          }
                        }}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        To Date
                      </label>
                      <input
                        type="date"
                        required
                        min={closureDate}
                        value={closureEndDate}
                        onChange={(e) => setClosureEndDate(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Date (IST)
                      </label>
                      <input
                        type="date"
                        required
                        value={closureDate}
                        onChange={(e) => setClosureDate(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          From Time (IST)
                        </label>
                        <input
                          type="time"
                          required
                          value={closureStartTime}
                          onChange={(e) => setClosureStartTime(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                          To Time (IST)
                        </label>
                        <input
                          type="time"
                          required
                          value={closureEndTime}
                          onChange={(e) => setClosureEndTime(e.target.value)}
                          className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm tabular-nums text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Reason (Optional)
                  </label>
                  <input
                    type="text"
                    value={closureReason}
                    onChange={(e) => setClosureReason(e.target.value)}
                    placeholder="e.g. Public Holiday, Medical Conference"
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                  />
                </div>

                {/* Live Clash Warning */}
                {clashingAppointments.length > 0 && (
                  <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
                    <div className="flex items-start gap-2 font-semibold">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <span>
                        {clashingAppointments.length} existing active{' '}
                        {clashingAppointments.length === 1 ? 'booking overlaps' : 'bookings overlap'}{' '}
                        this closure window.
                      </span>
                    </div>
                    <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                      Existing appointments are not auto-cancelled. Please contact affected
                      patients via WhatsApp to reschedule:
                    </p>
                    <ul className="space-y-0.5 pl-4 list-disc">
                      {clashingAppointments.slice(0, 4).map((cAppt) => (
                        <li key={cAppt.ID} className="tabular-nums">
                          {cAppt.PatientName} ({cAppt.Doctor}, {formatISTTimeOnly(cAppt.StartISO)}{' '}
                          IST)
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={savingClosure}
                  className="w-full h-10 px-4 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white transition-colors cursor-pointer"
                >
                  {savingClosure ? 'Saving Closure...' : 'Add Closure'}
                </button>
              </form>

              {/* Active Closures List */}
              <div className="lg:col-span-7 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Active Closures
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {closures.length} configured
                  </span>
                </div>

                {closures.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No closures scheduled. Regular IST doctor hours are open for booking.
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-200 dark:divide-slate-800">
                    {closures.map((c) => (
                      <li
                        key={c.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {c.doctor || 'Whole Clinic'}
                            </span>
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              · {c.allDay ? 'All Day' : 'Time Range'}
                            </span>
                          </div>
                          <p className="text-xs font-medium text-teal-700 dark:text-teal-400 tabular-nums">
                            {c.allDay
                              ? `${formatISTDateOnly(c.closedFromISO)} to ${formatISTDateOnly(
                                  c.closedToISO
                                )}`
                              : `${formatISTDateTime(c.closedFromISO)} to ${formatISTTimeOnly(
                                  c.closedToISO
                                )} IST`}
                          </p>
                          {c.reason && (
                            <p className="text-xs text-slate-600 dark:text-slate-400">
                              Reason: {c.reason}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={actionBusyId === c.id}
                          onClick={() => handleRemoveClosure(c.id)}
                          className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-semibold rounded-lg border border-red-200 dark:border-red-900/70 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Cancel Confirmation Dialog */}
      {cancelConfirmAppt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-confirm-title"
        >
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <h3
              id="cancel-confirm-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              Cancel appointment {cancelConfirmAppt.ID}?
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              This will mark <strong className="text-slate-900 dark:text-white">{cancelConfirmAppt.PatientName}</strong>&apos;s
              slot with {cancelConfirmAppt.Doctor} on{' '}
              <span className="tabular-nums">{formatISTDateTime(cancelConfirmAppt.StartISO)}</span>{' '}
              IST as Cancelled and reopen the slot for booking.
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancelConfirmAppt(null)}
                className="px-4 h-10 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = cancelConfirmAppt;
                  setCancelConfirmAppt(null);
                  await handleStatusChange(target, 'Cancelled');
                }}
                className="px-4 h-10 text-sm font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Slide-Over Drawer */}
      <StaffAppointmentDrawer
        open={drawerOpen}
        mode={drawerMode}
        appointment={editingAppt}
        onClose={() => setDrawerOpen(false)}
        onSaveAdd={handleSaveAdd}
        onSaveEdit={handleSaveEdit}
        onDelete={handleDeleteBooking}
      />

      {/* Clinical Session Notes & Patient History Drawer */}
      <LogBookDrawer
        open={notesDrawerOpen}
        initialView={notesDrawerView}
        appointment={activeNotesAppointment}
        patientHistory={activePatientHistory}
        onClose={() => setNotesDrawerOpen(false)}
        onSaveNotes={handleSaveClinicalNotes}
      />

      {/* Backend Connection Settings Modal */}
      <StaffBackendModal
        open={backendModalOpen}
        onClose={() => setBackendModalOpen(false)}
        onConfigUpdated={reloadData}
      />
    </div>
  );
};
