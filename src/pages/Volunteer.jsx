import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Guide from "../components/Guide";
import Notice from "../components/Notice";
import { useLanguage } from "../i18n";
import { useAccount } from "../lib/account";
import { useCompanionForm } from "../companion/forms";
import { api } from "../lib/api";
import { CATEGORIES, LICENSED_ROLES, VOLUNTEER_ROLES } from "../lib/categories";
import { RecoveryCode } from "./Account";
import VoiceInput from "../components/VoiceInput";

const EMPTY = {
  displayName: "", phone: "", email: "", location: "", languages: "", role: "General volunteer", categories: [], experience: "", qualifications: "",
  organization: "", intro: "", availability: "", username: "", password: "", consent: false
};
const STEPS = ["About you", "How you can help", "Your account"];

function Volunteer() {
  const { t, errorText } = useLanguage();
  const { user, setUser } = useAccount();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  const text = (max, min, required = true) => ({ kind: "text", max, min, required });
  useCompanionForm("becoming a volunteer", {
    enabled: !result && !user, values: form, byHand: ["Mobile number", "Email", "Username", "Password", "The volunteer promise", "Pressing send"],
    fields: {
      displayName: text(60, 2), location: text(80, 2), languages: text(120, 2), availability: text(120, 2), role: { kind: "choice", options: VOLUNTEER_ROLES, required: true }, categories: { kind: "many", options: CATEGORIES, required: true },
      experience: text(1000, 20), qualifications: text(300, 0, LICENSED_ROLES.includes(form.role)), organization: text(120, 0, false), intro: text(300, 10)
    },
    set: (answers) => { setForm((current) => ({ ...current, ...answers })); setStep(Object.keys(answers).some((name) => ["displayName", "location", "languages", "availability"].includes(name)) ? 0 : 1); },
    // Back to the first thing only she can fill in.
    show: () => setStep(form.phone && form.email ? 2 : 0)
  });

  if (result) {
    return (
      <RecoveryCode code={result.recoveryCode} onDone={() => { setUser(result.user); navigate("/volunteer-dashboard"); }}>
        <p className="mt-3 text-lg">{t("Your application is with our desk. Next, upload your identity proof from your dashboard. A person will check it.")}</p>
      </RecoveryCode>
    );
  }
  if (user) {
    return (
      <section className="panel mx-auto max-w-2xl space-y-4">
        <h1>{user.role === "volunteer" ? t("You have already applied") : t("You are signed in as a member")}</h1>
        <p>{user.role === "volunteer" ? t("See your application and requests on your dashboard.") : t("To volunteer, sign out first and apply with a separate account. This keeps your own requests private.")}</p>
        {user.role === "volunteer" ? <Link to="/volunteer-dashboard" className="btn-main">{t("Open the dashboard")}</Link> : null}
      </section>
    );
  }

  const set = (event) => { const { name, type, checked, value } = event.target; setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value })); };
  const input = (name, label, props = {}, hint = "") => {
    const Box = props.type || name === "username" ? "input" : VoiceInput;
    return (
    <label className="label">{t(label)}{hint ? <span className="hint block">{t(hint)}</span> : null}<Box name={name} value={form[name]} onChange={set} required {...props} className="field" /></label>
    );
  };
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (step === 1 && !form.categories.length) return setError(t("Choose at least one kind of help."));
    if (step < 2) { setStep(step + 1); return window.scrollTo(0, 0); }
    setSending(true);
    try { setResult(await api.applyVolunteer(form)); window.scrollTo(0, 0); } catch (problem) { setError(errorText(problem)); } finally { setSending(false); }
  };

  return (
    <div className="mx-auto grid max-w-5xl items-start gap-8 lg:grid-cols-[1fr_1.7fr]">
      <div className="min-w-0 lg:sticky lg:top-24">
        <h1>{t("Volunteer with SheRise")}</h1>
        <p className="mt-3 leading-relaxed">{t("You will read requests from women who may be in danger, and write back to them. A person at our desk checks every application before you can see any request.")}</p>
        <p className="mt-3">{t("Already applied?")} <Link to="/account?as=volunteer" className="link">{t("account.signin")}</Link></p>
        <Guide name="nila" action={["wave", "explain", "pointRight"][step]} className="mx-auto mt-4 hidden h-80 w-full lg:block" />
      </div>
      <form onSubmit={submit} className="panel">
        <ol className="mb-6 grid grid-cols-3 gap-2">
          {STEPS.map((name, index) => (
            <li key={name} aria-current={index === step ? "step" : undefined}>
              <span className={`block h-2 rounded-full transition-colors duration-500 ${index <= step ? "bg-gradient-to-r from-plum-600 to-marigold-500" : "bg-plum-100"}`} />
              <span className={`mt-1.5 block text-sm ${index <= step ? "font-semibold text-plum-900" : "text-ink-soft"}`}>{t(name)}</span>
            </li>
          ))}
        </ol>
        <div key={step} className="animate-page space-y-5">
          {step === 0 ? (
            <div className="grid gap-5 sm:grid-cols-2">
              {input("displayName", "Full name", { autoComplete: "name", minLength: 2, maxLength: 60 }, "As on your identity proof. Members see your first name.")}
              {input("location", "Town or district", { minLength: 2, maxLength: 80 }, "Only the desk sees this.")}
              {input("phone", "Mobile number", { type: "tel", autoComplete: "tel", maxLength: 20 })}
              {input("email", "Email", { type: "email", autoComplete: "email", maxLength: 120 })}
              {input("languages", "Languages you speak", { placeholder: t("Tamil, English"), minLength: 2, maxLength: 120 })}
              {input("availability", "When are you free?", { placeholder: t("Weekday evenings"), minLength: 2, maxLength: 120 })}
            </div>
          ) : step === 1 ? (
            <>
              <label className="label">{t("Kind of volunteer")}<select name="role" value={form.role} onChange={set} className="field">{VOLUNTEER_ROLES.map((role) => <option key={role} value={role}>{t(role)}</option>)}</select></label>
              {LICENSED_ROLES.includes(form.role) ? <Notice tone="wait">{t(`Members will see "General volunteer" until our desk has checked your qualification. You can upload proof after applying.`)}</Notice> : null}
              <fieldset data-field="categories">
                <legend className="label">{t("What can you help with?")}</legend>
                <p className="hint">{t("You will only see these kinds of request.")}</p>
                <div className="mt-2 grid gap-x-4 sm:grid-cols-2">
                  {CATEGORIES.map((name) => <label key={name} className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" checked={form.categories.includes(name)} onChange={(event) => setForm((current) => ({ ...current, categories: event.target.checked ? [...current.categories, name] : current.categories.filter((item) => item !== name) }))} className="h-5 w-5 shrink-0 accent-plum-700" />{t(name)}</label>)}
                </div>
              </fieldset>
              <label className="label">{t("Your experience")}<span className="hint block">{t("Where you have worked with women in need, and how our desk can confirm it.")}</span><VoiceInput as="textarea" name="experience" value={form.experience} onChange={set} rows={4} required minLength={20} maxLength={1000} className="field" /></label>
              {input("qualifications", "Qualifications", { required: LICENSED_ROLES.includes(form.role), maxLength: 300, placeholder: t("Degree, licence or registration number") })}
              {input("organization", "Organisation (optional)", { required: false, autoComplete: "organization", maxLength: 120 })}
              <label className="label">{t("Short introduction")}<VoiceInput as="textarea" name="intro" value={form.intro} onChange={set} rows={2} required minLength={10} maxLength={300} className="field" /></label>
            </>
          ) : (
            <>
              {input("username", "Username", { minLength: 3, maxLength: 30, autoComplete: "username", autoCapitalize: "none", spellCheck: false }, "Letters, numbers, dots and dashes.")}
              {input("password", "Password", { type: "password", minLength: 8, maxLength: 200, autoComplete: "new-password" }, "At least 8 characters.")}
              <label className="flex cursor-pointer items-start gap-3"><input type="checkbox" name="consent" checked={form.consent} onChange={set} required className="mt-0.5 h-6 w-6 shrink-0 accent-plum-700" /><span>{t("I will keep every request private, never ask a woman for her name or address unless she offers it, never ask for money, and tell her to call 112 if she is in danger.")}</span></label>
              <p className="hint">{t("Only the support desk can see your contact details and documents.")}</p>
            </>
          )}
          <Notice>{error}</Notice>
          <div className="flex flex-wrap gap-3">
            {step ? <button type="button" onClick={() => { setError(""); setStep(step - 1); }} className="btn-quiet">{t("Back")}</button> : null}
            <button type="submit" data-companion-send disabled={sending} className="btn-main">{step < 2 ? t("Next") : sending ? t("Sending…") : t("Send application")}</button>
          </div>
        </div>
      </form>
    </div>
  );
}
export default Volunteer;
