const API_BASE = "http://localhost:4000/api";

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {})
    },
    ...options
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    const message = errorBody.message || "Request failed";
    throw new Error(message);
  }

  return response.json();
}

export function registerVolunteer(payload) {
  return request("/volunteers", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function approveVolunteer(volunteerId) {
  return request(`/volunteers/${volunteerId}/approve`, {
    method: "PATCH"
  });
}

export function getVolunteers() {
  return request("/volunteers");
}

export function getVolunteer(volunteerId) {
  return request(`/volunteers/${volunteerId}`);
}

export function getOpenCases(volunteerId) {
  return request(`/cases?status=open&volunteerId=${volunteerId}`);
}

export function getMyCases(volunteerId) {
  return request(`/cases?status=assigned&volunteerId=${volunteerId}`);
}

export function getSkippedCases(volunteerId) {
  return request(`/cases?status=skipped&volunteerId=${volunteerId}`);
}

export function getResolvedCases(volunteerId) {
  return request(`/cases?status=resolved&volunteerId=${volunteerId}`);
}

export function acceptCase(caseId, volunteerId) {
  return request(`/cases/${caseId}/accept`, {
    method: "PATCH",
    body: JSON.stringify({ volunteerId })
  });
}

export function rejectCase(caseId, volunteerId) {
  return request(`/cases/${caseId}/reject`, {
    method: "PATCH",
    body: JSON.stringify({ volunteerId })
  });
}

export function resolveCase(caseId, volunteerId) {
  return request(`/cases/${caseId}/resolve`, {
    method: "PATCH",
    body: JSON.stringify({ volunteerId })
  });
}

export function markCaseInProgress(caseId, volunteerId) {
  return request(`/cases/${caseId}/in-progress`, {
    method: "PATCH",
    body: JSON.stringify({ volunteerId })
  });
}

export function addCaseNotes(caseId, volunteerId, notes) {
  return request(`/cases/${caseId}/notes`, {
    method: "PATCH",
    body: JSON.stringify({ volunteerId, notes })
  });
}

export function flagCaseSuspicious(caseId, volunteerId) {
  return request(`/cases/${caseId}/flag-suspicious`, {
    method: "PATCH",
    body: JSON.stringify({ volunteerId })
  });
}

export function rejectVolunteer(volunteerId) {
  return request(`/volunteers/${volunteerId}/reject`, {
    method: "PATCH"
  });
}
