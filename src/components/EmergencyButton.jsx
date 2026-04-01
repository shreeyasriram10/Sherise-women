import { useState } from "react";

function EmergencyButton() {
  const [showConfirm, setShowConfirm] = useState(false);
  const [showFallback, setShowFallback] = useState(false);

  const isCallingSupported = () => {
    if (typeof navigator === "undefined") {
      return false;
    }

    return /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  };

  const initiateCall = () => {
    if (isCallingSupported()) {
      window.location.href = "tel:1091";
      return;
    }

    setShowFallback(true);
    setShowConfirm(false);
  };

  return (
    <div className="fixed right-3 top-3 z-[80] sm:right-5 sm:top-5">
      <button
        onClick={() => setShowConfirm(true)}
        className="emergency-badge inline-flex items-center gap-2 rounded-full border border-white/40 bg-gradient-to-r from-[#ff3b3b] to-[#ff0000] px-4 py-3 text-sm font-extrabold text-white shadow-[0_10px_30px_rgba(255,0,0,0.32)] transition duration-200 hover:scale-105 hover:brightness-90 focus:outline-none focus:ring-2 focus:ring-white/80"
        aria-label="Emergency"
      >
        <span aria-hidden="true">🚨</span>
        <span>Emergency</span>
      </button>

      {showConfirm ? (
        <div className="fixed inset-0 z-[90] flex items-start justify-end bg-black/25 p-4 pt-16 sm:p-6 sm:pt-20" onClick={() => setShowConfirm(false)}>
          <div
            className="w-full max-w-sm rounded-2xl border border-rose-200 bg-white p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Emergency confirmation"
          >
            <p className="text-base font-bold text-slate-800">Do you want to call emergency helpline?</p>
            <p className="mt-2 text-sm text-slate-600">Call Women Helpline: 1091 or 181</p>

            <div className="mt-4 flex gap-3">
              <button
                onClick={initiateCall}
                className="flex-1 rounded-full bg-gradient-to-r from-[#ff3b3b] to-[#ff0000] px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:scale-105 hover:brightness-90"
              >
                Call Now
              </button>
              <button
                onClick={() => setShowConfirm(false)}
                className="rounded-full bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showFallback ? (
        <div className="fixed inset-0 z-[95] flex items-start justify-end bg-black/25 p-4 pt-16 sm:p-6 sm:pt-20" onClick={() => setShowFallback(false)}>
          <div
            className="w-full max-w-sm rounded-2xl border border-rose-200 bg-white p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Emergency fallback"
          >
            <p className="text-base font-bold text-rose-700">Call Women Helpline: 1091 or 181</p>
            <p className="mt-2 text-sm text-slate-600">This device does not appear to support direct calling from the browser.</p>

            <div className="mt-4 flex gap-3">
              <a
                href="tel:1091"
                className="flex-1 rounded-full bg-gradient-to-r from-[#ff3b3b] to-[#ff0000] px-4 py-2.5 text-center text-sm font-bold text-white shadow-md transition hover:scale-105 hover:brightness-90"
              >
                1091
              </a>
              <a
                href="tel:181"
                className="flex-1 rounded-full bg-white px-4 py-2.5 text-center text-sm font-semibold text-rose-700 shadow-sm transition hover:bg-rose-50"
              >
                181
              </a>
            </div>

            <button
              onClick={() => setShowFallback(false)}
              className="mt-3 w-full rounded-full bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-200"
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default EmergencyButton;