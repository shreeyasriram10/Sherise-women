export const COLLECTIONS = ["users", "sessions", "cases", "notifications", "checkins", "incidents", "audit"];

/** Fills in anything missing, and drops the sign-ups from before accounts existed. */
export function withCollections(saved) {
  const data = {};
  for (const name of COLLECTIONS) data[name] = Array.isArray(saved?.[name]) ? saved[name] : [];
  return data;
}
