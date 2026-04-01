function getStatusStyles(status) {
  if (status === "Verifying") {
    return "bg-amber-100 text-amber-800 border-amber-200";
  }

  if (status === "Approved") {
    return "bg-emerald-100 text-emerald-800 border-emerald-200";
  }

  if (status === "Rejected") {
    return "bg-rose-100 text-rose-800 border-rose-200";
  }

  return "bg-amber-100 text-amber-800 border-amber-200";
}

function normalizeStatus(status) {
  const normalized = String(status || "").toLowerCase();

  if (normalized === "verifying") {
    return "Verifying";
  }

  if (normalized === "approved" || normalized === "verified") {
    return "Approved";
  }

  if (normalized === "rejected") {
    return "Rejected";
  }

  return "Pending";
}

function VolunteerStatusBadge({ status, showVerifiedBadge = false, className = "" }) {
  const normalizedStatus = normalizeStatus(status);
  const styles = getStatusStyles(normalizedStatus);

  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${styles}`}>
        {normalizedStatus}
      </span>
      {showVerifiedBadge && normalizedStatus === "Approved" ? (
        <span className="inline-flex items-center rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
          ✔ Verified Volunteer
        </span>
      ) : null}
    </div>
  );
}

export { normalizeStatus as normalizeVolunteerStatus };
export default VolunteerStatusBadge;
