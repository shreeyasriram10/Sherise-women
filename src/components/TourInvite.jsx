import { useState } from "react";
import { useLanguage } from "../i18n";
import { isTourSeen, saveTourSeen } from "../lib/session";

/** A small offer in the corner. It never covers the page or takes the keyboard. */
function TourInvite({ onStart }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(() => !isTourSeen());
  if (!open) return null;
  const close = () => { saveTourSeen(); setOpen(false); };
  return (
    <aside className="glass fixed inset-x-3 bottom-24 z-20 animate-sheet !bg-white/95 p-4 sm:bottom-5 sm:left-auto sm:right-5 sm:w-80" aria-label={t("tour.name")}>
      <p className="font-semibold text-plum-900">{t("tour.invite")}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={() => { close(); onStart(); }} className="btn-main !px-5">{t("tour.start")}</button>
        <button type="button" onClick={close} className="btn-quiet !px-5">{t("tour.no")}</button>
      </div>
    </aside>
  );
}
export default TourInvite;
