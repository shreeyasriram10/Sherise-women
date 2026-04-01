const confidenceCopy = {
  "High Confidence": {
    tone: "green",
    className: "bg-emerald-100 text-emerald-800 border-emerald-200"
  },
  "Medium Confidence": {
    tone: "yellow",
    className: "bg-amber-100 text-amber-800 border-amber-200"
  },
  "Needs Review": {
    tone: "gray",
    className: "bg-slate-100 text-slate-700 border-slate-200"
  }
};

const confidenceExplanation =
  "This score is based on keywords, emotional tone, and context to prioritize support. It does not replace human review.";

function mapConfidenceLabel(value) {
  if (value === "Likely Genuine" || value === "High Confidence") {
    return "High Confidence";
  }

  if (value === "Suspicious") {
    return "Needs Review";
  }

  return "Medium Confidence";
}

function ConfidenceScoreBadge({ value }) {
  const label = mapConfidenceLabel(value);
  const styles = confidenceCopy[label];

  const handleClick = () => {
    window.alert(confidenceExplanation);
  };

  return (
    <button
      type="button"
      title={confidenceExplanation}
      onClick={handleClick}
      className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:brightness-95 ${styles.className}`}
      aria-label={`AI Confidence Score: ${label}`}
    >
      <span className="h-2 w-2 rounded-full bg-current opacity-70" aria-hidden="true" />
      <span>AI Confidence Score: {label}</span>
    </button>
  );
}

export { confidenceExplanation, mapConfidenceLabel };
export default ConfidenceScoreBadge;
