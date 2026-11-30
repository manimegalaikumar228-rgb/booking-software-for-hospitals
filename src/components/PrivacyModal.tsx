import React from 'react';
import { Phone, X } from 'lucide-react';
import { CLINIC_INFO } from '../data/clinicData';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

export const PrivacyModal: React.FC<PrivacyModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2
              id="privacy-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              Privacy Policy &amp; DPDP Consent Notice
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {CLINIC_INFO.name} - Madipakkam, Chennai
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy policy"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <p>
            {CLINIC_INFO.name} respects your personal data under the Digital Personal Data
            Protection (DPDP) Act, India. This notice explains what information we collect when you
            book an appointment and how we safeguard it.
          </p>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
              1. Information We Collect
            </h3>
            <p>
              When you schedule a visit, we collect only the details needed for clinical
              coordination: your full name, 10-digit Indian mobile number, residential area,
              preferred consultation mode (In-Person, WhatsApp Video, or Phone Call), whether you
              are a new or returning patient, and any symptoms you choose to share. We do not
              collect patient email addresses or payment card details on this website.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
              2. How Your Details Are Used
            </h3>
            <p>
              Your booking information is shared immediately with the assigned doctor (Dr. M. Prem
              Kumar or Dr. Ramya C.V.) and authorized clinic staff strictly to confirm, reschedule,
              or conduct your appointment, including contacting you via phone or WhatsApp if
              required. We never sell or share patient details with third-party advertisers.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
              3. Patient Confidentiality &amp; Access
            </h3>
            <p>
              To protect patient privacy, this website does not provide a public patient record
              search or lookup portal. After booking, you receive a private self-service
              cancellation link for that specific appointment only.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
              4. Cookies &amp; Browser Storage
            </h3>
            <p>
              This website does not set any first-party tracking, analytics, or advertising
              cookies. We use strictly functional browser storage (<code className="font-mono text-xs">localStorage</code>) only to remember your Light/Dark display preference. The embedded Google Map on our homepage loads from Google and may use third-party cookies governed by Google&apos;s Privacy Policy.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-1.5">
              5. Correction or Deletion Requests
            </h3>
            <p>
              You may request correction or erasure of your appointment contact details at any time
              by calling the clinic reception directly.
            </p>
            <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Clinic Reception (IST)
              </span>
              <a
                href={CLINIC_INFO.phoneHref}
                className="inline-flex items-center gap-2 text-sm font-semibold text-teal-700 dark:text-teal-400 hover:underline"
              >
                <Phone className="w-4 h-4" />
                {CLINIC_INFO.phoneDisplay}
              </a>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end bg-slate-50 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-teal-600 hover:bg-teal-700 text-white transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
