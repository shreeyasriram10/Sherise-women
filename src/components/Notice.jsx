const TONES = {
  error: "border-alert-200 bg-alert-50 text-alert-700",
  good: "border-leaf-200 bg-leaf-50 text-leaf-700",
  wait: "border-amber-200 bg-amber-50 text-amber-800"
};

function Notice({ tone = "error", children }) {
  if (!children) return null;
  return <p role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 font-semibold ${TONES[tone]}`}>{children}</p>;
}

export default Notice;
