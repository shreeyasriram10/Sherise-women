import { Link } from "react-router-dom";
import Banner from "../components/Banner";
import Helplines from "../components/Helplines";
import Icon from "../components/Icon";
import { useLanguage } from "../i18n";
import { inLanguage } from "../lib/guides";
import { RIGHTS, RIGHTS_NOTE } from "../lib/rights";

function Rights() {
  const { t, language } = useLanguage();
  return (
    <div className="space-y-8">
      <Banner icon="scale" colour="bg-[#1f5fa8]" title={t("nav.rights")} text={t("rights.lead")} />
      <div className="grid items-start gap-8 lg:grid-cols-[1.7fr_1fr]">
        <div>
          <ul className="space-y-4">
            {RIGHTS.map((item) => (
              <li key={item.source} className="panel flex flex-col gap-4 sm:flex-row sm:gap-5">
                <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white ${item.colour}`}><Icon name={item.icon} className="h-9 w-9" /></span>
                <div>
                  <h2 className="!text-xl">{inLanguage(item.title, language)}</h2>
                  <p className="mt-2 max-w-[65ch] leading-relaxed">{inLanguage(item.text, language)}</p>
                  <p className="hint mt-2" lang="en" data-noread>{item.source}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-5">{inLanguage(RIGHTS_NOTE, language)}</p>
        </div>
        <aside className="panel lg:sticky lg:top-24">
          <h2 className="mb-2">{t("home.call")}</h2>
          <Helplines only={["112", "181", "14490", "15100"]} />
          <Link to="/get-help" className="btn-main mt-5 w-full">{t("home.ask")}</Link>
        </aside>
      </div>
    </div>
  );
}
export default Rights;
