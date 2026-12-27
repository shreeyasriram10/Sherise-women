import { useState } from "react";
import { useLanguage } from "../i18n";
import { api } from "../lib/api";
import Notice from "./Notice";
import VoiceInput from "./VoiceInput";

/** Reports go to the support desk only. Blocking ends the contact straight away. */
function ReportBlock({ id, who, onChange }) {
  const { t, errorText } = useLanguage();
  const [step, setStep] = useState("");
  const [details, setDetails] = useState("");
  const [message, setMessage] = useState(null);

  const run = async (action, done) => {
    try { await action(); setStep(""); setDetails(""); setMessage({ tone: "good", text: t(done) }); onChange?.(); } catch (problem) { setMessage({ tone: "error", text: errorText(problem) }); }
  };

  return (
    <div className="space-y-3">
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      {step === "report" ? (
        <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); run(() => api.caseAction(id, "report", { details }), "report.done"); }}>
          <label className="label">{t("report.what")}<span className="hint block">{t("report.private")}</span>
            <VoiceInput as="textarea" value={details} onChange={(event) => setDetails(event.target.value)} rows={3} required minLength={5} maxLength={1000} className="field" /></label>
          <div className="flex flex-wrap gap-2"><button type="submit" className="btn-alert">{t("report.send")}</button><button type="button" onClick={() => setStep("")} className="btn-quiet">{t("cancel")}</button></div>
        </form>
      ) : step === "block" ? (
        <div role="alertdialog" aria-label={t("block.button")}>
          <p className="font-semibold">{t(`block.ask.${who}`)}</p>
          <div className="mt-3 flex flex-wrap gap-2"><button type="button" onClick={() => run(() => api.caseAction(id, "block"), "block.done")} className="btn-alert">{t("block.yes")}</button><button type="button" onClick={() => setStep("")} className="btn-quiet">{t("cancel")}</button></div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setStep("report")} className="btn-quiet">{t("report.button")}</button><button type="button" onClick={() => setStep("block")} className="btn-quiet">{t("block.button")}</button></div>
      )}
    </div>
  );
}
export default ReportBlock;
