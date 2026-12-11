import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import Header from './components/Header';
import BookingPage from './components/BookingPage';
import { useScrollFx } from './scrollFx';
import {
  Hero, Marquee, Story, Services, Gallery, Stylists, Salon, Newsletter, ClosingCta, Footer,
} from './components/Sections';

const Admin = lazy(() => import('./components/Admin'));

// Hash routes: #/ (home), #/reservation[/serviceId], #/admin
export default function App() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const on = () => setHash(window.location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const isAdminRoute = hash.startsWith('#/admin');
  const isBooking = hash.startsWith('#/reservation');
  const bookingService = isBooking ? decodeURIComponent(hash.split('/')[2] || '') : '';
  const isHome = !isAdminRoute && !isBooking;

  useScrollFx(isHome);

  const openBooking = useCallback((serviceId) => {
    window.location.hash = typeof serviceId === 'string' && serviceId ? `#/reservation/${serviceId}` : '#/reservation';
  }, []);
  const goHome = useCallback(() => { window.location.hash = '#/'; }, []);

  if (isAdminRoute) return <Suspense fallback={null}><Admin /></Suspense>;
  if (isBooking) return <BookingPage key={bookingService} initialService={bookingService} onClose={goHome} />;

  return (
    <>
      <div className="progress" aria-hidden="true" />
      <Header onBook={openBooking} />
      <main>
        <Hero onBook={openBooking} />
        <Marquee />
        <Story />
        <Services onBook={openBooking} />
        <Gallery />
        <Stylists />
        <Salon />
        <Newsletter />
        <ClosingCta onBook={openBooking} />
      </main>
      <Footer onBook={openBooking} />
    </>
  );
}
