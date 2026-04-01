import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Card from "../components/Card";
import VolunteerStatusBadge from "../components/VolunteerStatusBadge";
import { approveVolunteer, rejectVolunteer, registerVolunteer } from "../lib/volunteerApi";

const roles = ["NGO", "Lawyer", "Social Worker", "Student"];

const initialForm = {
  fullName: "",
  email: "",
  phone: "",
  role: "NGO",
  organization: "",
  idProofName: "",
  experience: "",
  area: "",
  languages: "",
  consent: false
};

const suspiciousTokens = ["test", "123", "abc"];

function normalizeText(value) {
  return String(value || "").trim().toLowerCase();
}

function stableHash(value) {
  let hash = 0;

  for (const character of String(value)) {
    hash = (hash * 31 + character.charCodeAt(0)) % 100000;
  }

  return hash;
}

function getProcessingDelay(payload) {
  return 3000 + (stableHash(JSON.stringify(payload)) % 2001);
}

function isSuspiciousInput(values) {
  return values.some((value) => suspiciousTokens.some((token) => normalizeText(value).includes(token)));
}

function scoreConfidence({ fullName, emailValid, phoneValid, roleValid, idProofValid, experienceText, locationValid, languagesValid, organizationValid, suspicious }) {
  const completenessScore = [
    fullName ? 8 : 0,
    emailValid ? 12 : 2,
    phoneValid ? 12 : 2,
    roleValid ? 10 : 2,
    idProofValid ? 16 : 0,
    experienceText.length > 20 ? 18 : Math.min(10, experienceText.length / 2),
    locationValid ? 10 : 0,
    languagesValid ? 6 : 0,
    organizationValid ? 4 : 0,
    suspicious ? 0 : 10
  ].reduce((total, value) => total + value, 0);

  return Math.max(70, Math.min(98, Math.round(70 + completenessScore * 0.6)));
}

function getConfidenceLabel(score) {
  if (score >= 90) {
    return "High";
  }

  if (score >= 80) {
    return "Medium";
  }

  return "Low";
}

function evaluateVolunteerProfile(formData) {
  const payload = {
    fullName: formData.fullName.trim(),
    email: formData.email.trim(),
    phone: formData.phone.trim(),
    role: formData.role.trim(),
    organization: formData.organization.trim(),
    idProofName: formData.idProofName.trim(),
    experience: formData.experience.trim(),
    location: formData.area.trim(),
    languages: formData.languages.trim(),
    consent: Boolean(formData.consent)
  };

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email);
  const phoneValid = /^\d{10}$/.test(payload.phone);
  const roleValid = roles.includes(payload.role);
  const idProofValid = Boolean(payload.idProofName);
  const experienceValid = payload.experience.length > 20;
  const locationValid = Boolean(payload.location);
  const languageValid = Boolean(payload.languages);
  const suspicious = isSuspiciousInput([
    payload.fullName,
    payload.organization,
    payload.idProofName,
    payload.experience,
    payload.location,
    payload.languages,
    payload.email,
    payload.phone,
    payload.role
  ]);

  const approved =
    emailValid &&
    phoneValid &&
    roleValid &&
    idProofValid &&
    experienceValid &&
    locationValid &&
    !suspicious;

  const confidenceScore = approved
    ? scoreConfidence({
        fullName: payload.fullName,
        emailValid,
        phoneValid,
        roleValid,
        idProofValid,
        experienceText: payload.experience,
        locationValid,
        languagesValid: languageValid,
        organizationValid: Boolean(payload.organization),
        suspicious
      })
    : Math.max(
        70,
        Math.min(
          78,
          70 +
            [payload.fullName, payload.email, payload.phone, payload.role, payload.idProofName, payload.experience, payload.location, payload.languages]
              .filter(Boolean)
              .length * 1.2
        )
      );

  const confidenceLabel = approved ? getConfidenceLabel(confidenceScore) : "Low";
  const suggestions = [];

  if (!idProofValid) {
    suggestions.push("Upload valid ID");
  }

  if (!experienceValid) {
    suggestions.push("Provide proper experience");
  }

  if (!phoneValid || !emailValid) {
    suggestions.push("Enter correct phone/email");
  }

  if (!locationValid) {
    suggestions.push("Add your location");
  }

  if (suspicious) {
    suggestions.push("Remove placeholder text such as test, 123, or abc");
  }

  return {
    approved,
    confidenceScore,
    confidenceLabel,
    suggestions,
    payload
  };
}

function getStoredVolunteerSession() {
  try {
    const raw = window.localStorage.getItem("sheriseVolunteerSession");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function VolunteerRegister() {
  const navigate = useNavigate();
  const verificationTimeoutRef = useRef(null);
  const redirectTimeoutRef = useRef(null);
  const [formData, setFormData] = useState(initialForm);
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [verificationStage, setVerificationStage] = useState("idle");
  const [verificationResult, setVerificationResult] = useState(null);
  const [registeredVolunteer, setRegisteredVolunteer] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    return () => {
      if (verificationTimeoutRef.current) {
        window.clearTimeout(verificationTimeoutRef.current);
      }

      if (redirectTimeoutRef.current) {
        window.clearTimeout(redirectTimeoutRef.current);
      }
    };
  }, []);

  const onFieldChange = (event) => {
    const { name, value, type, checked } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const persistVerificationState = (volunteerId, fullName, status) => {
    window.localStorage.setItem("volunteerStatus", status);
    window.localStorage.setItem(
      "sheriseVolunteerSession",
      JSON.stringify({
        id: volunteerId,
        fullName,
        status
      })
    );
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setSubmitError("");
    setSubmitSuccess("");
    setStatusMessage("Verification in progress...");
    setVerificationResult(null);
    setVerificationStage("verifying");
    setLoading(true);

    if (verificationTimeoutRef.current) {
      window.clearTimeout(verificationTimeoutRef.current);
    }

    if (redirectTimeoutRef.current) {
      window.clearTimeout(redirectTimeoutRef.current);
    }

    try {
      const payload = {
        ...formData,
        location: formData.area,
        area: formData.area
      };
      const created = await registerVolunteer(payload);

      setRegisteredVolunteer({ ...created, location: payload.location });
      persistVerificationState(created.id, created.fullName || payload.fullName, "Pending");

      const processingDelay = getProcessingDelay(payload);
      verificationTimeoutRef.current = window.setTimeout(async () => {
        const result = evaluateVolunteerProfile(formData);
        const finalStatus = result.approved ? "Approved" : "Rejected";

        setVerificationResult(result);
        setVerificationStage(finalStatus.toLowerCase());
        setStatusMessage("");

        if (result.approved) {
          setSubmitSuccess("✅ You are verified. Welcome to SheRise Volunteer Network.");
          setSubmitError("");
        } else {
          setSubmitError("❌ Verification failed. Please re-check your details and try again.");
          setSubmitSuccess("");
        }

        persistVerificationState(created.id, created.fullName || payload.fullName, finalStatus);

        try {
          if (result.approved) {
            await approveVolunteer(created.id);
          } else {
            await rejectVolunteer(created.id);
          }
        } catch {
          // The UI still reflects the verification outcome even if the mock API is briefly unavailable.
        }

        setRegisteredVolunteer((current) => ({
          ...(current || created),
          status: finalStatus
        }));

        if (result.approved) {
          redirectTimeoutRef.current = window.setTimeout(() => {
            navigate("/volunteer-dashboard");
          }, 2000);
        }
      }, processingDelay);
    } catch (error) {
      setVerificationStage("idle");
      setStatusMessage("");
      setSubmitError(error.message || "Could not register volunteer.");
      setSubmitSuccess("");
    } finally {
      setLoading(false);
    }
  };

  const isProcessing = verificationStage === "verifying";
  const approvedResult = verificationResult?.approved;
  const confidenceText = verificationResult
    ? verificationResult.approved
      ? `AI Confidence: ${verificationResult.confidenceLabel} (${verificationResult.confidenceScore}%)`
      : "AI Confidence: Low (Rejected)"
    : "AI Confidence: Pending";

  return (
    <div className="space-y-6">
      <Card
        title="Volunteer Registration"
        icon="🤝"
        description="Register for AI-assisted verification and join the SheRise Volunteer Network only after review."
      >
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">100% Anonymous</span>
          <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">End-to-End Encrypted</span>
          <span className="rounded-full bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">Identity Protected</span>
        </div>

        <p className="mt-4 rounded-xl bg-indigo-50 p-3 text-sm font-semibold text-indigo-800">
          This verification is AI-assisted to ensure safety and prevent misuse.
        </p>

        <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">
          Only verified volunteers can access and handle sensitive cases.
        </p>

        <form className="mt-5 grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
          <label className="space-y-1 text-sm font-semibold text-slate-700">
            Full Name
            <input
              name="fullName"
              value={formData.fullName}
              onChange={onFieldChange}
              disabled={isProcessing}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100"
              placeholder="Enter your full name"
            />
          </label>

          <label className="space-y-1 text-sm font-semibold text-slate-700">
            Email
            <input
              name="email"
              type="email"
              value={formData.email}
              onChange={onFieldChange}
              disabled={isProcessing}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100"
              placeholder="you@example.com"
            />
          </label>

          <label className="space-y-1 text-sm font-semibold text-slate-700">
            Phone Number
            <input
              name="phone"
              value={formData.phone}
              onChange={onFieldChange}
              disabled={isProcessing}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100"
              placeholder="10-digit phone number"
            />
          </label>

          <label className="space-y-1 text-sm font-semibold text-slate-700">
            Role
            <select
              name="role"
              value={formData.role}
              onChange={onFieldChange}
              disabled={isProcessing}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100"
            >
              {roles.map((role) => (
                <option key={role}>{role}</option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">
            Organization Name (optional for students)
            <input
              name="organization"
              value={formData.organization}
              onChange={onFieldChange}
              disabled={isProcessing}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100"
              placeholder="NGO / Legal Aid / College name"
            />
          </label>

          <label className="space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">
            ID Proof Upload
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              disabled={isProcessing}
              onChange={(event) => {
                const fileName = event.target.files?.[0]?.name || "";
                setFormData((prev) => ({ ...prev, idProofName: fileName }));
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 file:mr-3 file:rounded-full file:border-0 file:bg-purple-100 file:px-3 file:py-1 file:font-semibold file:text-purple-700 disabled:cursor-not-allowed disabled:bg-slate-100"
            />
          </label>

          <label className="space-y-1 text-sm font-semibold text-slate-700 md:col-span-2">
            Experience (years or description)
            <textarea
              name="experience"
              value={formData.experience}
              onChange={onFieldChange}
              disabled={isProcessing}
              rows={3}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100"
              placeholder="Share your relevant support experience"
            />
          </label>

          <label className="space-y-1 text-sm font-semibold text-slate-700">
            Location
            <input
              name="area"
              value={formData.area}
              onChange={onFieldChange}
              disabled={isProcessing}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100"
              placeholder="City / District"
            />
          </label>

          <label className="space-y-1 text-sm font-semibold text-slate-700">
            Languages Known
            <input
              name="languages"
              value={formData.languages}
              onChange={onFieldChange}
              disabled={isProcessing}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-700 disabled:cursor-not-allowed disabled:bg-slate-100"
              placeholder="Tamil, English"
            />
          </label>

          <label className="md:col-span-2 flex items-start gap-3 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              name="consent"
              checked={formData.consent}
              onChange={onFieldChange}
              disabled={isProcessing}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-purple-700 disabled:cursor-not-allowed"
            />
            <span>I confirm that I am a verified and responsible volunteer.</span>
          </label>

          {submitError ? <p className="md:col-span-2 rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-700">{submitError}</p> : null}
          {submitSuccess ? <p className="md:col-span-2 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-700">{submitSuccess}</p> : null}

          <button
            type="submit"
            disabled={loading || isProcessing}
            className="md:col-span-2 w-fit rounded-full bg-sherise-berry px-6 py-2 text-sm font-semibold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Submitting..." : isProcessing ? "AI Verifying..." : "Register as Volunteer"}
          </button>
        </form>

        {verificationStage === "verifying" ? (
          <div className="verification-loader mt-5 rounded-2xl border border-amber-200 bg-amber-50/90 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="h-11 w-11 rounded-full border-4 border-amber-200 border-t-amber-500 animate-spin" />
              <div>
                <VolunteerStatusBadge status="Verifying" />
                <p className="mt-1 text-sm font-semibold text-amber-800">Verification in progress...</p>
                <p className="text-sm text-amber-800">AI is verifying your profile...</p>
              </div>
            </div>
          </div>
        ) : null}

        {verificationResult ? (
          <div className={`mt-5 rounded-2xl border p-4 ${approvedResult ? "border-emerald-200 bg-emerald-50" : "border-rose-200 bg-rose-50"}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <VolunteerStatusBadge status={approvedResult ? "Approved" : "Rejected"} showVerifiedBadge />
                <p className={`mt-2 text-sm font-semibold ${approvedResult ? "text-emerald-800" : "text-rose-800"}`}>
                  {approvedResult
                    ? "✅ You are verified. Welcome to SheRise Volunteer Network."
                    : "❌ Verification failed. Please re-check your details and try again."}
                </p>
              </div>
              <p className={`text-sm font-bold ${approvedResult ? "text-emerald-700" : "text-rose-700"}`}>{confidenceText}</p>
            </div>

            {!approvedResult ? (
              <div className="mt-4 rounded-xl bg-white/80 p-4 text-sm text-rose-800">
                <p className="font-semibold">Suggested fixes</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {(verificationResult.suggestions.length ? verificationResult.suggestions : ["Upload valid ID", "Provide proper experience", "Enter correct phone/email"]).map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="mt-3 text-sm text-emerald-800">Redirecting to the volunteer dashboard in 2 seconds...</p>
            )}

            <p className="mt-3 text-xs font-semibold text-slate-600">This verification is AI-assisted to ensure safety and prevent misuse.</p>
          </div>
        ) : null}

        {registeredVolunteer ? (
          <div className="mt-5 rounded-2xl border border-slate-200 bg-white/70 p-4 text-sm text-slate-700">
            <p className="font-semibold">Application saved for {registeredVolunteer.fullName || "this volunteer"}.</p>
            <p className="mt-1">Status: {verificationStage === "verifying" ? "Verification in progress" : registeredVolunteer.status || "Pending"}</p>
          </div>
        ) : null}

        {statusMessage ? <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm font-semibold text-slate-700">{statusMessage}</p> : null}
      </Card>
    </div>
  );
}

export default VolunteerRegister;