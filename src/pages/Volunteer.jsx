import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Notice from "../components/Notice";
import { api } from "../lib/api";
import { getVolunteerToken, setVolunteerToken } from "../lib/session";
import { useLanguage } from "../i18n";

const EMPTY = { fullName: "", email: "", phone: "", role: "NGO", organization: "", experience: "", location: "", languages: "", consent: false };
const FIELDS = [
  ["fullName", "Full name", { autoComplete: "name", maxLength: 80 }],
  ["phone", "Mobile number", { type: "tel", autoComplete: "tel", maxLength: 20 }],
  ["email", "Email", { type: "email", autoComplete: "email", maxLength: 120 }],
  ["location", "Town or district", { maxLength: 80 }],
  ["languages", "Languages you speak", { placeholder: "Tamil, English", maxLength: 120 }],
  ["organization", "Organisation (optional)", { required: false, autoComplete: "organization", maxLength: 120 }]
];

function VolunteerStatus({ volunteer, onStartAgain }) {
  return (
    <section className="panel mx-auto max-w-2xl space-y-4">
      <h1>{volunteer.status === "Approved" ? "You are approved" : volunteer.status === "Rejected" ? "Your application was not approved" : "Your application is with our desk"}</h1>
      {volunteer.status === "Approved" ? (
        <>
          <p>Thank you, {volunteer.fullName}. You can now answer requests.</p>
          <Link to="/volunteer-dashboard" className="btn-main">Open the dashboard</Link>
        </>
      ) : volunteer.status === "Rejected" ? (
        <button type="button" onClick={onStartAgain} className="btn-quiet">Apply again</button>
      ) : (
        <p>A person reviews every application before a volunteer can see any request. Come back to this page on this same browser to check.</p>
      )}
    </section>
  );
}

function Volunteer() {
  const { errorText } = useLanguage();
  const [form, setForm] = useState(EMPTY);
  const [volunteer, setVolunteer] = useState(null);
  const [checking, setChecking] = useState(Boolean(getVolunteerToken()));
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!getVolunteerToken()) return;
    api.me()
      .then(setVolunteer)
      .catch((problem) => {
        if (problem.status === 401) setVolunteerToken("");
        else setError(errorText(problem));
      })
      .finally(() => setChecking(false));
  }, []);

  const set = (event) => {
    const { name, type, checked, value } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setSending(true);
    setError("");
    try {
      const result = await api.registerVolunteer(form);
      setVolunteerToken(result.token);
      setVolunteer(result.volunteer);
      window.scrollTo(0, 0);
    } catch (problem) {
      setError(errorText(problem));
    } finally {
      setSending(false);
    }
  };

  if (checking) return <p>Checking your application…</p>;
  if (volunteer) return <VolunteerStatus volunteer={volunteer} onStartAgain={() => { setVolunteerToken(""); setVolunteer(null); }} />;

  return (
    <div className="mx-auto max-w-3xl" lang="en">
      <h1>Volunteer with SheRise</h1>
      <p className="mt-3 max-w-[62ch] text-lg leading-relaxed">You will read requests from women who may be in danger, and write back to them. A person at our desk reviews every application before you can see any request.</p>
      <form onSubmit={submit} className="panel mt-7 grid gap-5 sm:grid-cols-2">
        {FIELDS.map(([name, label, props]) => (
          <label key={name} className="label">{label}
            <input name={name} value={form[name]} onChange={set} required {...props} className="field" />
          </label>
        ))}
        <label className="label sm:col-span-2">Your role
          <select name="role" value={form.role} onChange={set} className="field">
            {["NGO", "Lawyer", "Social Worker", "Student"].map((role) => <option key={role}>{role}</option>)}
          </select>
        </label>
        <label className="label sm:col-span-2">Your experience
          <span className="hint block">Where you have worked with women in need, and how our desk can confirm it.</span>
          <textarea name="experience" value={form.experience} onChange={set} rows={4} required minLength={20} maxLength={1000} className="field" />
        </label>
        <label className="flex cursor-pointer items-start gap-3 sm:col-span-2">
          <input type="checkbox" name="consent" checked={form.consent} onChange={set} required className="mt-0.5 h-6 w-6 shrink-0 accent-plum-700" />
          <span>I will keep every request private, never ask a woman for her name or address unless she offers it, and tell her to call 112 if she is in danger.</span>
        </label>
        <div className="space-y-4 sm:col-span-2">
          <Notice>{error}</Notice>
          <button type="submit" disabled={sending} className="btn-main">{sending ? "Sending…" : "Send application"}</button>
          <p className="hint">Only the support desk can see your contact details.</p>
        </div>
      </form>
    </div>
  );
}

export default Volunteer;
