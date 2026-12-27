import { Link } from "react-router-dom";
import { useLanguage } from "../i18n";
import { useMotion } from "../lib/motion";

function Footer({ onTour }) {
  const { t } = useLanguage();
  const { still, setStill } = useMotion();
  const item = "inline-flex min-h-[44px] items-center text-left text-plum-100 underline decoration-plum-300/60 underline-offset-4 hover:text-white";

  return (
    <footer className="mt-10 bg-plum-900 text-plum-100">
      <div className="ribbon" aria-hidden="true" />
      <div className="mx-auto grid max-w-6xl gap-x-8 gap-y-6 px-4 pb-28 pt-10 sm:grid-cols-3 sm:px-6">
        <div>
          <p className="text-2xl font-semibold text-white">SheRise</p>
          <p className="mt-2 max-w-[34ch]">{t("foot.about")}</p>
          <p className="mt-3 text-sm">{t("foot.by")}</p>
        </div>
        <nav aria-label={t("foot.support")} className="flex flex-col items-start">
          <Link className={item} to="/get-help">{t("nav.help")}</Link>
          <Link className={item} to="/my-request">{t("nav.track")}</Link>
          <Link className={item} to="/safety">{t("nav.safety")}</Link>
          <Link className={item} to="/resources">{t("nav.resources")}</Link>
        </nav>
        <div className="flex flex-col items-start">
          <button type="button" onClick={onTour} className={item}>{t("tour.replay")}</button>
          <button type="button" onClick={() => setStill(!still)} aria-pressed={still} className={item}>{still ? t("motion.on") : t("motion.off")}</button>
          <Link className={item} to="/volunteer">{t("home.volunteerCta")}</Link>
          <Link className={item} to="/desk">Support desk</Link>
        </div>
      </div>
    </footer>
  );
}
export default Footer;
