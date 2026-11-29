import { useEffect, useState } from 'react';
import { BookingModal } from './components/BookingModal';
import { CancelView } from './components/CancelView';
import { PrivacyModal } from './components/PrivacyModal';
import { PublicHome } from './components/PublicHome';
import { StaffLogin } from './components/StaffLogin';
import { StaffPortal } from './components/StaffPortal';
import type { Appointment, Closure, DoctorName } from './types';

type RouteState =
  | { view: 'home' }
  | { view: 'admin' }
  | { view: 'cancel'; code: string };

const THEME_STORAGE_KEY = 'just_smile_theme_v1';

function parseHashRoute(hash: string): RouteState {
  const clean = hash.replace(/^#/, '').trim();
  if (clean === 'admin' || clean.startsWith('admin/')) {
    return { view: 'admin' };
  }
  if (clean.startsWith('cancel/')) {
    const code = clean.slice('cancel/'.length).trim();
    if (code) return { view: 'cancel', code };
  }
  return { view: 'home' };
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() =>
    parseHashRoute(typeof window !== 'undefined' ? window.location.hash : '')
  );

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return false;
  });

  // Public modals
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingDoctor, setBookingDoctor] = useState<DoctorName | undefined>(undefined);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  // Staff Portal session state (in memory only)
  const [staffPin, setStaffPin] = useState<string | null>(null);
  const [staffInitialData, setStaffInitialData] = useState<{
    appointments: Appointment[];
    closures: Closure[];
  } | null>(null);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
  }, [isDark]);

  // Listen for hash changes (#admin, #cancel/CODE)
  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateHash = (hash: string) => {
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    setRoute(parseHashRoute(hash));
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenBooking = (doctor?: DoctorName) => {
    setBookingDoctor(doctor);
    setBookingOpen(true);
  };

  const handleToggleTheme = () => setIsDark((prev) => !prev);

  if (route.view === 'cancel') {
    return (
      <>
        <CancelView
          cancelCode={route.code}
          onGoHome={() => navigateHash('')}
          onOpenBooking={() => handleOpenBooking()}
        />
        <BookingModal
          open={bookingOpen}
          initialDoctor={bookingDoctor}
          onClose={() => setBookingOpen(false)}
          onOpenPrivacy={() => setPrivacyOpen(true)}
          onOpenCancelCode={(code) => navigateHash(`#cancel/${code}`)}
        />
        <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
      </>
    );
  }

  if (route.view === 'admin') {
    if (staffPin && staffInitialData) {
      return (
        <StaffPortal
          pin={staffPin}
          initialAppointments={staffInitialData.appointments}
          initialClosures={staffInitialData.closures}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onGoPublicSite={() => navigateHash('')}
          onSignOut={() => {
            setStaffPin(null);
            setStaffInitialData(null);
          }}
        />
      );
    }

    return (
      <StaffLogin
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onBackToSite={() => navigateHash('')}
        onAuthenticated={(verifiedPin, data) => {
          console.log('[App] Staff authenticated, passing data to StaffPortal:', {
            appointmentCount: Array.isArray(data?.appointments) ? data.appointments.length : 'invalid',
            closureCount: Array.isArray(data?.closures) ? data.closures.length : 'invalid',
            sampleAppointment: data?.appointments?.[0]
              ? {
                  id: data.appointments[0].ID,
                  doctor: data.appointments[0].Doctor,
                  status: data.appointments[0].Status,
                  phoneType: typeof data.appointments[0].Phone,
                }
              : null,
          });
          setStaffPin(verifiedPin);
          setStaffInitialData(data);
        }}
      />
    );
  }

  return (
    <>
      <PublicHome
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        onOpenBooking={handleOpenBooking}
        onOpenPrivacy={() => setPrivacyOpen(true)}
        onGoStaff={() => navigateHash('#admin')}
      />
      <BookingModal
        open={bookingOpen}
        initialDoctor={bookingDoctor}
        onClose={() => setBookingOpen(false)}
        onOpenPrivacy={() => setPrivacyOpen(true)}
        onOpenCancelCode={(code) => navigateHash(`#cancel/${code}`)}
      />
      <PrivacyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </>
  );
}
