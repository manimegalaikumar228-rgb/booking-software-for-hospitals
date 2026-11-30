export type DoctorName = 'Dr. M. Prem Kumar' | 'Dr. Ramya C.V.';

export type ConsultationType = 'In-Person' | 'WhatsApp Video' | 'Phone Call';

export type PatientStatus = 'New' | 'Returning';

export type AppointmentStatus =
  | 'Scheduled'
  | 'Confirmed'
  | 'Completed'
  | 'No-Show'
  | 'Cancelled';

export interface Appointment {
  ID: string;
  CreatedAt: string;
  Doctor: DoctorName;
  StartISO: string;
  PatientName: string;
  Phone: string;
  Area: string;
  ConsultationType: ConsultationType;
  PatientStatus: PatientStatus;
  Symptoms: string;
  Consent: 'Yes' | 'No';
  Status: AppointmentStatus;
  CancelCode: string;
  CalendarEventId: string;
  WhatsAppLink: string;
  Diagnosis?: string;
  SessionNotes?: string;
  Prescription?: string;
  FollowUpAdvice?: string;
  NotesUpdatedAt?: string;
}

export interface Closure {
  id: string;
  doctor: DoctorName | '';
  closedFromISO: string;
  closedToISO: string;
  allDay: boolean;
  reason: string;
}

export interface BookedSlotRef {
  doctor: DoctorName;
  startISO: string;
}

export interface PublicAvailability {
  bookedSlots: BookedSlotRef[];
  closures: Closure[];
}

export interface CreateBookingPayload {
  doctor: DoctorName;
  startISO: string;
  patientName: string;
  phone: string;
  area: string;
  consultationType: ConsultationType;
  patientStatus: PatientStatus;
  symptoms: string;
  consent: boolean;
}

export interface BookingConfirmation {
  id: string;
  doctor: DoctorName;
  startISO: string;
  istFormatted: string;
  consultationType: ConsultationType;
  cancelCode: string;
  cancelUrl: string;
}

export interface CancelLookupAppointment {
  id: string;
  doctor: DoctorName;
  istFormatted: string;
  consultationType: ConsultationType;
  status: AppointmentStatus;
  canCancel: boolean;
}

export interface EditBookingPayload {
  id: string;
  doctor?: DoctorName;
  startISO?: string;
  patientName?: string;
  phone?: string;
  area?: string;
  consultationType?: ConsultationType;
  patientStatus?: PatientStatus;
  symptoms?: string;
  status?: AppointmentStatus;
  diagnosis?: string;
  sessionNotes?: string;
  prescription?: string;
  followUpAdvice?: string;
}

export interface SaveClinicalNotesPayload {
  id: string;
  diagnosis: string;
  sessionNotes: string;
  prescription: string;
  followUpAdvice: string;
}

export interface AddClosurePayload {
  doctor: DoctorName | '';
  closedFromISO: string;
  closedToISO: string;
  allDay: boolean;
  reason: string;
}

export interface AppRuntimeConfig {
  mode: 'demo' | 'live';
  appsScriptUrl: string;
  clinicPhone: string;
}

declare global {
  interface Window {
    APP_CONFIG?: Partial<AppRuntimeConfig>;
  }
}
