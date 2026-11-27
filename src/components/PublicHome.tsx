import React from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  Clock,
  MapPin,
  Phone,
  Smartphone,
  Video,
} from 'lucide-react';
import {
  CLINIC_INFO,
  DENTAL_SERVICES,
  DOCTORS,
  ENT_SERVICES,
} from '../data/clinicData';
import type { DoctorName } from '../types';
import { BrandLogo } from './BrandLogo';
import { ClinicFaqSection } from './ClinicFaqSection';
import { ClinicImage } from './ClinicImage';
import { PublicHeader } from './PublicHeader';

interface PublicHomeProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenBooking: (doctor?: DoctorName) => void;
  onOpenPrivacy: () => void;
  onGoStaff: () => void;
}

export const PublicHome: React.FC<PublicHomeProps> = ({
  isDark,
  onToggleTheme,
  onOpenBooking,
  onOpenPrivacy,
  onGoStaff,
}) => {
  return (
    <div id="top" className="min-h-screen bg-slate-50 dark:bg-[#0b1120] text-slate-900 dark:text-slate-100">
      {/* 1. Sticky Header */}
      <PublicHeader
        isDark={isDark}
        onToggleTheme={onToggleTheme}
        onOpenBooking={() => onOpenBooking()}
        onGoStaff={onGoStaff}
      />

      <main>
        {/* 2. Hero Section */}
        <section className="border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0b1120]">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 mb-3">
                  Dental and ENT clinic for families
                </p>
                <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-tight leading-[1.12] text-slate-900 dark:text-white text-balance">
                  Comprehensive Dental &amp; ENT Care in Madipakkam, Chennai
                </h1>
                <p className="mt-5 text-base sm:text-lg leading-relaxed text-slate-600 dark:text-slate-300 max-w-xl">
                  Two experienced specialists under one roof for dental procedures, oral
                  diagnostics, and ear, nose, and throat care. Book an in-person clinic visit or
                  consult from home via WhatsApp Video or phone call.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenBooking()}
                    className="inline-flex items-center justify-center gap-2 px-6 h-12 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Calendar className="w-4 h-4" />
                    Book Appointment
                  </button>
                  <a
                    href={CLINIC_INFO.phoneHref}
                    className="inline-flex items-center justify-center gap-2 px-5 h-12 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 tabular-nums"
                  >
                    <Phone className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    {CLINIC_INFO.phoneDisplay}
                  </a>
                </div>

                {/* Unboxed metadata row */}
                <div className="mt-8 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>Kanmani Complex, Medavakkam Main Road</span>
                  <span aria-hidden="true">·</span>
                  <span>Mon-Sat (IST)</span>
                  <span aria-hidden="true">·</span>
                  <span>No upfront online payment</span>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] sm:min-h-[340px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                  <ClinicImage
                    src={CLINIC_INFO.images.hero}
                    alt="Just Smile Dental & ENT Specialities reception lounge in Madipakkam, Chennai"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Meet Our Doctors */}
        <section id="doctors" className="py-14 sm:py-20 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 mb-2">
                Specialist Care
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Meet Our Doctors
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Dedicated 35-minute consultation slots with direct specialist attention and clear
                treatment guidance.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              {DOCTORS.map((doc) => (
                <article
                  key={doc.name}
                  className="flex flex-col justify-between rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7"
                >
                  <div>
                    <div className="flex items-start gap-4">
                      <div
                        className="w-14 h-14 rounded-lg bg-[#0f172a] dark:bg-teal-500/15 border border-slate-800 dark:border-teal-500/30 text-white dark:text-teal-300 flex items-center justify-center text-lg font-bold tracking-tight shrink-0"
                        style={{ fontFamily: 'var(--font-display)' }}
                        aria-hidden="true"
                      >
                        {doc.initials}
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                          {doc.name}
                        </h3>
                        <p className="text-sm font-medium text-teal-700 dark:text-teal-400 mt-0.5">
                          {doc.specialty}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {doc.experience}
                        </p>
                      </div>
                    </div>

                    <p className="mt-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                      {doc.bio}
                    </p>

                    <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800">
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-white mb-2.5">
                        Qualifications &amp; Registration
                      </h4>
                      <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                        {doc.credentials.map((cred) => (
                          <li key={cred} className="leading-snug">
                            - {cred}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800">
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                        Consultation Hours (IST)
                      </h4>
                      <div className="space-y-1 text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                        {doc.timingsLines.map((line) => (
                          <p key={line}>{line}</p>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onOpenBooking(doc.name)}
                      className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition-colors cursor-pointer"
                    >
                      Book with {doc.name}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Our services */}
        <section
          id="services"
          className="py-14 sm:py-20 bg-white dark:bg-[#0b1120] border-b border-slate-200/80 dark:border-slate-800/80"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start mb-12">
              <div className="lg:col-span-7">
                <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 mb-2">
                  Clinical Focus
                </p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                  Our services
                </h2>
                <p className="mt-3 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-2xl">
                  Evidence-based Dental and ENT treatments delivered in a calm, hygienic clinic
                  setting with clear explanations before every step.
                </p>
              </div>
              <div className="lg:col-span-5">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                  <ClinicImage
                    src={CLINIC_INFO.images.suite}
                    alt="Dental and ENT examination room at Just Smile Specialities"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 lg:gap-14">
              {/* Dental Specialities */}
              <div>
                <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex items-baseline justify-between gap-4">
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    Dental Specialities
                  </h3>
                  <span className="text-xs font-medium text-teal-700 dark:text-teal-400 whitespace-nowrap">
                    Dr. M. Prem Kumar
                  </span>
                </div>
                <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                  {DENTAL_SERVICES.map((item, idx) => (
                    <div key={item.title} className="py-4">
                      <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                        0{idx + 1}. {item.title}
                      </h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* ENT Specialities */}
              <div>
                <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex items-baseline justify-between gap-4">
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    ENT Specialities
                  </h3>
                  <span className="text-xs font-medium text-teal-700 dark:text-teal-400 whitespace-nowrap">
                    Dr. Ramya C.V.
                  </span>
                </div>
                <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
                  {ENT_SERVICES.map((item, idx) => (
                    <div key={item.title} className="py-4">
                      <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                        0{idx + 1}. {item.title}
                      </h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Visit us, or see the doctor from home */}
        <section className="py-14 sm:py-20 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-10">
              <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 mb-2">
                Flexible Consultations
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Visit us, or see the doctor from home
              </h2>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600 dark:text-slate-300">
                Choose the appointment mode that fits your situation when reserving your slot.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7">
                <Building2 className="w-6 h-6 text-teal-600 dark:text-teal-400 mb-4" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  In-Person Clinic Visits
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Ideal for dental procedures, oral diagnostics, physical ENT examinations, ear wax
                  removal, and first-time assessments at our Madipakkam clinic on Medavakkam Main
                  Road.
                </p>
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                  1A, 1st Floor, Kanmani Complex, Opp. Latha Supermarket
                </p>
              </div>

              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7">
                <Video className="w-6 h-6 text-teal-600 dark:text-teal-400 mb-4" />
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  Teleconsultations (WhatsApp Video &amp; Phone Call)
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  Convenient for report reviews, medication follow-ups, initial symptom triage, and
                  patients travelling or unable to visit the clinic in person. The assigned doctor
                  connects with you directly at your booked IST slot.
                </p>
                <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                  Available during regular consultation hours for both doctors
                </p>
              </div>
            </div>

            {/* Offline & UPI Payment Policy Banner */}
            <div className="mt-6 rounded-xl bg-slate-900 dark:bg-slate-900 border border-slate-800 px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-white">
              <div className="flex items-start gap-3.5">
                <Smartphone className="w-5 h-5 text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Simple Offline &amp; UPI Payment Policy
                  </h3>
                  <p className="text-sm text-slate-300 mt-1">
                    No upfront online payment is required to reserve your appointment. Pay offline
                    at the clinic reception or via UPI when you consult.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenBooking()}
                className="px-4 h-10 text-sm font-semibold rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Reserve a Slot
              </button>
            </div>
          </div>
        </section>

        {/* 6. Find the clinic */}
        <section
          id="location"
          className="py-14 sm:py-20 bg-white dark:bg-[#0b1120] border-b border-slate-200/80 dark:border-slate-800/80"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-between space-y-6">
                <div>
                  <p className="text-sm font-semibold text-teal-700 dark:text-teal-400 mb-2">
                    Contact &amp; Location
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                    Find the clinic
                  </h2>
                  <p className="mt-2.5 text-sm text-slate-600 dark:text-slate-300">
                    Located on Medavakkam Main Road in Madipakkam, opposite Latha Supermarket and
                    near Ganesh Mahal.
                  </p>

                  <div className="mt-6 space-y-4 text-sm">
                    <div className="flex items-start gap-3">
                      <MapPin className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">Address</p>
                        <p className="text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                          {CLINIC_INFO.address}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Phone className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">Phone</p>
                        <a
                          href={CLINIC_INFO.phoneHref}
                          className="text-teal-700 dark:text-teal-400 font-semibold hover:underline tabular-nums mt-0.5 inline-block"
                        >
                          {CLINIC_INFO.phoneDisplay}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <Clock className="w-5 h-5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          Clinic Hours (IST - Asia/Kolkata)
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                          Dental (Dr. M. Prem Kumar): Mon-Sat 10:00 AM–12:30 PM &amp; 6:30 PM–9:00
                          PM
                        </p>
                        <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                          ENT (Dr. Ramya C.V.): Mon-Wed, Fri-Sat 12:00 PM–1:00 PM &amp; 6:00
                          PM–8:00 PM; Thu 6:00 PM–8:00 PM
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          Sunday closed. All timings are in Indian Standard Time (IST).
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <a
                    href={CLINIC_INFO.mapsDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-5 h-11 text-sm font-semibold rounded-lg bg-[#0f172a] hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-700 text-white transition-colors whitespace-nowrap"
                  >
                    <MapPin className="w-4 h-4" />
                    Get Directions
                  </a>
                  <a
                    href={CLINIC_INFO.phoneHref}
                    className="inline-flex items-center justify-center gap-2 px-5 h-11 text-sm font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap tabular-nums"
                  >
                    <Phone className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    Call Clinic
                  </a>
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-col">
                <div className="w-full flex-1 min-h-[320px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex flex-col">
                  <iframe
                    title="Just Smile Dental & ENT Specialities, Madipakkam on Google Maps"
                    src={CLINIC_INFO.mapsEmbedUrl}
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                    className="w-full flex-1 min-h-[300px] lg:min-h-[360px] border-0"
                    allowFullScreen
                  />
                  <a
                    href={CLINIC_INFO.mapsDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-3 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                  >
                    <span className="truncate">
                      Pinned: Just Smile Dental &amp; ENT Specialities, Madipakkam
                    </span>
                    <span className="font-semibold text-teal-700 dark:text-teal-400 whitespace-nowrap shrink-0">
                      Open in Google Maps
                    </span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Section */}
        <ClinicFaqSection />

        {/* 7. Ready to see a doctor? */}
        <section className="py-14 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="rounded-xl bg-gradient-to-r from-[#0f172a] via-[#102a43] to-[#0d9488] px-6 sm:px-10 py-10 sm:py-12 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="max-w-2xl">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Ready to see a doctor?
                </h2>
                <p className="mt-2.5 text-sm sm:text-base text-slate-200 leading-relaxed">
                  Pick an open 35-minute slot over the next 14 days for Dr. M. Prem Kumar or Dr.
                  Ramya C.V. Your booking is confirmed immediately with no upfront payment.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenBooking()}
                  className="inline-flex items-center justify-center gap-2 px-6 h-12 text-sm font-semibold rounded-lg bg-white text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Calendar className="w-4 h-4 text-teal-700" />
                  Book Appointment
                </button>
                <a
                  href={CLINIC_INFO.phoneHref}
                  className="inline-flex items-center justify-center gap-2 px-5 h-12 text-sm font-semibold rounded-lg border border-white/30 text-white hover:bg-white/10 transition-colors whitespace-nowrap tabular-nums"
                >
                  <Phone className="w-4 h-4" />
                  {CLINIC_INFO.phoneDisplay}
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* 8. Footer */}
      <footer className="bg-[#0f172a] dark:bg-[#070b14] text-slate-300 border-t border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-slate-800">
            <div className="md:col-span-5 space-y-3">
              <BrandLogo inverted />
              <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
                {CLINIC_INFO.name}
                <br />
                {CLINIC_INFO.address}
              </p>
              <a
                href={CLINIC_INFO.phoneHref}
                className="inline-flex items-center gap-2 text-sm font-semibold text-teal-400 hover:text-teal-300 tabular-nums"
              >
                <Phone className="w-4 h-4" />
                {CLINIC_INFO.phoneDisplay}
              </a>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-sm">
              <h3 className="text-xs font-semibold text-white">Clinic Hours (IST)</h3>
              <p className="text-slate-400">
                <strong className="text-slate-200 font-medium">Dental:</strong> Mon-Sat 10:00
                AM–12:30 PM &amp; 6:30 PM–9:00 PM
              </p>
              <p className="text-slate-400">
                <strong className="text-slate-200 font-medium">ENT:</strong> Mon-Wed, Fri-Sat
                12:00 PM–1:00 PM &amp; 6:00 PM–8:00 PM; Thu 6:00 PM–8:00 PM
              </p>
              <p className="text-xs text-slate-500">Sunday closed</p>
            </div>

            <div className="md:col-span-3 grid grid-cols-2 md:grid-cols-1 gap-5 text-sm">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-white">Legal</h3>
                <div>
                  <button
                    type="button"
                    onClick={onOpenPrivacy}
                    className="text-slate-400 hover:text-teal-400 transition-colors cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-white">Staff</h3>
                <div>
                  <button
                    type="button"
                    onClick={onGoStaff}
                    className="text-slate-400 hover:text-teal-400 transition-colors cursor-pointer"
                  >
                    Staff Portal
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <p>
              © {new Date().getFullYear()} {CLINIC_INFO.name}. All rights reserved.
            </p>
            <p>Madipakkam, Chennai 600091</p>
          </div>
        </div>
      </footer>
    </div>
  );
};
