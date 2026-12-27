import { useState } from "react";
import { Link } from "react-router-dom";
import Banner from "../components/Banner";
import Icon from "../components/Icon";
import { useLanguage } from "../i18n";
import { RESOURCES, REVIEWED, TOPICS } from "../lib/resources";

const LOOK = { support: ["hand", "bg-[#b4235a]"], law: ["scale", "bg-[#1f5fa8]"], health: ["heart", "bg-[#4a3fa3]"], education: ["book", "bg-[#2b6e3f]"], work: ["rupee", "bg-[#0b6b73]"] };

function Resources() {
  const { t, language } = useLanguage();
  const [topic, setTopic] = useState("");
  const date = new Date(REVIEWED).toLocaleDateString(language === "en" ? "en-IN" : `${language}-IN`, { day: "numeric", month: "long", year: "numeric" });
  return (
    <div>
      <Banner icon="building" colour="bg-[#a84a0c]" title={t("nav.resources")} text={t("res.lead")} />
      <p className="my-3 flex flex-wrap gap-x-6"><Link to="/health" className="link min-h-[44px] py-2">{t("nav.health")}</Link><Link to="/rights" className="link min-h-[44px] py-2">{t("nav.rights")}</Link></p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("res.filter")}>
        {["", ...TOPICS].map((name) => <button key={name} type="button" aria-pressed={topic === name} onClick={() => setTopic(name)} className={topic === name ? "btn-main !px-5" : "btn-quiet !px-5"}>{name ? t(`topic.${name}`) : t("res.all")}</button>)}
      </div>
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {RESOURCES.filter((item) => !topic || item.topic === topic).map((item) => (
          <li key={item.id} className="panel lift flex animate-page flex-col !p-6">
            <span className={`mb-3 flex h-14 w-14 items-center justify-center rounded-2xl text-white ${LOOK[item.topic][1]}`}><Icon name={LOOK[item.topic][0]} className="h-9 w-9" /></span>
            <h2 className="!text-xl">{t(`res.${item.id}`)}</h2>
            <p className="mt-2 flex-1 leading-relaxed">{t(`res.${item.id}Text`)}</p>
            <a href={item.url} target="_blank" rel="noopener noreferrer" className="link mt-4 self-start py-1">{t("res.open")}<span className="sr-only">: {t(`res.${item.id}`)}</span></a>
            <p className="hint mt-1">{item.source}. {t("res.checked")} {date}</p>
          </li>
        ))}
      </ul>
      <p className="hint mt-6">{t("res.note")}</p>
    </div>
  );
}
export default Resources;
