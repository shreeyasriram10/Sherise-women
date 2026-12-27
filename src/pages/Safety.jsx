import { Link } from "react-router-dom";
import Guide from "../components/Guide";
import Helplines from "../components/Helplines";
import { SafetyTools } from "../components/SafetyTools";
import { useLanguage } from "../i18n";
import { useAccount } from "../lib/account";

function Safety() {
  const { t } = useLanguage();
  const { user } = useAccount();
  return (
    <div className="space-y-12">
      <section className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="rounded-3xl border-2 border-alert-200 bg-alert-50 p-6 sm:p-8">
          <h1>{t("safety.title")}</h1>
          <p className="mt-3 text-lg leading-relaxed">{t("safety.lead")}</p>
          <a href="tel:112" className="btn-alert mt-5 !px-8 text-lg">{t("emergency")}</a>
          <p className="mt-5 leading-relaxed">{t("safety.notUs")}</p>
        </div>
        <div className="panel"><Helplines /></div>
      </section>
      {user?.role === "member" ? <SafetyTools /> : (
        <section className="glass grid items-end gap-2 px-6 pt-6 sm:grid-cols-[1.6fr_1fr] sm:px-10">
          <div className="pb-6 sm:py-8"><h2>{t("safety.tools")}</h2><p className="mt-2">{t("safety.toolsText")}</p>{user ? null : <Link to="/account?mode=register" className="btn-main mt-5">{t("account.registerButton")}</Link>}</div>
          <Guide name="devi" view="half" action="explain" className="mx-auto h-56 w-48" />
        </section>
      )}
      <div className="grid gap-x-10 gap-y-10 md:grid-cols-2">
        {["online", "meet", "report", "policy"].map((group) => (
          <section key={group}>
            <h2>{t(`safety.${group}`)}</h2>
            <ul className="mt-3 list-disc space-y-2.5 pl-5 leading-relaxed">{[1, 2, 3, 4].map((item) => <li key={item}>{t(`safety.${group}${item}`)}</li>)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}
export default Safety;
