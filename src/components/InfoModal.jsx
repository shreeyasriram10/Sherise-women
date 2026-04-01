import { useEffect } from "react";

function InfoModal({ isOpen, onClose, icon, title, subtitle, sections, supportMessage, onTalkToAi }) {
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handleEscape = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="modal-overlay fixed inset-0 z-50 overflow-y-auto bg-black/45 px-4 py-6 md:py-10" onClick={onClose}>
      <div
        className="modal-panel mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-white/70 bg-white/95 shadow-xl backdrop-blur-lg"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="sticky top-0 z-10 border-b border-slate-200/80 bg-gradient-to-r from-rose-50 to-indigo-50 px-5 py-4 md:px-7">
          <button
            onClick={onClose}
            className="absolute right-5 top-4 rounded-full bg-white px-3 py-1 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-100"
            aria-label="Close modal"
          >
            ✕
          </button>

          <div className="pr-10">
            <h3 className="text-2xl font-bold text-slate-900">
              {icon} {title}
            </h3>
            <p className="mt-1 text-sm font-medium text-slate-700">{subtitle}</p>
          </div>
        </div>

        <div className="max-h-[62vh] space-y-4 overflow-y-auto px-5 py-5 md:px-7">
          {sections.map((section) => (
            <div key={section.heading} className="rounded-xl border border-slate-100 bg-slate-50/80 p-4 shadow-sm">
              <p className="text-sm font-bold uppercase tracking-wide text-slate-800">{section.heading}</p>
              <ul className="mt-2 space-y-1.5 text-sm leading-relaxed text-slate-700">
                {section.items.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span className="mt-1 text-rose-400">●</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="sticky bottom-0 border-t border-slate-200/80 bg-white/95 px-5 py-4 md:px-7">
          <p className="rounded-xl bg-purple-50 p-3 text-sm font-semibold text-purple-700">{supportMessage}</p>

          <button
            onClick={onTalkToAi}
            className="mt-3 rounded-full bg-sherise-berry px-5 py-2 text-sm font-semibold text-white shadow-md transition hover:brightness-110"
          >
            Talk to AI about this
          </button>
        </div>
      </div>
    </div>
  );
}

export default InfoModal;
