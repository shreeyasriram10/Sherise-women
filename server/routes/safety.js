import { ApiError, HOUR, newId, now, requireUser, text } from "../core.js";

export function safetyRoutes(app, { store }) {
  app.get("/api/notifications", async (req, res) => {
    res.json(
      await store.read((data) => {
        const user = requireUser(data, req);
        return data.notifications.filter((entry) => entry.userId === user.id).slice(-60).reverse().map(({ id, type, caseId, text: body, at, readAt }) => ({ id, type, caseId, text: body, at, readAt }));
      })
    );
  });
  app.post("/api/notifications/read", async (req, res) => {
    await store.update((data) => {
      const user = requireUser(data, req);
      for (const entry of data.notifications) if (entry.userId === user.id && (!req.body?.id || entry.id === req.body.id)) entry.readAt ??= now();
    });
    res.json({ ok: true });
  });

  const safetyView = (data, user) => {
    const last = data.checkins.filter((entry) => entry.userId === user.id).at(-1);
    return { contact: user.trustedContact ?? null, checkin: last ? { status: last.status, dueAt: last.dueAt } : null };
  };
  app.get("/api/safety", async (req, res) => {
    res.json(await store.read((data) => safetyView(data, requireUser(data, req, "member"))));
  });
  app.put("/api/safety/contact", async (req, res) => {
    res.json(
      await store.update((data) => {
        const user = requireUser(data, req, "member");
        if (user.demo) throw new ApiError(403, "This is off for the demo account.");
        const body = req.body ?? {};
        if (body.remove === true) delete user.trustedContact;
        else {
          const phone = text(body.phone, { field: "Phone number", min: 1, max: 20 }).replace(/[\s-]/g, "");
          if (!/^(\+91)?[6-9]\d{9}$/.test(phone)) throw new ApiError(400, "Enter a valid 10-digit Indian mobile number.");
          if (body.contactAgreed !== true) throw new ApiError(400, "Please ask this person first.");
          user.trustedContact = { name: text(body.name, { field: "Name", min: 2, max: 60 }), phone, shareWithDesk: body.shareWithDesk === true };
        }
        return safetyView(data, user);
      })
    );
  });
  app.post("/api/safety/checkin", async (req, res) => {
    res.json(
      await store.update((data) => {
        const user = requireUser(data, req, "member");
        const minutes = Number(req.body?.minutes);
        if (!Number.isInteger(minutes) || minutes < 5 || minutes > 24 * 60) throw new ApiError(400, "Choose between 5 minutes and 24 hours.");
        for (const entry of data.checkins) if (entry.userId === user.id && entry.status === "Running") entry.status = "Replaced";
        data.checkins.push({ id: newId(), userId: user.id, demo: Boolean(user.demo), note: text(req.body.note, { field: "Note", max: 200 }), startedAt: now(), dueAt: new Date(Date.now() + (minutes * HOUR) / 60).toISOString(), status: "Running" });
        return safetyView(data, user);
      })
    );
  });
  app.post("/api/safety/checkin/safe", async (req, res) => {
    res.json(
      await store.update((data) => {
        const user = requireUser(data, req, "member");
        const last = data.checkins.filter((entry) => entry.userId === user.id && ["Running", "Missed"].includes(entry.status)).at(-1);
        if (!last) throw new ApiError(404, "No check-in is running.");
        Object.assign(last, { status: "Safe", endedAt: now() });
        return safetyView(data, user);
      })
    );
  });
}
