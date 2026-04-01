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
    throw new Error(errorBody.message || "Request failed");
  }

  return response.json();
}

export function createGovernmentCase(payload) {
  return request("/government/cases", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getGovernmentCases(params = {}) {
  const query = new URLSearchParams();

  if (params.source) {
    query.set("source", params.source);
  }

  if (params.status) {
    query.set("status", params.status);
  }

  const queryString = query.toString();
  return request(`/government/cases${queryString ? `?${queryString}` : ""}`);
}

export function updateGovernmentCaseStatus(govCaseId, payload) {
  return request(`/government/cases/${govCaseId}/status`, {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}
