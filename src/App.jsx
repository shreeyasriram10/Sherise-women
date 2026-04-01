import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import EmergencyButton from "./components/EmergencyButton";
import TrustSafetyBanner from "./components/TrustSafetyBanner";
import Home from "./pages/Home";
import Health from "./pages/Health";
import Volunteer from "./pages/Volunteer";
import VolunteerRegister from "./pages/VolunteerRegister";
import VolunteerDashboard from "./pages/VolunteerDashboard";
import Government from "./pages/Government";

function App() {
  const location = useLocation();
  const isHomePage = location.pathname === "/";

  return (
    <div className={`relative flex min-h-screen flex-col text-purple-900 ${isHomePage ? "h-screen overflow-hidden" : "overflow-auto"}`}>
      <div className="pointer-events-none absolute inset-0 star-layer" />
      <div className="pointer-events-none absolute -left-24 top-20 h-72 w-72 rounded-full bg-pink-300/35 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 top-12 h-72 w-72 rounded-full bg-purple-300/35 blur-3xl" />
      <div className="pointer-events-none absolute bottom-8 left-1/3 h-56 w-56 rounded-full bg-violet-200/40 blur-3xl" />
      <Navbar />
      <TrustSafetyBanner />
      <main className={`relative mx-auto flex-1 w-full max-w-7xl px-4 py-0 sm:px-6 lg:px-8 ${isHomePage ? "overflow-hidden" : "overflow-visible"}`}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/health" element={<Health />} />
          <Route path="/volunteer" element={<Volunteer />} />
          <Route path="/volunteer-register" element={<VolunteerRegister />} />
          <Route path="/volunteer-dashboard" element={<VolunteerDashboard />} />
          <Route path="/government" element={<Government />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <EmergencyButton />
    </div>
  );
}

export default App;