import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import Banner from "../components/Banner";
import Icon from "../components/Icon";
import VoiceSupport from "../components/VoiceSupport";
import { useLanguage } from "../i18n";
import { GUIDE_NOTE, GUIDES, inLanguage } from "../lib/guides";

function Health() {
  const { t, language } = useLanguage();
  const { hash, key } = useLocation();
  const say = (texts) => inLanguage(texts, language);

  useEffect(() => {
    const guide = hash && document.getElementById(hash.slice(1));
    if (guide) guide.scrollIntoView({ behavior: "smooth" });
  }, [hash, key]);

  return (
    <div className="space-y-10">
      <Banner icon="heart" colour="bg-[#b4235a]" title={t("nav.health")} text={t("home.healthText")}>
        <p className="mt-4 flex flex-wrap gap-2">{GUIDES.map((guide) => <a key={guide.id} href={`#${guide.id}`} className="btn bg-white text-plum-900 hover:bg-plum-100"><Icon name={guide.icon} />{say(guide.title)}</a>)}</p>
      </Banner>
      <div className="mx-auto max-w-3xl"><VoiceSupport /></div>
      {GUIDES.map((guide) => (
        <article key={guide.id} id={guide.id} className="scroll-mt-20 overflow-hidden rounded-[2rem] border border-plum-200 bg-white/95 shadow-glass">
          <h2 className={`flex items-center gap-4 px-5 py-4 !text-white sm:px-8 ${guide.colour}`}><Icon name={guide.icon} className="h-10 w-10 shrink-0" />{say(guide.title)}</h2>
          <div className="grid items-start gap-6 p-5 sm:p-8 lg:grid-cols-[1fr_1.6fr]">
            <div className="rounded-2xl border-2 border-alert-200 bg-alert-50 p-5">
              <h3 className="!text-alert-700">{say(guide.alertTitle)}</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5">{guide.alert.map((item) => <li key={item[0]}>{say(item)}</li>)}</ul>
              {guide.call ? <a href={`tel:${guide.call}`} className="btn-alert mt-5"><Icon name="phone" />{t("call")} {guide.call}</a> : null}
            </div>
            <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
              {guide.sections.map(([heading, items]) => (
                <section key={heading[0]}>
                  <h3>{say(heading)}</h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5">{items.map((item) => <li key={item[0]}>{say(item)}</li>)}</ul>
                </section>
              ))}
            </div>
          </div>
        </article>
      ))}
      <p>{say(GUIDE_NOTE)}</p>
    </div>
  );
}
export default Health;
