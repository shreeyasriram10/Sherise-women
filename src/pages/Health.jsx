import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import VoiceSupport from "../components/VoiceSupport";
import { useLanguage } from "../i18n";
import { GUIDES } from "../lib/guides";

function Health() {
  const { t } = useLanguage();
  const { hash, key } = useLocation();

  useEffect(() => {
    const guide = hash && document.getElementById(hash.slice(1));
    if (guide) guide.scrollIntoView({ behavior: "smooth" });
  }, [hash, key]);

  return (
    <div className="space-y-12">
      <h1 className="sr-only">{t("nav.health")}</h1>
      <div className="mx-auto max-w-3xl"><VoiceSupport /></div>
      {GUIDES.map((guide) => (
        <article key={guide.id} id={guide.id} lang="en" className="scroll-mt-20 border-t border-plum-200 pt-8">
          <h2 className="!text-3xl">{guide.title}</h2>
          <div className="mt-5 grid items-start gap-8 lg:grid-cols-[1fr_1.6fr]">
            <div className="rounded-2xl border border-alert-200 bg-alert-50 p-5">
              <h3 className="!text-alert-700">{guide.alertTitle}</h3>
              <ul className="mt-3 list-disc space-y-2 pl-5">{guide.alert.map((item) => <li key={item}>{item}</li>)}</ul>
              {guide.call ? <a href={`tel:${guide.call}`} className="btn-alert mt-5">{t("call")} {guide.call}</a> : null}
            </div>
            <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
              {guide.sections.map(([heading, items]) => (
                <section key={heading}>
                  <h3>{heading}</h3>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5">{items.map((item) => <li key={item}>{item}</li>)}</ul>
                </section>
              ))}
            </div>
          </div>
        </article>
      ))}
      <p lang="en" className="hint">General information, not a diagnosis. A doctor or health worker can advise you about your own health.</p>
    </div>
  );
}

export default Health;
