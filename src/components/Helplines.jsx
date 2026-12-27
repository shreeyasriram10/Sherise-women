import { useLanguage } from "../i18n";
import { HELPLINES } from "../lib/helplines";

function Helplines({ only }) {
  const { t } = useLanguage();
  const lines = only ? HELPLINES.filter((line) => only.includes(line.number)) : HELPLINES;

  return (
    <ul className="divide-y divide-plum-200">
      {lines.map((line) => (
        <li key={line.number}>
          <a href={`tel:${line.number}`} className="flex min-h-[52px] items-center gap-4 py-2 hover:text-plum-700">
            <span className={`w-20 shrink-0 text-2xl font-semibold tabular-nums ${line.number === "112" ? "text-alert-600" : "text-plum-700"}`}>{line.number}</span>
            <span className="leading-snug">{t(`line.${line.key}`)}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

export default Helplines;
