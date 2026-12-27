import { useState } from "react";
import { useLanguage } from "../i18n";
import { useCompanionForm } from "../companion/forms";
import Notice from "./Notice";
import VoiceInput from "./VoiceInput";
import ListenButton from "./ListenButton";

const formatTime = (value) => new Date(value).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** The conversation between a woman and her volunteer. "me" is whose screen this is. */
function Chat({ me, messages, onSend, closed = false, labels, seenAt, assist = true }) {
  const { t, errorText } = useLanguage();
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useCompanionForm("a message", { enabled: assist && !closed, values: { message: draft }, fields: { message: { kind: "text", max: 1000, required: true } }, byHand: ["Pressing send"], set: ({ message }) => setDraft(message) });

  const lastMine = messages.findLast?.((message) => message.from === me);
  const seen = lastMine && seenAt && Date.parse(seenAt) >= Date.parse(lastMine.at);

  const submit = async (event) => {
    event.preventDefault();
    if (!draft.trim() || sending) return;
    setSending(true);
    setError("");
    try {
      await onSend(draft);
      setDraft("");
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      {messages.length ? (
        <ol className="space-y-3" aria-live="polite">
          {messages.map((message) => (
            <li key={message.id} className={`flex animate-page ${message.from === me ? "justify-end" : ""}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${message.from === me ? "bg-plum-700 text-white" : "bg-[#d5f1ec]"}`}>
                <div className="flex items-start gap-1"><p className="min-w-0 flex-1 whitespace-pre-wrap py-1.5 [overflow-wrap:anywhere]">{message.text}</p><ListenButton text={message.text} className={message.from === me ? "text-white hover:bg-white/15" : "text-plum-800 hover:bg-white/70"} /></div>
                <p className={`mt-1 text-sm ${message.from === me ? "text-plum-100" : "text-ink-soft"}`}>
                  {message.from === me ? labels.me : labels.other}, {formatTime(message.at)}{seen && message === lastMine ? `, ${t("chat.seen")}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ol>
      ) : <p className="text-ink-soft">{labels.empty}</p>}

      {closed ? null : (
        <form onSubmit={submit} className="space-y-3">
          <label className="label">
            {labels.write}
            <VoiceInput as="textarea" name="message" value={draft} onChange={(event) => setDraft(event.target.value)} rows={3} maxLength={1000} className="field" />
          </label>
          <Notice>{error}</Notice>
          <button type="submit" data-companion-send disabled={sending || !draft.trim()} className="btn-main">{labels.send}</button>
        </form>
      )}
    </div>
  );
}

export { formatTime };
export default Chat;
