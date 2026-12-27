import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Chat, { formatTime } from "../components/Chat";
import Banner from "../components/Banner";
import Notice from "../components/Notice";
import Tag from "../components/Tag";
import { useLanguage } from "../i18n";
import { api } from "../lib/api";
import { useAccount } from "../lib/account";
import { clearHandoff, peekHandoff } from "../lib/session";



function Track() {
  const { t, errorText } = useLanguage();
  const { config } = useAccount();
  const [input, setInput] = useState("");
  // The code stays in memory. Closing or reloading the page forgets it.
  const [code, setCode] = useState(() => peekHandoff().code ?? "");
  const [request, setRequest] = useState(null);
  const [error, setError] = useState("");
  // Kept apart, so a background refresh cannot hide that her own action failed.
  const [actionError, setActionError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleted, setDeleted] = useState(false);

  useEffect(() => clearHandoff, []);

  useEffect(() => {
    if (!code) return undefined;
    let active = true;
    const load = async () => {
      if (document.hidden) return;
      try {
        const latest = await api.trackRequest(code);
        if (active) { setRequest(latest); setError(""); }
      } catch (problem) {
        if (!active) return;
        setError(errorText(problem));
        if (problem.status === 404) { setCode(""); setRequest(null); }
      }
    };
    load();
    const timer = setInterval(load, config.pollSeconds * 1000);
    return () => { active = false; clearInterval(timer); };
  }, [code, config.pollSeconds]);

  const run = async (action) => {
    setActionError("");
    try { return await action(); } catch (problem) { setActionError(errorText(problem)); return null; }
  };

  const close = () => { setCode(""); setRequest(null); setInput(""); setConfirmDelete(false); setActionError(""); };

  const changeConsent = () => run(async () => setRequest(await api.setConsent(code, !request.escalationConsent)));
  const remove = () => run(async () => { await api.deleteRequest(code); close(); setDeleted(true); });

  if (!request) {
    return (
      <div className="mx-auto max-w-xl">
        <Banner icon="mail" colour="bg-[#1f5fa8]" title={t("track.title")} text={t("track.lead")} />
        <form className="panel mt-7 space-y-5" autoComplete="off" onSubmit={(event) => {
          event.preventDefault();
          setDeleted(false);
          setError("");
          // A new string each time, so trying the same code again still runs.
          setCode("");
          setTimeout(() => setCode(input.trim()), 0);
        }}>
          {deleted ? <Notice tone="good">{t("track.deleted")}</Notice> : null}
          <label className="label">
            {t("track.code")}
            <input value={input} onChange={(event) => setInput(event.target.value.toUpperCase())} placeholder="XXXX-XXXX-XXXX" maxLength={20} spellCheck={false} autoCapitalize="characters" className="field text-xl tracking-wider" />
          </label>
          <Notice>{error}</Notice>
          <button type="submit" disabled={!input.trim()} className="btn-main">{t("track.open")}</button>
        </form>
        <p className="mt-5 text-ink-soft">{t("track.lost")} <Link to="/get-help" className="link">{t("nav.help")}</Link></p>
      </div>
    );
  }

  const closed = request.status === "Resolved";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1>{t(`status.${request.status}`)}</h1>
        <button type="button" onClick={close} className="btn-quiet">{t("track.close")}</button>
      </div>
      <Notice>{error}</Notice>

      <div className="grid items-start gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section className="panel">
          <h2 className="mb-4">{t("track.chat")}</h2>
          <Chat
            me="requester" messages={request.messages} closed={closed}
            onSend={async (text) => setRequest(await api.sendAsRequester(code, text))}
            seenAt={request.readByOther}
            labels={{ me: t("track.you"), other: request.volunteer ? `${request.volunteer.name} (${t(request.volunteer.role)})` : t("track.volunteer"), empty: t("track.empty"), write: t("track.write"), send: t("track.send") }}
          />
        </section>

        <div className="space-y-6">
          <section className="panel">
            <h2>{t("track.request")}</h2>
            <p className="mt-3 flex flex-wrap gap-2"><Tag>{t(request.category)}</Tag>{request.urgent ? <Tag tone="urgent">{t("help.urgent")}</Tag> : null}</p>
            <p className="mt-3 whitespace-pre-wrap [overflow-wrap:anywhere]">{request.description}</p>
          </section>

          <section className="panel">
            <h2>{t("track.sharing")}</h2>
            {request.escalation ? (
              <p className="mt-2">{t("track.shared")}</p>
            ) : (
              <>
                <p className="mt-2">{request.escalationConsent ? t("track.shareYes") : t("track.shareNo")}</p>
                {actionError && !confirmDelete ? <div className="mt-4"><Notice>{actionError}</Notice></div> : null}
                {closed ? null : <button type="button" onClick={changeConsent} className="btn-quiet mt-4">{request.escalationConsent ? t("track.stop") : t("track.allow")}</button>}
              </>
            )}
          </section>

          <section className="panel">
            <h2>{t("track.history")}</h2>
            <ol className="mt-3 space-y-3">
              {request.timeline.map((entry) => (
                <li key={entry.at + entry.label} className="border-l-[3px] border-plum-300 pl-3">
                  <p>{t(entry.label)}</p>
                  <p className="hint">{formatTime(entry.at)}</p>
                </li>
              ))}
            </ol>
          </section>

          {request.escalation ? null : confirmDelete ? (
            <section className="panel" role="alertdialog" aria-label={t("track.delete")}>
              <p className="font-semibold">{t("track.deleteAsk")}</p>
              {actionError ? <div className="mt-4"><Notice>{actionError}</Notice></div> : null}
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="button" onClick={remove} className="btn-alert">{t("track.deleteYes")}</button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="btn-quiet">{t("track.keep")}</button>
              </div>
            </section>
          ) : (
            <button type="button" onClick={() => setConfirmDelete(true)} className="link min-h-[44px]">{t("track.delete")}</button>
          )}
        </div>
      </div>
    </div>
  );
}

export default Track;
