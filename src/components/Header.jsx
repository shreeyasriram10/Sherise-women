import { Link, NavLink } from "react-router-dom";
import { LANGUAGES, useLanguage } from "../i18n";
import { useAccount } from "../lib/account";
import { api } from "../lib/api";
import { clearHandoff, setDeskKey } from "../lib/session";
import { stopSpeaking } from "../lib/speech";
import Icon from "./Icon";

const PAGES = [
  ["/get-help", "nav.help", "hand", "text-[#b4235a]"], ["/safety", "nav.safety", "shield", "text-[#2b6e3f]"], ["/resources", "nav.resources", "building", "text-[#a84a0c]"],
  ["/health", "nav.health", "heart", "text-[#b3261e]"], ["/rights", "nav.rights", "scale", "text-[#1f5fa8]"], ["/volunteer", "nav.volunteer", "people", "text-[#0b6b73]"]
];
export const homeFor = (user) => (user?.role === "volunteer" ? "/volunteer-dashboard" : "/dashboard");

function leaveQuickly() {
  clearHandoff();
  setDeskKey("");
  stopSpeaking();
  // "replace" swaps this page out, so the Back button does not return straight to it.
  window.location.replace("https://www.google.com/search?q=weather+today");
}

function Bell({ user, unread, label }) {
  return (
    <Link to={`${homeFor(user)}?tab=updates`} aria-label={`${label}: ${unread}`} className="relative flex h-11 w-9 items-center justify-center rounded-full text-plum-800 hover:bg-plum-100 sm:w-11">
      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9.5a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4s2-1.5 2-6.5M10 19.5a2.2 2.2 0 0 0 4 0" /></svg>
      {unread ? <span key={unread} className="absolute right-0 top-0.5 flex h-5 min-w-5 animate-pop items-center justify-center rounded-full bg-alert-600 px-1 text-xs font-semibold text-white">{unread > 9 ? "9+" : unread}</span> : null}
    </Link>
  );
}

function Header() {
  const { t, language, setLanguage } = useLanguage();
  const { user, unread } = useAccount();
  const change = (next) => {
    setLanguage(next);
    if (user) api.updateMe({ language: next }).catch(() => {});
  };

  return (
    <>
      <div className="ribbon" aria-hidden="true" />
      <header className="glass sticky top-0 z-30 !rounded-none !border-x-0 !border-t-0 !shadow-none">
        <div className="mx-auto flex max-w-6xl items-center gap-1.5 px-3 py-2 sm:gap-3 sm:px-6">
          <Link to="/" className="mr-auto text-xl font-semibold tracking-tight text-plum-800 sm:text-2xl">SheRise</Link>
          {user ? <Bell user={user} unread={unread} label={t("nav.updates")} /> : null}
          <label>
            <span className="sr-only">{t("language")}</span>
            <select value={language} onChange={(event) => change(event.target.value)} className="min-h-[44px] rounded-full border border-plum-300 bg-white/80 px-1.5 text-sm font-semibold text-plum-800 sm:px-3 sm:text-base">
              {LANGUAGES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <a href="tel:112" aria-label={t("emergency")} className="btn-alert !px-3 sm:!px-5"><span className="sm:hidden">112</span><span className="hidden sm:inline">{t("emergency")}</span></a>
          <button type="button" onClick={leaveQuickly} className="btn bg-plum-900 !px-3 text-white hover:bg-black sm:!px-5">{t("exit")}</button>
        </div>
      </header>
      <nav className="border-b border-plum-200/70 bg-white/50" aria-label="SheRise">
        <div className="mx-auto flex max-w-6xl items-center gap-1 overflow-x-auto px-1 sm:px-4">
          {[[user ? homeFor(user) : "/account", user ? "nav.dashboard" : "nav.signin", "person", "text-[#4a3fa3]"], ...PAGES].map(([to, key, icon, colour]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `relative flex items-center gap-1.5 whitespace-nowrap px-2.5 py-3 font-semibold transition-colors after:absolute after:inset-x-2.5 after:bottom-0 after:h-[3px] after:origin-left after:rounded-full after:bg-plum-700 after:transition-transform after:duration-300 ${isActive ? "text-plum-900 after:scale-x-100" : "text-ink-soft after:scale-x-0 hover:text-plum-800 hover:after:scale-x-100"}`}>
              <Icon name={icon} className={`h-6 w-6 ${colour}`} />{t(key)}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
}
export default Header;
