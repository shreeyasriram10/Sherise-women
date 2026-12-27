import { lazy, Suspense, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Footer from "./components/Footer";
import Header from "./components/Header";
import TourInvite from "./components/TourInvite";
import Companion from "./companion/Companion";
import VoiceDock from "./components/VoiceDock";
import { useLanguage } from "./i18n";
import { useCompanion } from "./companion/CompanionContext";
import { useVoice } from "./lib/voice";
import GetHelp from "./pages/GetHelp";
import Health from "./pages/Health";
import Home from "./pages/Home";
import Resources from "./pages/Resources";
import Rights from "./pages/Rights";
import Safety from "./pages/Safety";
import Track from "./pages/Track";

// Pages for getting help are in the first download, so they also work offline.
// The rest loads when it is opened.
const Account = lazy(() => import("./pages/Account"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Desk = lazy(() => import("./pages/Desk"));
const Tour = lazy(() => import("./components/Tour"));
const Volunteer = lazy(() => import("./pages/Volunteer"));
const VolunteerDashboard = lazy(() => import("./pages/VolunteerDashboard"));

// Set VITE_LIVE=true only when approved volunteers are really answering requests.
const LIVE = import.meta.env.VITE_LIVE === "true";

function App() {
  const { pathname, hash } = useLocation();
  const { t } = useLanguage();
  const voice = useVoice();
  const companion = useCompanion();
  // false, or how the tour starts: "read" when she already has pages read to her.
  const [touring, setTouring] = useState(false);
  const startTour = () => { setTouring(voice.on ? "read" : "quiet"); voice.stop(); companion.close(); };

  // A link to one part of a page (/health#period) scrolls itself.
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">{t("skip")}</a>
      <Header />
      {LIVE ? null : <p className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-sm font-semibold text-amber-800 sm:text-base">{t("demo")}</p>}
      <main id="content" key={pathname} className="mx-auto w-full max-w-6xl flex-1 animate-page px-4 py-8 sm:px-6 sm:py-12">
        <Suspense fallback={<div className="skeleton mx-auto h-72 max-w-3xl" role="status" aria-label={t("loading")} />}>
          <Routes>
            <Route path="/" element={<Home onTour={startTour} />} />
            <Route path="/get-help" element={<GetHelp />} />
            <Route path="/my-request" element={<Track />} />
            <Route path="/health" element={<Health />} />
            <Route path="/rights" element={<Rights />} />
            <Route path="/resources" element={<Resources />} />
            <Route path="/safety" element={<Safety />} />
            <Route path="/account" element={<Account />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/volunteer" element={<Volunteer />} />
            <Route path="/volunteer-dashboard" element={<VolunteerDashboard />} />
            <Route path="/desk" element={<Desk />} />
            <Route path="/volunteer-register" element={<Navigate to="/volunteer" replace />} />
            <Route path="/government" element={<Navigate to="/rights" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      <Footer onTour={startTour} />
      {touring ? <Suspense fallback={null}><Tour aloud={touring === "read"} onClose={() => setTouring(false)} /></Suspense> : pathname === "/" && companion.view === "closed" ? <TourInvite onStart={startTour} /> : null}
      {touring ? null : <Companion />}
      <VoiceDock hidden={Boolean(touring)} />
    </div>
  );
}

export default App;
