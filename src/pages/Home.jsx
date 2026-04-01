import { Link } from "react-router-dom";
import { useState } from "react";

const imageUrls = {
  voice: "https://images.unsplash.com/photo-1559839734-2b71ea197ec2?q=80&w=1200",
  help: "https://images.unsplash.com/photo-1517486808906-6ca8b3f04846?q=80&w=1200",
  government: "https://images.unsplash.com/photo-1575505586569-646b2ca898fc?q=80&w=1200"
};

function Home() {
  const [platformMode, setPlatformMode] = useState("online");

  return (
    <div className="h-full flex flex-col overflow-hidden relative">
      {/* NAVBAR HEADER */}
      <nav className="bg-white/70 backdrop-blur border-b border-purple-100/30 px-4 sm:px-6 lg:px-8 py-4 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          {/* LEFT: Logo */}
          <h1 className="text-2xl sm:text-3xl font-bold text-purple-900">SheRise</h1>

          {/* CENTER: Mode Toggle */}
          <div className="flex items-center gap-2 bg-white/80 rounded-full p-1 shadow-sm border border-purple-100/40">
            <label className="text-xs font-semibold text-gray-700 px-2">Mode</label>
            <div className="flex gap-1">
              <button
                onClick={() => setPlatformMode("online")}
                className={`px-3 py-1 text-xs font-semibold rounded-full transition-all duration-300 ${
                  platformMode === "online"
                    ? "bg-emerald-100 text-emerald-800 shadow-sm"
                    : "text-gray-600 hover:text-gray-800"
                }`}
              >
                🟢 Online
              </button>
              <button
                onClick={() => setPlatformMode("offline")}
                className={`px-3 py-1 text-xs font-semibold rounded-full transition-all duration-300 ${
                  platformMode === "offline"
                    ? "bg-slate-200 text-slate-800 shadow-sm"
                    : "text-gray-600 hover:text-gray-800"
                }`}
              >
                ⚫ Offline
              </button>
            </div>
          </div>

          {/* RIGHT: Empty space for balance */}
          <div className="w-20"></div>
        </div>
      </nav>

      {/* OFFLINE BANNER */}
      {platformMode === "offline" && (
        <div className="bg-slate-100/90 backdrop-blur border-b border-slate-300 px-4 py-2 text-center text-xs sm:text-sm font-semibold text-slate-700 animate-slide-down">
          Offline mode enabled — limited features available, your data remains secure.
        </div>
      )}

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col items-center justify-center overflow-hidden">
      <section className="relative mb-4 mt-2 w-full overflow-hidden rounded-[28px] p-3 text-center fade-up sm:p-4">
        <div className="pointer-events-none absolute left-1/2 top-8 h-44 w-44 -translate-x-1/2 rounded-full bg-pink-300/35 blur-3xl" />
        <h1 className="relative mb-2 text-3xl font-bold text-purple-800 sm:text-4xl">AI Offline Platform for Women</h1>
        <p className="relative mx-auto mt-2 max-w-2xl text-sm text-gray-600 sm:text-base">
          Every woman's voice matters. Every story deserved to be heard.
        </p>
      </section>

      <section className="mt-4 grid w-full max-w-6xl grid-cols-1 gap-5 self-center md:grid-cols-3 md:gap-8">
        <Link to="/health" className="block cursor-pointer">
          <article className="tier-card relative h-[260px] overflow-hidden p-8 shadow-lg fade-up lg:h-[280px]">
            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-white/10 to-violet-100/20" />
            <div className="relative flex h-full items-center justify-between gap-6">
              <div className="flex max-w-[60%] flex-col gap-3">
                <span className="mb-1 inline-flex h-8 w-8 items-center justify-center rounded-full bg-purple-200 text-sm font-bold text-purple-800">
                  1
                </span>
                <div>
                  <h2 className="mb-2 text-xl font-bold text-purple-800">Voice & Health Support</h2>
                  <p className="text-sm leading-snug text-gray-600">
                    Women can speak in any language and get support for periods, pregnancy, and health - fully anonymously.
                  </p>
                </div>
              </div>
              <div className="h-[120px] w-[120px] flex-shrink-0 overflow-hidden rounded-xl shadow-md">
                <img src={imageUrls.voice} alt="Women health support" className="h-[120px] w-[120px] object-cover rounded-xl" />
              </div>
            </div>
          </article>
        </Link>

        <Link to="/volunteer" className="block cursor-pointer">
          <article className="tier-card relative h-[260px] overflow-hidden p-8 shadow-lg fade-up lg:h-[280px]" style={{ animationDelay: "120ms" }}>
            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-white/10 to-violet-100/20" />
            <div className="relative flex h-full items-center justify-between gap-6">
              <div className="flex max-w-[60%] flex-col gap-3">
                <span className="mb-1 inline-flex h-8 w-8 items-center justify-center rounded-full bg-purple-200 text-sm font-bold text-purple-800">
                  2
                </span>
                <div>
                  <h2 className="mb-2 text-xl font-bold text-purple-800">Volunteer Support Network</h2>
                  <p className="text-sm leading-snug text-gray-600">
                    Connect with verified women-focused NGOs, lawyers, and helpers who protect your identity.
                  </p>
                </div>
              </div>
              <div className="h-[120px] w-[120px] flex-shrink-0 overflow-hidden rounded-xl shadow-md">
                <img src={imageUrls.help} alt="Volunteer support network" className="h-[120px] w-[120px] object-cover rounded-xl" />
              </div>
            </div>
          </article>
        </Link>

        <Link to="/government" className="block cursor-pointer">
          <article className="tier-card relative h-[260px] overflow-hidden p-8 shadow-lg fade-up lg:h-[280px]" style={{ animationDelay: "240ms" }}>
            <div className="absolute inset-0 bg-gradient-to-br from-white/40 via-white/10 to-violet-100/20" />
            <div className="relative flex h-full items-center justify-between gap-6">
              <div className="flex max-w-[60%] flex-col gap-3">
                <span className="mb-1 inline-flex h-8 w-8 items-center justify-center rounded-full bg-purple-200 text-sm font-bold text-purple-800">
                  3
                </span>
                <div>
                  <h2 className="mb-2 text-xl font-bold text-purple-800">Government & Legal Link</h2>
                  <p className="text-sm leading-snug text-gray-600">
                    Access women&apos;s helplines and welfare schemes for safety, justice, and legal support.
                  </p>
                </div>
              </div>
              <div className="h-[120px] w-[120px] flex-shrink-0 overflow-hidden rounded-xl shadow-md">
                <img src={imageUrls.government} alt="Government building support" className="h-[120px] w-[120px] object-cover rounded-xl" />
              </div>
            </div>
          </article>
        </Link>
      </section>

      <footer className="mt-3 rounded-2xl bg-white/55 p-3 text-center text-xs font-medium text-gray-600 shadow-[0_10px_30px_rgba(139,92,246,0.12)] sm:text-sm">
        ✔ Women-first care &nbsp;&nbsp; ✔ 100% Anonymous &nbsp;&nbsp; ✔ Verified Volunteers Only
      </footer>

      {/* TEAM NAME - BOTTOM RIGHT */}
      <div className="fixed bottom-4 right-4 z-30 text-xs font-semibold text-gray-500 opacity-70 pointer-events-none">
        Built by Team Checkmates
      </div>
      </div>
    </div>
  );
}

export default Home;