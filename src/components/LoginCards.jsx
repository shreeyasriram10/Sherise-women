import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useLanguage } from "../i18n";
import { useAccount } from "../lib/account";
import { api } from "../lib/api";
import { homeFor } from "./Header";
import Icon from "./Icon";
import Notice from "./Notice";

const LOGINS = [
  { role: "member", icon: "person", colour: "from-[#b4235a] to-[#7d1a48]", register: "/account?mode=register" },
  { role: "volunteer", icon: "people", colour: "from-[#0b6b73] to-[#1f5fa8]", register: "/volunteer" }
];

/** The two logins, side by side. A demo button shows only where the server has demo accounts switched on. */
function LoginCards() {
  const { t, errorText } = useLanguage();
  const { user, setUser, config } = useAccount();
  const navigate = useNavigate();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  if (user) return null;
  const openDemo = async (role) => {
    setBusy(role); setError("");
    try { const { user: demo } = await api.demoLogin(role); setUser(demo); navigate(homeFor(demo)); } catch (problem) { setError(errorText(problem)); } finally { setBusy(""); }
  };
  return (
    <div>
      <ul className="grid gap-4 sm:grid-cols-2">
        {LOGINS.map(({ role, icon, colour, register }) => (
          <li key={role} className={`flex flex-col rounded-[2rem] bg-gradient-to-br p-6 text-white shadow-lift ${colour}`}>
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20"><Icon name={icon} className="h-10 w-10" /></span>
            <h2 className="mt-4 !text-white">{t(`login.${role}`)}</h2>
            <p className="mt-1 flex-1 text-lg">{t(`login.${role}Text`)}</p>
            <Link to={`/account?as=${role}#login`} className="btn mt-5 w-full bg-white text-lg text-plum-900 hover:bg-plum-100">{t("nav.signin")}</Link>
            <Link to={register} className="btn mt-2 w-full border-2 border-white/80 text-white hover:bg-white/15">{role === "member" ? t("account.toRegister") : t("home.volunteerCta")}</Link>
            {config.demo ? <button type="button" disabled={Boolean(busy)} onClick={() => openDemo(role)} className="btn mt-2 w-full bg-marigold-300 text-plum-900 hover:bg-marigold-100">{busy === role ? t("wait") : t(`login.${role}Demo`)}</button> : null}
          </li>
        ))}
      </ul>
      {config.demo ? <p className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 font-semibold text-amber-800">{t("login.demoNote")}</p> : null}
      <div className="mt-3"><Notice>{error}</Notice></div>
    </div>
  );
}
export default LoginCards;
