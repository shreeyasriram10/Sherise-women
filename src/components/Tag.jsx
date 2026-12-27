const TONES = {
  plain: "bg-plum-100 text-plum-800",
  urgent: "bg-alert-600 text-white",
  good: "bg-leaf-50 text-leaf-700",
  wait: "bg-amber-50 text-amber-800"
};

function Tag({ tone = "plain", children }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-semibold ${TONES[tone]}`}>{children}</span>;
}

export default Tag;
