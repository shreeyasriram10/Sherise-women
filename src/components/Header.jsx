import { Link, NavLink } from "react-router-dom";
import { LANGUAGES, useLanguage } from "../i18n";
import { clearHandoff, setDeskKey } from "../lib/session";

const PAGES = [
  ["/get-help", "nav.help"],
  ["/my-request", "nav.track"],
  ["/health", "nav.health"],
  ["/rights", "nav.rights"],
  ["/volunteer", "nav.volunteer"]
];

function leaveQuickly() {
  clearHandoff();
  setDeskKey("");
  // "replace" swaps this page out, so the Back button does not return straight to it.
  window.location.replace("https://www.google.com/search?q=weather+today");
}

function Header() {
  const { t, language, setLanguage } = useLanguage();

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-plum-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2 sm:gap-4 sm:px-6">
          <Link to="/" className="mr-auto text-xl font-semibold text-plum-800 sm:text-2xl">SheRise</Link>
          <label>
            <span className="sr-only">{t("language")}</span>
            <select value={language} onChange={(event) => setLanguage(event.target.value)} className="min-h-[44px] rounded-lg border border-plum-300 bg-white px-1 font-semibold text-plum-800 sm:px-2">
              {LANGUAGES.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <a href="tel:112" aria-label={t("emergency")} className="btn-alert !px-3 sm:!px-5">
            <span className="sm:hidden">112</span><span className="hidden sm:inline">{t("emergency")}</span>
          </a>
          <button type="button" onClick={leaveQuickly} className="btn bg-plum-900 !px-3 text-white hover:bg-black sm:!px-5">{t("exit")}</button>
        </div>
      </header>
      <nav className="border-b border-plum-200 bg-white" aria-label="SheRise">
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-1 sm:px-4">
          {PAGES.map(([to, key]) => (
            <NavLink key={to} to={to} className={({ isActive }) =>
              `whitespace-nowrap border-b-[3px] px-2 py-3 font-semibold ${isActive ? "border-plum-700 text-plum-900" : "border-transparent text-ink-soft hover:text-plum-800"}`}>
              {t(key)}
            </NavLink>
          ))}
        </div>
      </nav>
    </>
  );
}

export default Header;
