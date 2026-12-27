import { useLanguage } from "../i18n";
import { detectLanguage } from "../lib/signals";
import { useVoice } from "../lib/voice";
import Icon from "./Icon";

/** Reads one piece of text, such as a message, in the language it is written in. */
function ListenButton({ text, className = "" }) {
  const { t, language } = useLanguage();
  const { readText } = useVoice();
  const own = detectLanguage(text, /^[\x00-\x7F\s’“”–]+$/.test(text) ? "en" : language);
  return <button type="button" data-noread onClick={() => readText(text, own)} aria-label={t("listen.this")} className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-95 ${className}`}><Icon name="speaker" /></button>;
}
export default ListenButton;
