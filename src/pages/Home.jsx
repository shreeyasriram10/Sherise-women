import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Guide from "../components/Guide";
import Helplines from "../components/Helplines";
import Icon, { CATEGORY_LOOK } from "../components/Icon";
import Landscape from "../components/Landscape";
import LoginCards from "../components/LoginCards";
import { useLanguage } from "../i18n";
import { useAccount } from "../lib/account";
import { api } from "../lib/api";
import { CATEGORIES } from "../lib/categories";
import { Reveal } from "../lib/motion";
import { setHandoff } from "../lib/session";
import { useVoice } from "../lib/voice";
import { useCompanion } from "../companion/CompanionContext";
import { companionText } from "../companion/text";

// Big pictures first: these eight open everything a woman needs, without reading.
const TILES = [
  ["/get-help", "home.ask", "hand", "bg-[#b4235a]"], ["tel:181", "tile.call", "phone", "bg-[#b3261e]"], ["/my-request", "nav.track", "mail", "bg-[#1f5fa8]"], ["/health", "tile.health", "heart", "bg-[#4a3fa3]"],
  ["/rights", "nav.rights", "scale", "bg-[#0b6b73]"], ["/resources", "tile.schemes", "building", "bg-[#a84a0c]"], ["/safety", "nav.safety", "shield", "bg-[#2b6e3f]"], ["/volunteer", "nav.volunteer", "people", "bg-[#6f2f5e]"]
];

function Home({ onTour }) {
  const { t, language } = useLanguage();
  const companion = useCompanion();
  const voice = useVoice();
  const { user } = useAccount();
  const [greeting, setGreeting] = useState("wave");
  const [stats, setStats] = useState(null);
  useEffect(() => { api.stats().then(setStats).catch(() => {}); }, []);
  // The buttons are on her right as you look at the page, so she points left.
  const pointing = { onPointerEnter: () => setGreeting("pointLeft"), onFocus: () => setGreeting("pointLeft"), onPointerLeave: () => setGreeting("idle"), onBlur: () => setGreeting("idle") };

  return (
    <div className="space-y-16 sm:space-y-24">
      <section className="relative isolate overflow-hidden rounded-[2rem] shadow-lift">
        <Landscape className="absolute inset-0 -z-10 h-full w-full" />
        <div className="grid items-end gap-2 p-4 sm:p-8 lg:grid-cols-[1.15fr_1fr]">
          <div className="self-center rounded-3xl bg-white/90 p-6 sm:p-9">
            <h1 className="!text-[2.1rem] !leading-[1.15] sm:!text-5xl">{t("home.title")}</h1>
            <p className="mt-4 max-w-[54ch] text-lg leading-relaxed">{t("home.lead")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/get-help" {...pointing} className="btn !min-h-[56px] bg-[#b4235a] !px-8 text-xl text-white shadow-lift hover:bg-[#8f1a47]"><Icon name="hand" className="h-7 w-7" />{t("home.ask")}</Link>
              <button type="button" onClick={voice.on ? voice.stop : voice.start} className="btn !min-h-[56px] bg-[#0b6b73] text-xl text-white hover:bg-[#084f55]"><Icon name={voice.on ? "stop" : "speaker"} className="h-7 w-7" />{voice.on ? t("listen.stop") : t("listen.page")}</button>
              <Link to="/volunteer" {...pointing} className="btn-quiet text-lg">{t("home.volunteerCta")}</Link>
            </div>
            <p className="mt-4 flex flex-wrap gap-x-6 gap-y-1">
              <Link to="/my-request" className="link min-h-[44px] py-2">{t("home.track")}</Link>
              <button type="button" onClick={onTour} className="link min-h-[44px] py-2">{t("tour.start")}</button>
            </p>
          </div>
          <div className="relative">
            <Guide name="asha" action={greeting} enter className="mx-auto h-[300px] w-full max-w-md sm:h-[500px]" />
            {companion.available ? <button type="button" onClick={companion.open} className="btn absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#4a3fa3] text-lg text-white shadow-lift hover:bg-[#372e80]"><Icon name="mic" />{companionText(language)("open")}</button> : null}
          </div>
        </div>
      </section>

      <section className="!mt-8" aria-label={t("tile.title")}>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
          {TILES.map(([to, key, icon, colour]) => {
            const look = `lift flex h-full min-h-[132px] flex-col items-center justify-center gap-2 rounded-3xl p-3 text-center text-lg font-semibold leading-tight text-white shadow-lift [overflow-wrap:anywhere] ${colour}`;
            const inside = <><Icon name={icon} className="h-14 w-14" />{t(key)}</>;
            return <li key={to}>{to.startsWith("tel:") ? <a href={to} className={look}>{inside}</a> : <Link to={to} className={look}>{inside}</Link>}</li>;
          })}
        </ul>
      </section>

      {user ? null : <section className="!mt-14"><h2 className="mb-4">{t("login.title")}</h2><LoginCards /></section>}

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
              <Reveal as="li" key={step} delay={step * 90} className={`flex gap-5 rounded-3xl border-l-8 p-5 shadow-glass sm:p-6 ${["border-[#b4235a] bg-[#ffeef4]", "border-[#d9772b] bg-[#fff3e2]", "border-[#0b8a94] bg-[#e6f7f6]"][step - 1]}`}>
                <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white ${["bg-[#b4235a]", "bg-[#a84a0c]", "bg-[#0b6b73]"][step - 1]}`} aria-hidden="true"><Icon name={["mic", "shield", "mail"][step - 1]} className="h-8 w-8" /></span>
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
            <li key={category}><Link to="/get-help" onClick={() => setHandoff({ category })} className={`lift inline-flex min-h-[52px] items-center gap-2.5 rounded-full px-5 font-semibold text-white ${CATEGORY_LOOK[category][1]}`}><Icon name={CATEGORY_LOOK[category][0]} />{t(category)}</Link></li>
          ))}
        </ul>
      </Reveal>

      <Reveal as="section" className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#4a3fa3] via-[#6f2f5e] to-[#8f1a47] p-6 text-white sm:p-10">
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
            {[1, 2, 3, 4].map((item) => <li key={item} className={`rounded-2xl border-t-8 bg-white p-4 leading-relaxed shadow-glass ${["border-[#b4235a]", "border-[#f7b32b]", "border-[#2b7d4b]", "border-[#4a3fa3]"][item - 1]}`}>{t(`home.v${item}`)}</li>)}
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
