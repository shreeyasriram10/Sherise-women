import express from "express";
import cors from "cors";
import { CATEGORIES, VOLUNTEER_ROLES } from "./catalog.js";
import { ApiError, hasDueWork, runDueWork } from "./core.js";
import { companionRoutes } from "./companion.js";
import { ensureDemoAccounts } from "./demo.js";
import { accountRoutes } from "./routes/accounts.js";
import { deskRoutes } from "./routes/desk.js";
import { requestRoutes } from "./routes/requests.js";
import { safetyRoutes } from "./routes/safety.js";
import { rateLimit, secretsMatch } from "./security.js";

export { AUTHORITIES, CATEGORIES } from "./catalog.js";

export function createApp({ store, documents, deskKey, allowedOrigin = "", limits = {}, demoPassword = "", pollSeconds = 4, ai = null }) {
  if (!deskKey || deskKey.length < 12) throw new Error("DESK_KEY must be at least 12 characters.");
  if (demoPassword && demoPassword.length < 8) throw new Error("DEMO_PASSWORD must be at least 8 characters.");

  const app = express();
  app.disable("x-powered-by");
  if (allowedOrigin) app.use("/api", cors({ origin: allowedOrigin, credentials: true }));
  app.use("/api", (req, res, next) => {
    res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    // Another website must not be able to act with a signed-in person's cookie.
    const origin = req.get("origin");
    if (!["GET", "HEAD"].includes(req.method) && origin && origin !== allowedOrigin) {
      let host = "";
      try { host = new URL(origin).host; } catch { /* refused below */ }
      if (host !== req.get("host") && host !== req.get("x-forwarded-host")) throw new ApiError(403, "That request came from another website.");
    }
    next();
  });
  const json = express.json({ limit: "20kb" });
  const longJson = express.json({ limit: "80kb" });
  app.use("/api", (req, res, next) => (req.path.startsWith("/volunteers/documents/") ? next() : (req.path === "/companion/turn" ? longJson : json)(req, res, next)));

  const minutes = (n) => n * 60 * 1000;
  const limiters = {
    submitLimit: rateLimit({ windowMs: minutes(15), max: limits.submit ?? 12 }),
    messageLimit: rateLimit({ windowMs: minutes(5), max: limits.message ?? 40 }),
    guessLimit: rateLimit({ windowMs: minutes(15), max: limits.guess ?? 20, countOnlyFailures: true }),
    companionLimit: rateLimit({ windowMs: minutes(15), max: limits.companion ?? 10 }),
    turnLimit: rateLimit({ windowMs: minutes(15), max: limits.turn ?? 90 }),
    demoLimit: rateLimit({ windowMs: minutes(15), max: limits.demo ?? 40 })
  };

  app.get("/api/health", (_req, res) => res.json({ ok: true, service: "SheRise API" }));

  let demoReady = null;
  app.use("/api", async (_req, _res, next) => {
    demoReady ??= ensureDemoAccounts(store, demoPassword).catch((error) => { demoReady = null; throw error; });
    await demoReady;
    next();
  });

  app.get("/api/config", (_req, res) => res.json({ categories: CATEGORIES, volunteerRoles: VOLUNTEER_ROLES, pollSeconds, demo: Boolean(demoPassword), companion: app.locals.companionReady() }));
  app.get("/api/stats", async (_req, res) => {
    res.json(
      await store.read((data) => ({
        approvedVolunteers: data.users.filter((user) => user.role === "volunteer" && !user.demo && user.volunteer.status === "Approved").length,
        openRequests: data.cases.filter((item) => item.status === "Open" && !item.demo).length,
        resolvedRequests: data.cases.filter((item) => item.status === "Resolved" && !item.demo).length
      }))
    );
  });

  // Reminders and missed check-ins. Hosts like Vercel have no always-running process, so any visit moves them along.
  let nextCheck = 0;
  const catchUp = async (_req, _res, next) => {
    if (Date.now() >= nextCheck) {
      nextCheck = Date.now() + (limits.dueWorkMs ?? 5000);
      if (await store.read(hasDueWork)) await store.update(runDueWork);
    }
    next();
  };
  app.use(["/api/notifications", "/api/desk", "/api/safety"], catchUp);

  app.use("/api/desk", limiters.guessLimit, (req, _res, next) => {
    if (!secretsMatch(req.get("x-desk-key") ?? "", deskKey)) throw new ApiError(401, "That desk key is not correct.");
    next();
  });

  const context = { store, documents, demo: Boolean(demoPassword), ai, ...limiters };
  accountRoutes(app, context);
  requestRoutes(app, context);
  safetyRoutes(app, context);
  deskRoutes(app, context);
  companionRoutes(app, context);

  app.use("/api", () => { throw new ApiError(404, "Not found."); });
  app.use((error, _req, res, _next) => {
    const status = error.status ?? 500;
    // Log the fault, never the request body: it can hold someone's story.
    if (status >= 500) console.error("SheRise API error:", error.stack);
    const message = error instanceof ApiError ? error.message : status === 413 ? "That file is too large. The limit is 3 MB." : status < 500 ? "That request could not be read." : "Something went wrong. Please try again.";
    res.status(status).json({ message });
  });
  return app;
}
