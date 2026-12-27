import { Link } from "react-router-dom";
import Helplines from "../components/Helplines";
import { useLanguage } from "../i18n";

function Home() {
  const { t } = useLanguage();

  return (
    <div className="space-y-14 sm:space-y-20">
      <section className="grid items-start gap-8 lg:grid-cols-[1.25fr_1fr] lg:gap-14">
        <div className="lg:pt-6">
          <h1 className="sm:!text-5xl sm:!leading-[1.15]">{t("home.title")}</h1>
          <p className="mt-5 max-w-[58ch] text-lg leading-relaxed">{t("home.lead")}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/get-help" className="btn-main !px-8 text-lg">{t("home.ask")}</Link>
            <Link to="/my-request" className="btn-quiet">{t("home.track")}</Link>
          </div>
        </div>
        <aside className="panel">
          <h2>{t("home.call")}</h2>
          <p className="hint mb-2 mt-1">{t("home.callHint")}</p>
          <Helplines />
        </aside>
      </section>

      <section>
        <h2>{t("home.how")}</h2>
        <ol className="mt-5 grid gap-6 md:grid-cols-3 md:gap-10">
          {[1, 2, 3].map((step) => (
            <li key={step} className="flex gap-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-plum-700 font-semibold text-white" aria-hidden="true">{step}</span>
              <div>
                <h3>{t(`home.step${step}`)}</h3>
                <p className="mt-1 leading-relaxed">{t(`home.step${step}Text`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl bg-plum-800 p-6 text-white sm:p-10">
        <h2 className="!text-white">{t("home.privacy")}</h2>
        <ul className="mt-4 grid list-disc gap-x-12 gap-y-4 pl-5 leading-relaxed marker:text-plum-300 md:grid-cols-2">
          {[1, 2, 3, 4].map((item) => <li key={item}>{t(`home.p${item}`)}</li>)}
        </ul>
      </section>

      <section>
        <h2>{t("home.more")}</h2>
        <ul className="mt-3 divide-y divide-plum-200 border-y border-plum-200">
          {[["/health", "health"], ["/rights", "rights"], ["/volunteer", "volunteer"]].map(([to, key]) => (
            <li key={to}>
              <Link to={to} className="group grid gap-1 py-5 md:grid-cols-[18rem_1fr] md:gap-8">
                <h3 className="underline decoration-plum-300 underline-offset-4 group-hover:decoration-plum-700">{t(`home.${key}Title`)}</h3>
                <p>{t(`home.${key}Text`)}</p>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export default Home;
