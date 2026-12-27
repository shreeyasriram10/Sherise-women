import { Link } from "react-router-dom";
import Banner from "../components/Banner";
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
        <Banner icon="phone" colour="bg-[#b3261e]" title={t("safety.title")} text={t("safety.lead")}>
          <a href="tel:112" className="btn mt-5 !min-h-[60px] bg-white !px-8 text-xl text-alert-700 hover:bg-alert-50">{t("emergency")}</a>
          <p className="mt-5 leading-relaxed">{t("safety.notUs")}</p>
        </Banner>
        <div className="panel"><Helplines /></div>
      </section>
      {user?.role === "member" ? <SafetyTools /> : (
        <section className="glass grid items-end gap-2 px-6 pt-6 sm:grid-cols-[1.6fr_1fr] sm:px-10">
          <div className="pb-6 sm:py-8"><h2>{t("safety.tools")}</h2><p className="mt-2">{t("safety.toolsText")}</p>{user ? null : <Link to="/account?mode=register" className="btn-main mt-5">{t("account.registerButton")}</Link>}</div>
          <Guide name="devi" view="half" action="explain" className="mx-auto h-56 w-48" />
        </section>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        {[["online", "border-[#1f5fa8] bg-[#eaf2fc]"], ["meet", "border-[#2b7d4b] bg-[#e8f6ec]"], ["report", "border-[#d9772b] bg-[#fff1df]"], ["policy", "border-[#4a3fa3] bg-[#efedfb]"]].map(([group, look]) => (
          <section key={group} className={`rounded-3xl border-l-8 p-6 ${look}`}>
            <h2>{t(`safety.${group}`)}</h2>
            <ul className="mt-3 list-disc space-y-2.5 pl-5 leading-relaxed">{[1, 2, 3, 4].map((item) => <li key={item}>{t(`safety.${group}${item}`)}</li>)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}
export default Safety;
