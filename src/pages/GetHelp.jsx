import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Notice from "../components/Notice";
import { useLanguage } from "../i18n";
import { api } from "../lib/api";
import { CATEGORIES } from "../lib/categories";
import { clearHandoff, peekHandoff, setHandoff } from "../lib/session";

function GetHelp() {
  const { t, language, errorText } = useLanguage();
  const navigate = useNavigate();
  const headingRef = useRef(null);
  const [form, setForm] = useState(() => ({
    category: "", description: peekHandoff().description ?? "", location: "", urgent: false, escalationConsent: false,
    source: peekHandoff().description ? "Voice" : "Form"
  }));
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => clearHandoff, []);
  useEffect(() => { if (code) headingRef.current?.focus(); }, [code]);

  const set = (name) => (event) =>
    setForm((current) => ({ ...current, [name]: event.target.type === "checkbox" ? event.target.checked : event.target.value }));

  const submit = async (event) => {
    event.preventDefault();
    if (!form.category) return setError(t("help.choose"));
    if (form.description.trim().length < 5) return setError(t("help.short"));
    setError("");
    setSending(true);
    try {
      const result = await api.createRequest({ ...form, language });
      setCode(result.code);
      window.scrollTo(0, 0);
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setSending(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch { /* the code stays on screen to write down */ }
  };

  const open = () => {
    setHandoff({ code });
    navigate("/my-request");
  };

  if (code) {
    return (
      <section className="panel mx-auto max-w-2xl">
        <h1 ref={headingRef} tabIndex={-1} className="focus:outline-none">{t("help.doneTitle")}</h1>
        <p className="label mt-6">{t("help.code")}</p>
        <p data-testid="code" className="mt-2 select-all rounded-xl bg-plum-100 px-3 py-5 text-center text-[1.6rem] font-semibold tracking-wider text-plum-900 sm:text-4xl">{code}</p>
        <p className="mt-4 text-lg leading-relaxed">{t("help.codeText")}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={open} className="btn-main">{t("help.open")}</button>
          <button type="button" onClick={copy} className="btn-quiet">{copied ? t("help.copied") : t("help.copy")}</button>
        </div>
      </section>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1>{t("help.title")}</h1>
      <p className="mt-3 text-lg leading-relaxed">{t("help.lead")}</p>

      <form onSubmit={submit} className="panel mt-7 space-y-7" autoComplete="off" noValidate>
        <fieldset>
          <legend className="label">{t("help.type")}</legend>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {CATEGORIES.map((item) => (
              <label key={item} className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 ${form.category === item ? "border-plum-700 bg-plum-100 font-semibold" : "border-plum-300 hover:bg-plum-50"}`}>
                <input type="radio" name="category" value={item} checked={form.category === item} onChange={set("category")} className="h-5 w-5 shrink-0 accent-plum-700" />
                {t(item)}
              </label>
            ))}
          </div>
        </fieldset>

        <div>
          <label className="label" htmlFor="description">{t("help.what")}</label>
          <p id="what-hint" className="hint">{t("help.whatHint")}</p>
          <textarea id="description" aria-describedby="what-hint" value={form.description} onChange={set("description")} rows={6} maxLength={2000} className="field" />
        </div>

        <div>
          <label className="label" htmlFor="location">{t("help.where")}</label>
          <p id="where-hint" className="hint">{t("help.whereHint")}</p>
          <input id="location" aria-describedby="where-hint" value={form.location} onChange={set("location")} maxLength={80} className="field" />
        </div>

        <div className="space-y-4">
          {["urgent", "consent"].map((name) => {
            const field = name === "consent" ? "escalationConsent" : "urgent";
            return (
              <label key={name} className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" checked={form[field]} onChange={set(field)} className="mt-0.5 h-6 w-6 shrink-0 accent-plum-700" />
                <span>
                  <span className="label">{t(`help.${name}`)}</span>
                  <span className="hint">{t(`help.${name}Hint`)}</span>
                </span>
              </label>
            );
          })}
        </div>

        <Notice>{error}</Notice>
        <button type="submit" disabled={sending} className="btn-main w-full text-lg sm:w-auto sm:!px-8">{sending ? t("help.sending") : t("help.send")}</button>
      </form>
    </div>
  );
}

export default GetHelp;
