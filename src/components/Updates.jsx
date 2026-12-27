import { useNavigate } from "react-router-dom";
import { useLanguage } from "../i18n";
import { useAccount } from "../lib/account";
import { api } from "../lib/api";
import { formatTime } from "./Chat";
import { homeFor } from "./Header";

const TAB_FOR = { application: "profile", "checkin-missed": "safety", "new-request": "requests" };

function Updates() {
  const { t } = useLanguage();
  const { user, notifications, unread, loadNotifications } = useAccount();
  const navigate = useNavigate();

  const open = async (entry) => {
    if (!entry.readAt) { await api.markRead(entry.id).catch(() => {}); loadNotifications(); }
    const tab = TAB_FOR[entry.type] ?? (user.role === "volunteer" ? "mine" : "requests");
    if (entry.type !== "announcement") navigate(`${homeFor(user)}?tab=${tab}${entry.caseId ? `&open=${entry.caseId}` : ""}`);
  };

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>{t("nav.updates")}</h2>
        {unread ? <button type="button" onClick={async () => { await api.markRead().catch(() => {}); loadNotifications(); }} className="btn-quiet">{t("updates.readAll")}</button> : null}
      </div>
      {notifications.length ? (
        <ul className="mt-4 space-y-2">
          {notifications.map((entry) => (
            <li key={entry.id}>
              <button type="button" onClick={() => open(entry)} className={`flex w-full items-start gap-3 rounded-2xl border px-4 py-3 text-left transition hover:border-plum-600 ${entry.readAt ? "border-plum-200/70 bg-white/60" : "border-plum-300 bg-white"}`}>
                <span className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${entry.readAt ? "bg-plum-200" : "bg-alert-600"}`} aria-hidden="true" />
                <span>
                  <span className={entry.readAt ? "" : "font-semibold"}>{entry.readAt ? null : <span className="sr-only">{t("updates.new")}: </span>}{entry.type === "announcement" ? entry.text : t(`update.${entry.type}`)}{entry.caseId ? ` (${entry.caseId})` : ""}</span>
                  <span className="hint block">{formatTime(entry.at)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="panel mt-4">{t("updates.empty")}</p>}
      <p className="hint mt-4">{t("updates.note")}</p>
    </section>
  );
}
export default Updates;
