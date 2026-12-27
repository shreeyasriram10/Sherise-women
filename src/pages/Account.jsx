import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import Guide from "../components/Guide";
import { homeFor } from "../components/Header";
import VoiceInput from "../components/VoiceInput";
import Banner from "../components/Banner";
import LoginCards from "../components/LoginCards";
import Notice from "../components/Notice";
import { useLanguage } from "../i18n";
import { useAccount } from "../lib/account";
import { api } from "../lib/api";

export function RecoveryCode({ code, onDone, children }) {
  const { t } = useLanguage();
  const [noted, setNoted] = useState(false);
  return (
    <section className="panel mx-auto max-w-2xl">
      <Guide name="asha" view="half" action="celebrate" className="-mt-2 mb-2 h-44 w-36" />
      <h1>{t("account.ready")}</h1>
      {children}
      <p className="label mt-5">{t("account.recovery")}</p>
      <p data-testid="recovery" data-noread className="mt-2 select-all rounded-2xl bg-plum-100 px-3 py-5 text-center text-[1.6rem] font-semibold tracking-wider text-plum-900 sm:text-4xl">{code}</p>
      <p className="mt-4 text-lg leading-relaxed">{t("account.recoveryText")}</p>
      <label className="mt-5 flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" checked={noted} onChange={(event) => setNoted(event.target.checked)} className="h-6 w-6 accent-plum-700" />{t("account.noted")}</label>
      <button type="button" disabled={!noted} onClick={onDone} className="btn-main mt-4">{t("account.continue")}</button>
    </section>
  );
}

function Account() {
  const { t, language, errorText } = useLanguage();
  const { user, setUser } = useAccount();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const mode = ["register", "reset"].includes(params.get("mode")) ? params.get("mode") : "signin";
  const as = ["member", "volunteer"].includes(params.get("as")) ? params.get("as") : "";
  const [form, setForm] = useState({ username: "", password: "", displayName: "", recoveryCode: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [recovery, setRecovery] = useState(null);

  if (recovery) return <RecoveryCode code={recovery.code} onDone={() => { if (recovery.user) { setUser(recovery.user); navigate(homeFor(recovery.user), { replace: true }); } else { setRecovery(null); setParams({}); } }} />;
  if (user) return <Navigate to={homeFor(user)} replace />;

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "signin") { const result = await api.login(form); setUser(result.user); navigate(homeFor(result.user), { replace: true }); return; }
      if (mode === "register") { const result = await api.register({ ...form, language }); setRecovery({ code: result.recoveryCode, user: result.user }); }
      else setRecovery({ code: (await api.reset(form)).recoveryCode });
      setForm((current) => ({ ...current, password: "" }));
    } catch (problem) { setError(errorText(problem)); } finally { setBusy(false); }
  };
  const field = (name, props) => <input name={name} value={form[name]} onChange={(event) => setForm({ ...form, [name]: event.target.value })} required className="field" {...props} />;
  const go = (next) => { setError(""); setParams(next ? { mode: next } : {}); };

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <Banner icon={as === "volunteer" ? "people" : "person"} colour={mode === "reset" ? "bg-[#a84a0c]" : as === "volunteer" ? "bg-[#0b6b73]" : "bg-[#b4235a]"} title={as && mode === "signin" ? `${t("account.signin")}: ${t(`login.${as}`)}` : t(`account.${mode}`)} text={t(mode === "signin" ? "login.pick" : `account.${mode}Text`)} />
      {mode === "signin" && !as ? <LoginCards /> : null}
      <div className="grid items-end gap-6 md:grid-cols-[1.4fr_1fr]">
      <div id="login" className="scroll-mt-24">
        <form onSubmit={submit} className="panel space-y-5">
          {mode === "register" ? <label className="label">{t("account.name")}<span className="hint block">{t("account.nameHint")}</span><VoiceInput name="displayName" value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} required maxLength={60} minLength={2} autoComplete="off" /></label> : null}
          <label className="label">{t("account.username")}{mode === "register" ? <span className="hint block">{t("account.usernameHint")}</span> : null}{field("username", { maxLength: 30, autoComplete: "username", autoCapitalize: "none", spellCheck: false })}</label>
          {mode === "reset" ? <label className="label">{t("account.recovery")}{field("recoveryCode", { maxLength: 20, autoComplete: "off", autoCapitalize: "characters" })}</label> : null}
          <label className="label">{mode === "reset" ? t("account.newPassword") : t("account.password")}{mode === "signin" ? null : <span className="hint block">{t("account.passwordHint")}</span>}{field("password", { type: "password", minLength: mode === "signin" ? undefined : 8, maxLength: 200, autoComplete: mode === "signin" ? "current-password" : "new-password" })}</label>
          <Notice>{error}</Notice>
          <button type="submit" disabled={busy} className="btn-main w-full sm:w-auto">{busy ? t("wait") : t(`account.${mode}Button`)}</button>
        </form>
        <p className="mt-5 flex flex-wrap gap-x-6">
          {mode !== "register" ? <button type="button" onClick={() => go("register")} className="link min-h-[44px] py-2">{t("account.toRegister")}</button> : null}
          {mode !== "signin" ? <button type="button" onClick={() => go("")} className="link min-h-[44px] py-2">{t("account.toSignin")}</button> : null}
          {mode === "signin" ? <button type="button" onClick={() => go("reset")} className="link min-h-[44px] py-2">{t("account.toReset")}</button> : null}
          <Link to="/volunteer" className="link min-h-[44px] py-2">{t("home.volunteerCta")}</Link>
          {as ? <button type="button" onClick={() => go("")} className="link min-h-[44px] py-2">{t("login.both")}</button> : null}
        </p>
        <p className="mt-2 text-ink-soft">{t("account.optional")} <Link to="/get-help" className="link">{t("nav.help")}</Link></p>
      </div>
      <Guide name="asha" action={mode === "register" ? "explain" : "wave"} className="mx-auto hidden h-[420px] w-full md:block" />
      </div>
    </div>
  );
}
export default Account;
