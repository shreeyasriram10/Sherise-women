import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Header from "./components/Header";
import Footer from "./components/Footer";
import Desk from "./pages/Desk";
import GetHelp from "./pages/GetHelp";
import Health from "./pages/Health";
import Home from "./pages/Home";
import Rights from "./pages/Rights";
import Track from "./pages/Track";
import Volunteer from "./pages/Volunteer";
import VolunteerDashboard from "./pages/VolunteerDashboard";
import { useLanguage } from "./i18n";

// Set VITE_LIVE=true only when approved volunteers are really answering requests.
const LIVE = import.meta.env.VITE_LIVE === "true";

function App() {
  const { pathname, hash } = useLocation();
  const { t } = useLanguage();

  // A link to one guide (/health#period) scrolls itself.
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-white focus:p-3">{t("skip")}</a>
      <Header />
      {LIVE ? null : <p className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-center font-semibold text-amber-800">{t("demo")}</p>}
      <main id="content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/get-help" element={<GetHelp />} />
          <Route path="/my-request" element={<Track />} />
          <Route path="/health" element={<Health />} />
          <Route path="/rights" element={<Rights />} />
          <Route path="/volunteer" element={<Volunteer />} />
          <Route path="/volunteer-dashboard" element={<VolunteerDashboard />} />
          <Route path="/desk" element={<Desk />} />
          <Route path="/volunteer-register" element={<Navigate to="/volunteer" replace />} />
          <Route path="/government" element={<Navigate to="/rights" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export default App;
