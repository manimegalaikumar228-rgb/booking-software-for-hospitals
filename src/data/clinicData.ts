import type { Appointment, Closure, DoctorName } from '../types';
import {
  addDaysToISTDate,
  buildISTIso,
  buildWhatsAppLink,
  formatISTDateTime,
  getISTDateString,
  getISTWeekdayIndex,
} from '../utils/istTime';

export const CLINIC_INFO = {
  name: 'Just Smile Dental & ENT Specialities',
  shortName: 'Just Smile',
  phoneDisplay: '+91 63851 23587',
  phoneHref: 'tel:+916385123587',
  adminEmail: 'manitest228@gmail.com',
  doctorNotificationEmail: 'manimegalaik822@gmail.com',
  drPremCalendarId:
    'e143c58fe2a1005f87402c0abca061839eb91e3ccd2a8e06f816ca4911a08cc9@group.calendar.google.com',
  drRamyaCalendarId:
    'f433bf7f02a7894fcc28fa67958d3f9c63a33c9df1ced95cdb608d3cb98dcf5f@group.calendar.google.com',
  liveSiteUrl: 'https://booking-software-for-hospitals.manimegalaikumar228.workers.dev',
  demoPin: '1234',
  address:
    '1A, 1st Floor, Kanmani Complex, Medavakkam Main Road, Opp. Latha Supermarket, Near Ganesh Mahal, Madipakkam, Chennai, Tamil Nadu 600091',
  addressShort: 'Kanmani Complex, Medavakkam Main Road, Madipakkam, Chennai 600091',
  mapsDirectionsUrl:
    'https://www.google.com/maps/search/?api=1&query=Just+Smile+Dental+%26+ENT+Specialities,+Kanmani+Complex,+Medavakkam+Main+Road,+Madipakkam,+Chennai+600091',
  mapsEmbedUrl:
    'https://maps.google.com/maps?q=Just%20Smile%20Dental%20%26%20ENT%20Specialities%2C%20Kanmani%20Complex%2C%20Medavakkam%20Main%20Road%2C%20Madipakkam%2C%20Chennai%20600091&t=&z=17&ie=UTF8&iwloc=B&output=embed',
  images: {
    hero: '/src/assets/images/hero_clinic_interior_1795741067020.jpg',
    suite: '/src/assets/images/clinic_consultation_suite_1795741067638.jpg',
    login: '/src/assets/images/clinic_reception_login_1795741068919.jpg',
  },
};

export interface DoctorProfile {
  name: DoctorName;
  initials: 'PK' | 'RC';
  specialty: string;
  experience: string;
  credentials: string[];
  timingsSummary: string;
  timingsLines: string[];
  bio: string;
}

export const DOCTORS: DoctorProfile[] = [
  {
    name: 'Dr. M. Prem Kumar',
    initials: 'PK',
    specialty: 'Dental Surgeon, Oral Medicine & Radiology',
    experience: '19 years experience',
    credentials: [
      'BDS - Ragas Dental College & Hospital, Chennai (2008)',
      'MDS (Oral Medicine & Radiology) - RGUHS, Bangalore (2013)',
      'Certificate Course in Endodontics (Dentsply)',
    ],
    timingsSummary: 'Mon-Sat: 10:00 AM–12:30 PM & 6:30 PM–9:00 PM (IST)',
    timingsLines: [
      'Mon-Sat: 10:00 AM–12:30 PM & 6:30 PM–9:00 PM',
      'Sunday: Closed',
    ],
    bio: 'With 19 years of clinical experience across Chennai and Bangalore, Dr. M. Prem Kumar specializes in conservative root canal therapy, oral diagnostics, and radiographic evaluation. He prioritizes unhurried consultations and clear, step-by-step explanations for adults, seniors, and children.',
  },
  {
    name: 'Dr. Ramya C.V.',
    initials: 'RC',
    specialty: 'ENT / Otorhinolaryngologist',
    experience: '15 years experience',
    credentials: [
      'MBBS - Aarupadai Veedu Medical College, Puducherry (2011)',
      'Diploma in Otorhinolaryngology (DLO) - Annamalai University (2016)',
      'Tamil Nadu Medical Council Reg. No. 92686',
    ],
    timingsSummary:
      'Mon-Wed, Fri-Sat: 12:00 PM–1:00 PM & 6:00 PM–8:00 PM; Thu: 6:00 PM–8:00 PM (IST)',
    timingsLines: [
      'Mon-Wed & Fri-Sat: 12:00 PM–1:00 PM & 6:00 PM–8:00 PM',
      'Thursday: 6:00 PM–8:00 PM | Sunday: Closed',
    ],
    bio: 'Bringing 15 years of medical practice in ear, nose, and throat care, Dr. Ramya C.V. focuses on sinus and allergy management, safe ear care, voice and tonsil disorders, and gentle pediatric ENT evaluations tailored to each family.',
  },
];

export interface ServiceItem {
  title: string;
  description: string;
}

export const DENTAL_SERVICES: ServiceItem[] = [
  {
    title: 'Root Canal & Endodontics',
    description:
      'Pain-managed single and multi-sitting root canal procedures using rotary endodontic protocols to save natural teeth.',
  },
  {
    title: 'Oral Medicine & Diagnostics',
    description:
      'Clinical screening for jaw pain, oral ulcers, mucosal lesions, and targeted radiographic evaluation.',
  },
  {
    title: 'Crowns, Bridges & Restorations',
    description:
      'Tooth-colored fillings, zirconia and ceramic crowns, and durable prosthetics matched to natural dentition.',
  },
  {
    title: 'Preventive & Family Dentistry',
    description:
      'Routine dental check-ups, ultrasonic scaling, gum care, fluoride protection, and gentle pediatric consultations.',
  },
  {
    title: 'Extractions & Minor Oral Care',
    description:
      'Atraumatic tooth extractions, wisdom tooth evaluation, and structured post-procedure healing follow-ups.',
  },
];

export const ENT_SERVICES: ServiceItem[] = [
  {
    title: 'Ear Care & Hearing Assessment',
    description:
      'Management of ear infections, safe wax removal, tinnitus evaluation, and ear pain care for all age groups.',
  },
  {
    title: 'Sinus, Allergy & Nasal Care',
    description:
      'Targeted care for chronic sinusitis, allergic rhinitis, nasal congestion, and seasonal breathing discomfort.',
  },
  {
    title: 'Throat, Tonsil & Voice Care',
    description:
      'Evaluation and treatment for sore throat, recurrent tonsillitis, hoarseness, and swallowing discomfort.',
  },
  {
    title: 'Pediatric ENT Consultations',
    description:
      'Child-friendly assessment of earaches, adenoid enlargement, snoring, and frequent upper respiratory infections.',
  },
  {
    title: 'Vertigo & Balance Evaluation',
    description:
      'Focused inner-ear diagnostic examination and guided management for dizziness and positional vertigo.',
  },
];

export type FaqCategory = 'Dental' | 'ENT' | 'Visits & Booking';

export interface FaqItem {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-root-canal',
    category: 'Dental',
    question: 'Is a root canal treatment painful, and how many visits does it usually take?',
    answer:
      'Root canal procedures are performed under effective local anaesthesia so you remain comfortable throughout. Using rotary endodontic techniques, most routine cases are completed in 1 to 2 visits, while teeth with deeper infection may need an additional dressing sitting before final restoration.',
  },
  {
    id: 'faq-dental-checkup',
    category: 'Dental',
    question: 'How often should I schedule routine dental scaling and oral check-ups?',
    answer:
      'A preventive dental check-up and ultrasonic scaling every 6 months helps catch early cavities, gum inflammation, and oral mucosal changes before they require complex treatment. If you have diabetes, bleeding gums, or existing crowns, Dr. M. Prem Kumar may recommend a tailored follow-up interval.',
  },
  {
    id: 'faq-ent-sinus',
    category: 'ENT',
    question: 'When should I consult an ENT specialist for sinus pain, ear blockage, or sore throat?',
    answer:
      'Consider booking an ENT evaluation if nasal congestion, facial pressure, ear fullness, hoarseness, or throat pain lasts beyond 5 to 7 days, keeps recurring across seasons, or affects sleep and hearing. Early examination helps distinguish viral illness from sinusitis, allergies, or middle-ear infections.',
  },
  {
    id: 'faq-ent-earwax',
    category: 'ENT',
    question: 'How is ear wax removed at the clinic, and should I use ear drops beforehand?',
    answer:
      'Dr. Ramya C.V. examines the ear canal first under illumination before gently clearing impacted wax using safe clinical instruments. Avoid inserting cotton buds, hairpins, or unprescribed oils, as they can push wax deeper or irritate the eardrum. If softening drops are required prior to removal, the doctor will advise you directly.',
  },
  {
    id: 'faq-pediatric',
    category: 'ENT',
    question: 'Do you treat children for both dental and ENT concerns?',
    answer:
      'Yes. Both specialists care for pediatric patients in a calm, family-friendly setting. Dr. M. Prem Kumar handles children’s dental check-ups, preventive fluoride care, and cavities, while Dr. Ramya C.V. evaluates childhood earaches, recurring tonsillitis, adenoid enlargement, and nighttime snoring.',
  },
  {
    id: 'faq-teleconsult',
    category: 'Visits & Booking',
    question: 'When should I pick WhatsApp Video or Phone Call instead of an In-Person visit?',
    answer:
      'WhatsApp Video and Phone Call consultations work well for reviewing test or scan reports, medication follow-ups, post-procedure check-ins, and initial symptom guidance. Choose an In-Person visit at our Madipakkam clinic whenever physical examination or hands-on care such as dental fillings, scaling, or ear evaluation is needed.',
  },
  {
    id: 'faq-payment-cancel',
    category: 'Visits & Booking',
    question: 'Do I need to pay online to book, and how do I cancel if my plans change?',
    answer:
      'No upfront online payment is required to reserve a slot. Payments are accepted offline at the clinic reception and via UPI. After booking, you receive a private self-service cancellation link for your appointment, or you can call +91 63851 23587 during clinic hours for assistance.',
  },
];

function nextNonSundayOffset(todayStr: string, desiredOffset: number): string {
  let offset = desiredOffset;
  let candidate = addDaysToISTDate(todayStr, offset);
  while (getISTWeekdayIndex(candidate) === 0) {
    offset += offset >= 0 ? 1 : -1;
    candidate = addDaysToISTDate(todayStr, offset);
  }
  return candidate;
}

/**
 * Generates realistic Chennai clinic seed data relative to today (IST) for demo mode.
 */
export function createSeedAppointments(): Appointment[] {
  const todayStr = getISTDateString();
  const d0 = nextNonSundayOffset(todayStr, 0);
  const d1 = nextNonSundayOffset(todayStr, 1);
  const d2 = nextNonSundayOffset(todayStr, 2);
  const d3 = nextNonSundayOffset(todayStr, 3);
  const p1 = nextNonSundayOffset(todayStr, -2);
  const p2 = nextNonSundayOffset(todayStr, -5);
  const p3 = nextNonSundayOffset(todayStr, -9);
  const p4 = nextNonSundayOffset(todayStr, -24);

  const rawRows: Array<{
    ID: string;
    CreatedOffsetHours: number;
    Doctor: DoctorName;
    dateStr: string;
    time24: string;
    PatientName: string;
    Phone: string;
    Area: string;
    ConsultationType: Appointment['ConsultationType'];
    PatientStatus: Appointment['PatientStatus'];
    Symptoms: string;
    Status: Appointment['Status'];
    CancelCode: string;
    Diagnosis?: string;
    SessionNotes?: string;
    Prescription?: string;
    FollowUpAdvice?: string;
    NotesOffsetHours?: number;
  }> = [
    {
      ID: 'APT-1000',
      CreatedOffsetHours: -580,
      Doctor: 'Dr. M. Prem Kumar',
      dateStr: p4,
      time24: '10:40',
      PatientName: 'Subramanian R.',
      Phone: '919840112233',
      Area: 'Madipakkam',
      ConsultationType: 'In-Person',
      PatientStatus: 'Returning',
      Symptoms: 'Mild gum bleeding while brushing lower incisors',
      Status: 'Completed',
      CancelCode: 'JSM1000A1B2C',
      Diagnosis: 'Mild chronic gingivitis with supragingival calculus',
      SessionNotes:
        'Full-mouth examination completed. Existing ceramic crown on #36 intact with healthy margins. Advised ultrasonic scaling at next visit.',
      Prescription: 'Chlorhexidine 0.2% mouthwash - rinse 10 ml twice daily for 7 days.',
      FollowUpAdvice: 'Schedule scaling & polishing in 2 weeks. Use soft-bristle brush.',
      NotesOffsetHours: -575,
    },
    {
      ID: 'APT-1001',
      CreatedOffsetHours: -220,
      Doctor: 'Dr. M. Prem Kumar',
      dateStr: p3,
      time24: '10:00',
      PatientName: 'Subramanian R.',
      Phone: '919840112233',
      Area: 'Madipakkam',
      ConsultationType: 'In-Person',
      PatientStatus: 'Returning',
      Symptoms: 'Routine crown check and ultrasonic scaling',
      Status: 'Completed',
      CancelCode: 'JSM1001A9B2C',
      Diagnosis: 'Routine dental prophylaxis & crown maintenance',
      SessionNotes:
        'Completed full-mouth ultrasonic scaling and polishing. Gingival inflammation significantly reduced since prior visit. Crown occlusion verified.',
      Prescription: 'Desensitizing toothpaste (potassium nitrate) twice daily for 14 days.',
      FollowUpAdvice: 'Routine 6-month dental check-up recommended.',
      NotesOffsetHours: -214,
    },
    {
      ID: 'APT-1002',
      CreatedOffsetHours: -130,
      Doctor: 'Dr. Ramya C.V.',
      dateStr: p2,
      time24: '18:00',
      PatientName: 'Meenakshi Sundaram',
      Phone: '919444221190',
      Area: 'Velachery',
      ConsultationType: 'In-Person',
      PatientStatus: 'New',
      Symptoms: 'Persistent sinus pressure and nasal congestion for 10 days',
      Status: 'Completed',
      CancelCode: 'JSM1002D4E5F',
      Diagnosis: 'Acute maxillary sinusitis with allergic rhinitis',
      SessionNotes:
        'Anterior rhinoscopy showed boggy bilateral inferior turbinates with mucoid discharge. Tympanic membranes clear bilaterally. No facial swelling.',
      Prescription:
        '1. Fluticasone furoate nasal spray - 2 sprays each nostril once daily at night x 14 days.\n2. Montelukast 10mg + Levocetirizine 5mg - 1 tab HS x 10 days.\n3. Isotonic saline nasal wash twice daily.',
      FollowUpAdvice: 'Steam inhalation twice daily. Review in 10 days if facial pressure persists.',
      NotesOffsetHours: -120,
    },
    {
      ID: 'APT-1003',
      CreatedOffsetHours: -60,
      Doctor: 'Dr. M. Prem Kumar',
      dateStr: p1,
      time24: '18:30',
      PatientName: 'Karthik Narayanan',
      Phone: '919884556677',
      Area: 'Keelkattalai',
      ConsultationType: 'In-Person',
      PatientStatus: 'New',
      Symptoms: 'Sensitivity in lower right molar when drinking cold water',
      Status: 'Completed',
      CancelCode: 'JSM1003G7H8J',
    },
    {
      ID: 'APT-1004',
      CreatedOffsetHours: -52,
      Doctor: 'Dr. Ramya C.V.',
      dateStr: p1,
      time24: '18:40',
      PatientName: 'Divya Krishnan',
      Phone: '919790334455',
      Area: 'Medavakkam',
      ConsultationType: 'WhatsApp Video',
      PatientStatus: 'Returning',
      Symptoms: 'Follow-up on allergy medication dosage',
      Status: 'No-Show',
      CancelCode: 'JSM1004K1L2M',
    },
    {
      ID: 'APT-1005',
      CreatedOffsetHours: -18,
      Doctor: 'Dr. M. Prem Kumar',
      dateStr: d0,
      time24: '18:30',
      PatientName: 'Anitha Balaji',
      Phone: '919840778899',
      Area: 'Madipakkam',
      ConsultationType: 'In-Person',
      PatientStatus: 'Returning',
      Symptoms: 'Second sitting for root canal dressing',
      Status: 'Confirmed',
      CancelCode: 'JSM1005N3P4Q',
    },
    {
      ID: 'APT-1006',
      CreatedOffsetHours: -10,
      Doctor: 'Dr. Ramya C.V.',
      dateStr: d0,
      time24: '18:40',
      PatientName: 'Vigneshwaran S.',
      Phone: '919500119988',
      Area: 'Nanganallur',
      ConsultationType: 'In-Person',
      PatientStatus: 'New',
      Symptoms: 'Mild ear blockage in left ear after travel',
      Status: 'Scheduled',
      CancelCode: 'JSM1006R5S6T',
    },
    {
      ID: 'APT-1007',
      CreatedOffsetHours: -5,
      Doctor: 'Dr. M. Prem Kumar',
      dateStr: d1,
      time24: '10:40',
      PatientName: 'Lakshmi Narasimhan',
      Phone: '919444667788',
      Area: 'Ullagaram',
      ConsultationType: 'In-Person',
      PatientStatus: 'New',
      Symptoms: 'Jaw clicking and mild discomfort while chewing',
      Status: 'Scheduled',
      CancelCode: 'JSM1007U7V8W',
    },
    {
      ID: 'APT-1008',
      CreatedOffsetHours: -3,
      Doctor: 'Dr. Ramya C.V.',
      dateStr: d1,
      time24: '18:00',
      PatientName: 'Priya Venkatesh',
      Phone: '919841223344',
      Area: 'Adambakkam',
      ConsultationType: 'Phone Call',
      PatientStatus: 'Returning',
      Symptoms: 'Review throat swab report and next steps',
      Status: 'Confirmed',
      CancelCode: 'JSM1008X9Y0Z',
    },
    {
      ID: 'APT-1009',
      CreatedOffsetHours: -1,
      Doctor: 'Dr. M. Prem Kumar',
      dateStr: d2,
      time24: '19:10',
      PatientName: 'Senthil Murugan',
      Phone: '919940556611',
      Area: 'Pallikaranai',
      ConsultationType: 'In-Person',
      PatientStatus: 'New',
      Symptoms: 'Wisdom tooth gum swelling since yesterday',
      Status: 'Scheduled',
      CancelCode: 'JSM1009A2B3C',
    },
    {
      ID: 'APT-1010',
      CreatedOffsetHours: -28,
      Doctor: 'Dr. Ramya C.V.',
      dateStr: d3,
      time24: '19:20',
      PatientName: 'Revathi Mohan',
      Phone: '919600889900',
      Area: 'Madipakkam',
      ConsultationType: 'WhatsApp Video',
      PatientStatus: 'New',
      Symptoms: 'Child recurring cold and nighttime snoring',
      Status: 'Cancelled',
      CancelCode: 'JSM1010C4D5E',
    },
  ];

  const now = Date.now();
  return rawRows.map((row) => {
    const startISO = buildISTIso(row.dateStr, row.time24);
    const istFormatted = formatISTDateTime(startISO);
    const createdAt = new Date(now + row.CreatedOffsetHours * 3600 * 1000).toISOString();
    const notesUpdatedAt =
      row.NotesOffsetHours !== undefined
        ? new Date(now + row.NotesOffsetHours * 3600 * 1000).toISOString()
        : '';

    return {
      ID: row.ID,
      CreatedAt: createdAt,
      Doctor: row.Doctor,
      StartISO: startISO,
      PatientName: row.PatientName,
      Phone: row.Phone,
      Area: row.Area,
      ConsultationType: row.ConsultationType,
      PatientStatus: row.PatientStatus,
      Symptoms: row.Symptoms,
      Consent: 'Yes',
      Status: row.Status,
      CancelCode: row.CancelCode,
      CalendarEventId: `demo-cal-${row.ID.toLowerCase()}`,
      WhatsAppLink: buildWhatsAppLink(row.Phone, row.PatientName, row.Doctor, istFormatted),
      Diagnosis: row.Diagnosis || '',
      SessionNotes: row.SessionNotes || '',
      Prescription: row.Prescription || '',
      FollowUpAdvice: row.FollowUpAdvice || '',
      NotesUpdatedAt: notesUpdatedAt,
    };
  });
}

export function createSeedClosures(): Closure[] {
  const todayStr = getISTDateString();
  const futureDate = nextNonSundayOffset(todayStr, 6);
  return [
    {
      id: 'CLS-401201',
      doctor: 'Dr. M. Prem Kumar',
      closedFromISO: buildISTIso(futureDate, '10:00'),
      closedToISO: buildISTIso(futureDate, '12:30'),
      allDay: false,
      reason: 'Morning academic workshop (evening clinic open as usual)',
    },
  ];
}
