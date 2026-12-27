import { CATEGORIES } from "./catalog.js";
import { hashPassword, newId, now } from "./core.js";
import { createToken, hashSecret } from "./security.js";

/**
 * Exactly one demo member and one demo volunteer, only when DEMO_PASSWORD is set.
 * They are marked as demo: they see each other's requests and never a real one.
 */
export async function ensureDemoAccounts(store, password) {
  if (!password) {
    const old = await store.read((data) => data.users.some((user) => user.demo));
    if (old) await store.update((data) => {
      const ids = new Set(data.users.filter((user) => user.demo).map((user) => user.id));
      data.users = data.users.filter((user) => !user.demo);
      data.cases = data.cases.filter((item) => !item.demo);
      for (const name of ["sessions", "notifications", "checkins"]) data[name] = data[name].filter((entry) => !ids.has(entry.userId));
    });
    return;
  }
  const version = hashSecret(password);
  if (await store.read((data) => data.users.filter((user) => user.demo && user.demoVersion === version).length === 2)) return;
  const passwordHash = await hashPassword(password);
  await store.update((data) => {
    for (const role of ["member", "volunteer"]) {
      const found = data.users.find((user) => user.demo && user.role === role);
      if (found) { Object.assign(found, { passwordHash, demoVersion: version }); continue; }
      data.users.push({
        id: newId(), role, demo: true, demoVersion: version, username: `demo-${role}`, passwordHash, recoveryHash: hashSecret(createToken()),
        displayName: role === "member" ? "Demo Member" : "Demo Volunteer", language: "en", createdAt: now(),
        ...(role === "member" ? { location: "", alwaysAnonymous: false } : {
          volunteer: { role: "General volunteer", categories: [...CATEGORIES], experience: "Demonstration account, not a real volunteer.", intro: "Demonstration account.", qualifications: "", organization: "", location: "Demo", languages: "English", availability: "Any time", email: "", phone: "", available: true, status: "Approved", identityCheck: "Not checked", qualificationCheck: "Not checked", documents: [] }
        })
      });
    }
  });
}
