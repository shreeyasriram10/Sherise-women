import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Guide from "../components/Guide";
import Helplines from "../components/Helplines";
import { useLanguage } from "../i18n";
import { api } from "../lib/api";
import { CATEGORIES } from "../lib/categories";
import { Reveal } from "../lib/motion";
import { setHandoff } from "../lib/session";

function Petals() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
      {[["left-[4%] top-[8%] h-16 w-16 bg-marigold-300/60", 0], ["right-[2%] top-[4%] h-24 w-24 bg-plum-300/50", 1.8], ["left-[46%] bottom-[2%] h-14 w-14 bg-[#c7b3f0]/60", 3.2], ["right-[38%] top-[16%] h-9 w-9 bg-[#f4a9c4]/60", 4.5]].map(([place, wait]) => (
        <span key={place} className={`absolute animate-float rounded-[62%_38%_55%_45%/48%_60%_40%_52%] ${place}`} style={{ animationDelay: `-${wait}s` }} />
      ))}
    </div>
  );
}

function Home({ onTour }) {
  const { t } = useLanguage();
  const [greeting, setGreeting] = useState("wave");
  const [stats, setStats] = useState(null);
  useEffect(() => { api.stats().then(setStats).catch(() => {}); }, []);
  // The buttons are on her right as you look at the page, so she points left.
  const pointing = { onPointerEnter: () => setGreeting("pointLeft"), onFocus: () => setGreeting("pointLeft"), onPointerLeave: () => setGreeting("idle"), onBlur: () => setGreeting("idle") };

  return (
    <div className="space-y-20 sm:space-y-28">
      <section className="relative isolate grid items-center gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Petals />
        <div className="glass p-6 sm:p-10">
          <h1 className="!text-[2.1rem] !leading-[1.15] sm:!text-5xl">{t("home.title")}</h1>
          <p className="mt-5 max-w-[54ch] text-lg leading-relaxed">{t("home.lead")}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/get-help" {...pointing} className="btn-main !px-8 text-lg">{t("home.ask")}</Link>
            <Link to="/volunteer" {...pointing} className="btn-quiet text-lg">{t("home.volunteerCta")}</Link>
          </div>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-1">
            <Link to="/my-request" className="link min-h-[44px] py-2">{t("home.track")}</Link>
            <button type="button" onClick={onTour} className="link min-h-[44px] py-2">{t("tour.start")}</button>
          </p>
        </div>
        <div className="relative">
          <Guide name="asha" action={greeting} enter className="mx-auto h-[330px] w-full max-w-md sm:h-[520px]" />
        </div>
      </section>

      <Reveal as="section" className="grid items-center gap-8 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <h2>{t("home.about")}</h2>
          <p className="mt-3 max-w-[58ch] text-lg leading-relaxed">{t("home.aboutText")}</p>
        </div>
        <div className="panel">
          <h2 className="!text-xl">{t("home.call")}</h2>
          <p className="hint mb-1 mt-1">{t("home.callHint")}</p>
          <Helplines />
        </div>
      </Reveal>

      <section className="grid items-end gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <Reveal as="h2">{t("home.how")}</Reveal>
          <ol className="mt-6 space-y-4">
            {[1, 2, 3].map((step) => (
              <Reveal as="li" key={step} delay={step * 90} className="glass flex gap-5 p-5 sm:p-6">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-plum-600 to-plum-800 text-xl font-semibold text-white" aria-hidden="true">{step}</span>
                <div><h3>{t(`home.step${step}`)}</h3><p className="mt-1 leading-relaxed">{t(`home.step${step}Text`)}</p></div>
              </Reveal>
            ))}
          </ol>
        </div>
        <Guide name="nila" action="explain" className="mx-auto h-[300px] w-full max-w-xs lg:h-[440px]" />
      </section>

      <Reveal as="section">
        <h2>{t("home.topics")}</h2>
        <p className="mt-2">{t("home.topicsText")}</p>
        <ul className="mt-5 flex flex-wrap gap-2.5">
          {CATEGORIES.map((category) => (
            <li key={category}><Link to="/get-help" onClick={() => setHandoff({ category })} className="lift inline-flex min-h-[48px] items-center rounded-full border border-plum-300 bg-white/90 px-5 font-semibold text-plum-800 hover:border-plum-600">{t(category)}</Link></li>
          ))}
        </ul>
      </Reveal>

      <Reveal as="section" className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-plum-700 via-plum-800 to-plum-900 p-6 text-white sm:p-10">
        <h2 className="!text-white">{t("home.privacy")}</h2>
        <ul className="mt-4 grid list-disc gap-x-12 gap-y-4 pl-5 leading-relaxed marker:text-marigold-300 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => <li key={item}>{t(`home.p${item}`)}</li>)}
        </ul>
        <Link to="/safety" className="btn mt-7 bg-white text-plum-800 hover:bg-plum-100">{t("nav.safety")}</Link>
      </Reveal>

      <section className="grid items-end gap-6 lg:grid-cols-[1fr_1.6fr]">
        <Guide name="devi" action="care" className="order-2 mx-auto h-[300px] w-full max-w-xs lg:order-1 lg:h-[420px]" />
        <Reveal className="order-1 lg:order-2">
          <h2>{t("home.verify")}</h2>
          <p className="mt-2 max-w-[60ch] leading-relaxed">{t("home.verifyText")}</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {[1, 2, 3, 4].map((item) => <li key={item} className="rounded-2xl border border-plum-200 bg-white/80 p-4 leading-relaxed">{t(`home.v${item}`)}</li>)}
          </ul>
          <Link to="/volunteer" className="btn-main mt-6">{t("home.volunteerCta")}</Link>
        </Reveal>
      </section>

      <Reveal as="section" className="grid gap-6 md:grid-cols-2">
        <div className="panel">
          <h2>{t("home.impact")}</h2>
          {stats && (stats.approvedVolunteers || stats.resolvedRequests) ? (
            <dl className="mt-4 flex gap-10">
              <div><dd className="text-4xl font-semibold text-plum-700">{stats.approvedVolunteers}</dd><dt>{t("home.impactVolunteers")}</dt></div>
              <div><dd className="text-4xl font-semibold text-plum-700">{stats.resolvedRequests}</dd><dt>{t("home.impactResolved")}</dt></div>
            </dl>
          ) : <p className="mt-3 leading-relaxed">{t("home.impactNew")}</p>}
        </div>
        <div className="panel">
          <h2>{t("nav.resources")}</h2>
          <p className="mt-3 leading-relaxed">{t("home.resourcesText")}</p>
          <p className="mt-4 flex flex-wrap gap-x-6"><Link to="/resources" className="link min-h-[44px] py-2">{t("nav.resources")}</Link><Link to="/health" className="link min-h-[44px] py-2">{t("nav.health")}</Link><Link to="/rights" className="link min-h-[44px] py-2">{t("nav.rights")}</Link></p>
        </div>
      </Reveal>

      <Reveal as="section" className="mx-auto max-w-3xl">
        <h2>{t("faq.title")}</h2>
        <div className="mt-4 divide-y divide-plum-200 border-y border-plum-200">
          {[1, 2, 3, 4, 5, 6].map((item) => (
            <details key={item} className="group py-1">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 font-semibold text-plum-900 [&::-webkit-details-marker]:hidden">{t(`faq.${item}.q`)}<span aria-hidden="true" className="text-2xl font-normal text-plum-600 transition-transform duration-300 group-open:rotate-45">+</span></summary>
              <p className="max-w-[65ch] pb-5 leading-relaxed">{t(`faq.${item}.a`)}</p>
            </details>
          ))}
        </div>
      </Reveal>

      <section className="glass grid items-center gap-2 overflow-hidden px-6 pt-6 sm:grid-cols-[1.5fr_1fr] sm:px-10">
        <div className="pb-6 sm:py-10">
          <h2>{t("home.contact")}</h2>
          <p className="mt-2 max-w-[52ch] leading-relaxed">{t("home.contactText")}</p>
          <div className="mt-5 flex flex-wrap gap-3"><Link to="/get-help" className="btn-main">{t("home.ask")}</Link><a href="tel:181" className="btn-quiet">{t("call")} 181</a></div>
        </div>
        <Guide name="sara" view="half" action="listen" className="mx-auto h-56 w-full max-w-[16rem] self-end sm:h-72" />
      </section>
    </div>
  );
}
export default Home;
