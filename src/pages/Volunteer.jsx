import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import Card from "../components/Card";
import VolunteerStatusBadge, { normalizeVolunteerStatus } from "../components/VolunteerStatusBadge";
import { getVolunteers } from "../lib/volunteerApi";

function Volunteer() {
  const [volunteers, setVolunteers] = useState([]);

  useEffect(() => {
    getVolunteers()
      .then(setVolunteers)
      .catch(() => setVolunteers([]));
  }, []);

  return (
    <div className="space-y-6">
      <Card
        title="Volunteer Support System"
        icon="🤝"
        description="Register as a verified volunteer and safely manage anonymous cases through the dashboard."
      >
        <p className="rounded-xl bg-indigo-50 p-3 text-sm font-semibold text-indigo-800">
          SheRise verifies every volunteer profile before granting dashboard access.
        </p>

        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            to="/volunteer-register"
            className="rounded-full bg-sherise-berry px-5 py-2 text-sm font-semibold text-white transition hover:brightness-110"
          >
            Volunteer Registration
          </Link>
          <Link
            to="/volunteer-dashboard"
            className="rounded-full bg-white px-5 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            Volunteer Dashboard
          </Link>
        </div>
      </Card>

      <Card title="Volunteer List" icon="📋" description="Verified helpers and current application status.">
        <div className="space-y-3">
          {volunteers.map((volunteer) => {
            const normalizedStatus = normalizeVolunteerStatus(volunteer.status);

            return (
              <div key={volunteer.id} className="rounded-2xl bg-white/80 p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-800">{volunteer.fullName}</p>
                    <p className="text-sm text-slate-600">{volunteer.role} • {volunteer.location || volunteer.area}</p>
                  </div>
                  <VolunteerStatusBadge status={normalizedStatus} showVerifiedBadge />
                </div>
                <p className="mt-2 text-sm text-slate-600">Languages: {volunteer.languages}</p>
              </div>
            );
          })}
        </div>

        {!volunteers.length ? (
          <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-600">No volunteers available right now.</p>
        ) : null}
      </Card>
    </div>
  );
}

export default Volunteer;