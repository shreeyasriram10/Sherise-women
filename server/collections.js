// "volunteers" holds sign-ups from before accounts existed. They cannot sign in, but the desk can ask them to apply again.
export const COLLECTIONS = ["volunteers", "users", "sessions", "cases", "notifications", "checkins", "incidents", "audit"];

/** Fills in anything missing. */
export function withCollections(saved) {
  const data = {};
  for (const name of COLLECTIONS) data[name] = Array.isArray(saved?.[name]) ? saved[name] : [];
  return data;
}
