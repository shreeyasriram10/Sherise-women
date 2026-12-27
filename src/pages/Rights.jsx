import { Link } from "react-router-dom";
import Helplines from "../components/Helplines";
import { useLanguage } from "../i18n";

const RIGHTS = [
  ["A free lawyer", "Every woman in India can get free legal aid, whatever her income. Call 15100, or go to the Legal Services Authority at your district court.", "Legal Services Authorities Act 1987, section 12"],
  ["Protection at home", "A magistrate can order someone to stop hurting you, let you stay in the home, and pay for your needs. This covers physical, verbal, emotional, sexual and economic abuse. A Protection Officer can help you apply.", "Protection of Women from Domestic Violence Act 2005"],
  ["Any police station must take your complaint", "For a serious crime, the police must record it even if it happened somewhere else. This is called a Zero FIR. You can ask for a free copy.", "Bharatiya Nagarik Suraksha Sanhita 2023, section 173"],
  ["Dowry is a crime", "Asking for, giving or taking dowry is against the law. Cruelty by a husband or his family is also a crime.", "Dowry Prohibition Act 1961; Bharatiya Nyaya Sanhita 2023, sections 85 and 86"],
  ["Safety at work", "You can complain about sexual harassment to your workplace’s Internal Committee, or to the district’s Local Committee. Complain within 3 months if you can.", "Sexual Harassment of Women at Workplace Act 2013"],
  ["One place for many kinds of help", "One Stop Centres offer medical care, police help, legal advice, counselling and a short stay. Call 181 to find the nearest one.", "One Stop Centre scheme, Ministry of Women and Child Development"]
];

function Rights() {
  const { t } = useLanguage();
  return (
    <div className="grid items-start gap-10 lg:grid-cols-[1.7fr_1fr]">
      <div>
        <h1>{t("nav.rights")}</h1>
        <dl lang="en" className="mt-6 divide-y divide-plum-200 border-t border-plum-200">
          {RIGHTS.map(([title, body, source]) => (
            <div key={title} className="py-6">
              <dt className="text-xl font-semibold text-plum-900">{title}</dt>
              <dd className="mt-2 max-w-[65ch] leading-relaxed">{body}</dd>
              <dd className="hint mt-2">{source}</dd>
            </div>
          ))}
        </dl>
        <p lang="en" className="hint">General information, not legal advice. A legal aid lawyer can tell you what applies to you.</p>
      </div>
      <aside className="panel lg:sticky lg:top-24">
        <h2 className="mb-2">{t("home.call")}</h2>
        <Helplines only={["112", "181", "14490", "15100"]} />
        <Link to="/get-help" className="btn-main mt-5 w-full">{t("home.ask")}</Link>
      </aside>
    </div>
  );
}

export default Rights;
