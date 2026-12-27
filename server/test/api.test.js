import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { createApp } from "../app.js";
import { fileDocuments } from "../documents.js";
import { createPgStore } from "../pgStore.js";
import { createStore } from "../store.js";

const DESK_KEY = "test-desk-key-123";
const sample = { category: "Dowry pressure", description: "They keep asking my family for money.", location: "Cuddalore" };
const application = {
  password: "a-good-password", displayName: "Asha Kumar", email: "asha@example.com", phone: "98765 43210", role: "Lawyer",
  categories: ["Dowry pressure", "Legal help"], experience: "Five years of legal aid work with women.", intro: "I help with family law.",
  qualifications: "LLB", location: "Chennai", languages: "Tamil, English", availability: "Evenings", consent: true
};
const PDF = Buffer.from("%PDF-1.4 test");

async function start({ makeStore, limits = { submit: 9999, message: 9999, guess: 9999, dueWorkMs: 0 }, demoPassword } = {}) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "sherise-"));
  const store = makeStore ? await makeStore() : createStore(path.join(directory, "store.json"));
  const server = createApp({ store, documents: fileDocuments(path.join(directory, "documents")), deskKey: DESK_KEY, limits, demoPassword }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  // Each browser() has its own cookie, like a separate person's phone.
  const browser = (headers = {}) => {
    let cookie = "";
    return async (method, url, body, extra = {}) => {
      const raw = Buffer.isBuffer(body);
      const response = await fetch(base + url, {
        method, headers: { "content-type": raw ? "application/octet-stream" : "application/json", ...(cookie && { cookie }), ...headers, ...extra },
        body: raw ? body : body && JSON.stringify(body)
      });
      const set = response.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0];
      const text = await response.text();
      let parsed = text;
      try { parsed = JSON.parse(text); } catch { /* a document */ }
      return { status: response.status, body: parsed, setCookie: set, type: response.headers.get("content-type") };
    };
  };
  return { store, browser, stop: async () => { server.close(); server.closeAllConnections(); await fs.rm(directory, { recursive: true, force: true }); } };
}

const stores = {
  "local file": undefined,
  Postgres: async () => {
    const socket = new PGLiteSocketServer({ db: await PGlite.create(), port: 0, host: "127.0.0.1", maxConnections: 5 });
    await socket.start();
    const { default: pg } = await import("pg");
    const port = Number(socket.getServerConn().split(":").at(-1));
    const pool = new pg.Pool({ host: "127.0.0.1", port, user: "postgres", database: "postgres", max: 1 });
    closers.push(async () => { await pool.end(); await socket.stop(); });
    return createPgStore({ pool });
  }
};
const closers = [];
after(async () => { for (const close of closers) await close(); });

for (const [name, makeStore] of Object.entries(stores)) {
  describe(`SheRise API on ${name}`, () => {
    let api, desk, count = 0;
    before(async () => { api = await start({ makeStore }); desk = api.browser({ "x-desk-key": DESK_KEY, "x-desk-name": "Tester" }); });
    after(() => api.stop());

    const saved = () => api.store.read((data) => structuredClone(data));
    async function member(extra) {
      const call = api.browser();
      const username = `member${(count += 1)}`;
      const { body, status } = await call("POST", "/auth/register", { username, password: "a-good-password", displayName: "Meena", ...extra });
      assert.equal(status, 201);
      return { call, username, id: body.user.id, recoveryCode: body.recoveryCode };
    }
    async function volunteer({ approve = true, ...extra } = {}) {
      const call = api.browser();
      const username = `helper${(count += 1)}`;
      const { body, status } = await call("POST", "/volunteers", { ...application, username, ...extra });
      assert.equal(status, 201);
      if (approve) {
        assert.equal((await call("POST", "/volunteers/documents/identity", PDF)).status, 201);
        assert.equal((await desk("POST", `/desk/volunteers/${body.user.id}/review`, { identityCheck: "Passed", status: "Approved" })).status, 200);
      }
      return { call, username, id: body.user.id };
    }
    async function matched(extra) {
      const [she, helper] = [await member(), await volunteer()];
      const { body } = await she.call("POST", "/me/requests", { ...sample, ...extra });
      assert.equal((await helper.call("POST", `/cases/${body.id}/accept`)).status, 200);
      return { she, helper, id: body.id };
    }

    /* Without an account */

    test("a request without an account returns a private code that opens it", async () => {
      const call = api.browser();
      const { code, request } = (await call("POST", "/requests", sample)).body;
      assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      assert.equal((await call("POST", "/requests/track", { code: code.toLowerCase().replaceAll("-", " ") })).body.id, request.id);
      assert.equal((await call("POST", "/requests/track", { code: "AAAA-AAAA-AAAA" })).status, 404);
      assert.equal((await call("POST", "/requests/track", {})).status, 404);
      assert.equal((await call("POST", "/requests/delete", { code })).status, 200);
      assert.equal((await call("POST", "/requests/track", { code })).status, 404);
    });

    test("a request without an account can chat and escalate only with consent", async () => {
      const [guest, helper] = [api.browser(), await volunteer()];
      const { code, request } = (await guest("POST", "/requests", sample)).body;
      await helper.call("POST", `/cases/${request.id}/accept`);
      await helper.call("POST", `/cases/${request.id}/messages`, { text: "Are you safe?" });
      assert.deepEqual((await guest("POST", "/requests/messages", { code, text: "Yes" })).body.messages.map((m) => m.from), ["volunteer", "requester"]);
      const escalate = () => helper.call("POST", `/cases/${request.id}/escalate`, { reason: "Needs legal protection" });
      assert.equal((await escalate()).status, 403);
      await guest("POST", "/requests/consent", { code, escalationConsent: true });
      const act = async (body) => (await desk("POST", `/desk/cases/${gov}/action`, body)).status;
      const gov = (await escalate()).body.escalation.id;
      assert.equal(await act({ action: "close" }), 409);
      assert.equal(await act({ action: "assign", authority: "Nobody" }), 400);
      assert.equal(await act({ action: "assign", authority: "Legal Aid" }), 200);
      assert.equal(await act({ action: "resolve", resolutionNotes: "Protection order filed" }), 200);
      assert.equal(await act({ action: "close" }), 200);
      assert.equal((await guest("POST", "/requests/delete", { code })).status, 409);
    });

    /* Accounts */

    test("register, sign out, sign in; the cookie is hidden from scripts", async () => {
      const she = await member();
      const wrong = await she.call("POST", "/auth/login", { username: she.username, password: "wrong-password" });
      assert.equal(wrong.status, 401);
      await she.call("POST", "/auth/logout");
      assert.equal((await she.call("GET", "/auth/me")).body.user, null);
      const login = await she.call("POST", "/auth/login", { username: she.username.toUpperCase(), password: "a-good-password" });
      assert.match(login.setCookie, /HttpOnly/);
      assert.match(login.setCookie, /SameSite=Lax/);
      assert.equal((await she.call("GET", "/auth/me")).body.user.username, she.username);
      assert.equal((await api.browser()("POST", "/auth/register", { username: she.username, password: "a-good-password", displayName: "Copy" })).status, 409);
      assert.equal((await api.browser()("POST", "/auth/register", { username: "short", password: "1234567", displayName: "Copy" })).status, 400);
    });

    test("a signed-out session cannot be used again", async () => {
      const she = await member();
      const login = await she.call("POST", "/auth/login", { username: she.username, password: "a-good-password" });
      const old = { cookie: login.setCookie.split(";")[0] };
      await she.call("POST", "/auth/logout");
      assert.equal((await api.browser()("GET", "/me/requests", undefined, old)).status, 401);
    });

    test("the recovery code resets the password once and signs out other phones", async () => {
      const she = await member();
      const other = api.browser();
      const reset = (recoveryCode) => other("POST", "/auth/reset", { username: she.username, recoveryCode, password: "another-password" });
      assert.equal((await reset("AAAA-AAAA-AAAA")).status, 401);
      const done = await reset(she.recoveryCode);
      assert.equal(done.status, 200);
      assert.notEqual(done.body.recoveryCode, she.recoveryCode);
      assert.equal((await she.call("GET", "/auth/me")).body.user, null);
      assert.equal((await reset(she.recoveryCode)).status, 401);
      assert.equal((await other("POST", "/auth/login", { username: she.username, password: "another-password" })).status, 200);
    });

    test("passwords, recovery codes and session keys are never saved in readable form", async () => {
      const she = await member({ password: "SECRET-password-1" });
      const login = await she.call("POST", "/auth/login", { username: she.username, password: "SECRET-password-1" });
      const everything = JSON.stringify(await saved());
      for (const secret of ["SECRET-password-1", she.recoveryCode, she.recoveryCode.replaceAll("-", ""), login.setCookie.split(/[=;]/)[1]]) assert.ok(!everything.includes(secret));
    });

    test("nobody can register as anything but a member or a volunteer", async () => {
      const call = api.browser();
      const { body } = await call("POST", "/auth/register", { username: `sneaky${(count += 1)}`, password: "a-good-password", displayName: "Sneaky", role: "admin", volunteer: { status: "Approved" }, demo: true });
      assert.deepEqual([body.user.role, body.user.demo, body.user.volunteer], ["member", false, undefined]);
      await call("PATCH", "/auth/me", { role: "volunteer", volunteer: { status: "Approved" } });
      assert.equal((await call("GET", "/cases")).status, 403);
    });

    test("deleting an account needs the password and removes her requests", async () => {
      const she = await member();
      await she.call("POST", "/me/requests", { ...sample, description: "DELETE-ME please" });
      assert.equal((await she.call("POST", "/auth/delete", { password: "wrong-password" })).status, 401);
      assert.equal((await she.call("POST", "/auth/delete", { password: "a-good-password" })).status, 200);
      const everything = JSON.stringify(await saved());
      assert.ok(!everything.includes("DELETE-ME") && !everything.includes(she.id));
    });

    test("requests sent from another website are refused", async () => {
      const she = await member();
      assert.equal((await she.call("POST", "/me/requests", sample, { origin: "https://evil.example" })).status, 403);
      assert.equal((await she.call("POST", "/me/requests", sample, { origin: "null" })).status, 403);
    });

    /* Volunteer checks */

    test("uploading a document does not verify anyone", async () => {
      const helper = await volunteer({ approve: false });
      const upload = await helper.call("POST", "/volunteers/documents/identity", PDF);
      assert.deepEqual([upload.body.user.volunteer.status, upload.body.user.volunteer.identityCheck], ["Pending", "Not checked"]);
      assert.equal((await helper.call("GET", "/cases")).status, 403);
      assert.equal((await helper.call("PATCH", "/auth/me", { status: "Approved", identityCheck: "Passed" })).body.user.volunteer.status, "Pending");
    });

    test("the desk cannot approve someone whose identity has not been checked", async () => {
      const helper = await volunteer({ approve: false });
      const review = (body) => desk("POST", `/desk/volunteers/${helper.id}/review`, body);
      assert.equal((await review({ status: "Approved" })).status, 409);
      assert.equal((await review({ identityCheck: "Passed" })).status, 409, "there is no document yet");
      await helper.call("POST", "/volunteers/documents/identity", PDF);
      assert.equal((await review({ identityCheck: "Passed", status: "Approved" })).status, 200);
    });

    test("only real PDF, JPG and PNG files are accepted, up to 3 MB", async () => {
      const helper = await volunteer({ approve: false });
      const send = async (bytes) => (await helper.call("POST", "/volunteers/documents/identity", bytes, { "content-type": "application/pdf" })).status;
      assert.equal(await send(Buffer.from("<html><script>alert(1)</script>")), 400);
      assert.equal(await send(Buffer.alloc(3 * 1024 * 1024 + 10, 0x25)), 413);
      const she = await member();
      assert.equal((await she.call("POST", "/volunteers/documents/identity", PDF)).status, 403);
    });

    test("documents open only at the desk, and each opening is recorded", async () => {
      const helper = await volunteer();
      const file = (await saved()).users.find((user) => user.id === helper.id).volunteer.documents[0];
      const url = `/desk/documents/${file.id}`;
      assert.equal((await helper.call("GET", url)).status, 401);
      assert.equal((await api.browser()("GET", url)).status, 401);
      const opened = await desk("GET", url);
      assert.deepEqual([opened.status, opened.type, opened.body], [200, "application/pdf", PDF.toString()]);
      assert.ok((await desk("GET", "/desk")).body.audit.some((entry) => entry.action === "Opened identity document" && entry.by === "Tester"));
      assert.ok(!JSON.stringify((await helper.call("GET", "/auth/me")).body).includes(file.id));
    });

    test("a title such as Lawyer is shown only after the qualification is checked", async () => {
      const { she, helper } = await matched();
      const shown = async () => (await she.call("GET", "/me/requests")).body[0].volunteer;
      assert.deepEqual(await shown(), { name: "Asha", role: "General volunteer", qualificationChecked: false });
      await helper.call("POST", "/volunteers/documents/qualification", PDF);
      await desk("POST", `/desk/volunteers/${helper.id}/review`, { qualificationCheck: "Passed" });
      assert.deepEqual(await shown(), { name: "Asha", role: "Lawyer", qualificationChecked: true });
    });

    test("suspending a volunteer ends access at once and frees her requests", async () => {
      const { she, helper, id } = await matched();
      await desk("POST", `/desk/volunteers/${helper.id}/review`, { status: "Suspended" });
      assert.equal((await helper.call("GET", "/cases")).status, 403);
      assert.equal((await helper.call("POST", `/cases/${id}/messages`, { text: "hello" })).status, 403);
      assert.equal((await she.call("GET", "/me/requests")).body[0].status, "Open");
    });

    test("changing an approved identity document needs a new check", async () => {
      const helper = await volunteer();
      await helper.call("POST", "/volunteers/documents/identity", PDF);
      assert.equal((await helper.call("GET", "/cases")).status, 403);
    });

    /* Who can see what */

    test("volunteers see only the kinds of request they chose", async () => {
      const helper = await volunteer({ categories: ["Education"] });
      const she = await member();
      const { body } = await she.call("POST", "/me/requests", sample);
      assert.ok(!(await helper.call("GET", "/cases")).body.open.some((item) => item.id === body.id));
      assert.equal((await helper.call("POST", `/cases/${body.id}/accept`)).status, 404);
    });

    test("members cannot reach each other's requests in any way", async () => {
      const [one, two] = [await member(), await member()];
      const { body } = await one.call("POST", "/me/requests", sample);
      assert.deepEqual((await two.call("GET", "/me/requests")).body, []);
      for (const url of [`/me/requests/${body.id}/consent`, `/me/requests/${body.id}/delete`, `/me/requests/${body.id}/feedback`, `/cases/${body.id}/messages`, `/cases/${body.id}/read`, `/cases/${body.id}/block`, `/cases/${body.id}/report`]) {
        assert.equal((await two.call("POST", url, { text: "x", details: "xxxxx", escalationConsent: true })).status, 404, url);
      }
    });

    test("only the assigned volunteer can read or act on a conversation", async () => {
      const { helper, she, id } = await matched();
      const other = await volunteer();
      await she.call("POST", `/cases/${id}/messages`, { text: "PRIVATE-WORDS" });
      for (const [method, action, body] of [["POST", "messages", { text: "hi" }], ["POST", "read"], ["PUT", "notes", { notes: "x" }], ["POST", "resolve"], ["POST", "release"], ["POST", "escalate", { reason: "xxxxx" }], ["POST", "appointments", {}]]) {
        assert.equal((await other.call(method, `/cases/${id}/${action}`, body)).status, 403, action);
      }
      assert.ok(!JSON.stringify((await other.call("GET", "/cases")).body).includes("PRIVATE-WORDS"));
      assert.ok(JSON.stringify((await helper.call("GET", "/cases")).body).includes("PRIVATE-WORDS"));
    });

    test("two volunteers cannot take the same request", async () => {
      const she = await member();
      const helpers = [await volunteer(), await volunteer()];
      const { body } = await she.call("POST", "/me/requests", sample);
      const results = await Promise.all(helpers.map((helper) => helper.call("POST", `/cases/${body.id}/accept`)));
      assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
    });

    test("her name is hidden when she asks anonymously, and shown only when she says so", async () => {
      const hidden = await matched({ anonymous: true });
      assert.equal((await hidden.helper.call("GET", "/cases")).body.active[0].memberName, "");
      const shown = await matched({ anonymous: false });
      const view = (await shown.helper.call("GET", "/cases")).body.active[0];
      assert.equal(view.memberName, "Meena");
      assert.ok(!JSON.stringify(view).includes(shown.she.username));
    });

    test("private notes and contact details never reach the member", async () => {
      const { she, helper, id } = await matched();
      await helper.call("PUT", `/cases/${id}/notes`, { notes: "PRIVATE-NOTE" });
      const view = JSON.stringify((await she.call("GET", "/me/requests")).body);
      for (const secret of ["PRIVATE-NOTE", application.email, "9876543210", "Kumar", helper.id]) assert.ok(!view.includes(secret), secret);
    });

    test("the desk is closed without its key", async () => {
      const [she, helper] = [await member(), await volunteer()];
      for (const call of [api.browser(), she.call, helper.call, api.browser({ "x-desk-key": "wrong" })]) {
        assert.equal((await call("GET", "/desk")).status, 401);
        assert.equal((await call("POST", `/desk/volunteers/${helper.id}/review`, { status: "Approved" })).status, 401);
      }
    });

    /* Notifications */

    test("notifications reach the right people and contain no private words", async () => {
      const [she, helper, unrelated] = [await member(), await volunteer(), await volunteer({ categories: ["Education"] })];
      const types = async (person) => (await person.call("GET", "/notifications")).body.map((entry) => entry.type);
      const { body } = await she.call("POST", "/me/requests", { ...sample, description: "PRIVATE-STORY of mine" });
      assert.ok((await types(helper)).includes("new-request"));
      assert.ok(!(await types(unrelated)).includes("new-request"));
      await helper.call("POST", `/cases/${body.id}/accept`);
      assert.ok((await types(she)).includes("accepted"));
      assert.ok(!(await types(helper)).includes("new-request"), "taken requests are no longer announced");
      await helper.call("POST", `/cases/${body.id}/messages`, { text: "PRIVATE-HELLO" });
      await helper.call("POST", `/cases/${body.id}/messages`, { text: "PRIVATE-AGAIN" });
      assert.equal((await types(she)).filter((type) => type === "message").length, 1, "one for the conversation");
      assert.ok(!JSON.stringify((await saved()).notifications).includes("PRIVATE"));
      assert.equal((await she.call("GET", "/me/requests")).body[0].unread, 2);
      await she.call("POST", `/cases/${body.id}/read`);
      assert.equal((await she.call("GET", "/me/requests")).body[0].unread, 0);
      assert.ok((await she.call("GET", "/notifications")).body.find((entry) => entry.type === "message").readAt);
    });

    test("one person cannot mark another person's notifications", async () => {
      const { she } = await matched();
      const id = (await she.call("GET", "/notifications")).body[0].id;
      await (await member()).call("POST", "/notifications/read", { id });
      assert.equal((await she.call("GET", "/notifications")).body[0].readAt, null);
    });

    /* Appointments, reminders, check-ins */

    test("an appointment needs the other person to accept, then reminds both once", async () => {
      const { she, helper, id } = await matched();
      const soon = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString();
      assert.equal((await she.call("POST", `/cases/${id}/appointments`, { at: "2020-01-01", way: "chat" })).status, 400);
      const [entry] = (await helper.call("POST", `/cases/${id}/appointments`, { at: soon, way: "call" })).body.appointments;
      const decide = (person, decision) => person.call("POST", `/cases/${id}/appointments/${entry.id}/${decision}`);
      assert.equal((await decide(helper, "confirm")).status, 409);
      assert.equal((await decide(she, "confirm")).body.appointments[0].status, "Confirmed");
      for (const person of [she, helper, she]) {
        const reminders = (await person.call("GET", "/notifications")).body.filter((item) => item.type === "appointment-soon");
        assert.equal(reminders.length, 1);
      }
      assert.equal((await decide(helper, "cancel")).body.appointments[0].status, "Cancelled");
    });

    test("a missed check-in tells the volunteer and the desk; the contact is shared only if allowed", async () => {
      const { she, helper } = await matched();
      const contact = { name: "Sister", phone: "9123456780", contactAgreed: true };
      assert.equal((await she.call("PUT", "/safety/contact", { ...contact, contactAgreed: false })).status, 400);
      await she.call("PUT", "/safety/contact", contact);
      assert.equal((await she.call("POST", "/safety/checkin", { minutes: 1 })).status, 400);
      await she.call("POST", "/safety/checkin", { minutes: 5, note: "Going to the clinic" });
      await api.store.update((data) => { data.checkins.find((entry) => entry.userId === she.id).dueAt = new Date(Date.now() - 1000).toISOString(); });
      const mine = async () => (await desk("GET", "/desk")).body.checkins.find((entry) => entry.username === she.username);
      assert.equal((await mine()).contact, null);
      await she.call("PUT", "/safety/contact", { ...contact, shareWithDesk: true });
      assert.equal((await mine()).contact.phone, "9123456780");
      assert.ok((await helper.call("GET", "/notifications")).body.some((entry) => entry.type === "member-checkin-missed"));
      assert.equal((await she.call("POST", "/safety/checkin/safe")).body.checkin.status, "Safe");
      assert.equal(await mine(), undefined);
    });

    /* Reporting, blocking, feedback */

    test("blocking ends contact, and that volunteer never sees her requests again", async () => {
      const { she, helper, id } = await matched();
      assert.equal((await she.call("POST", `/cases/${id}/block`)).status, 200);
      assert.equal((await helper.call("POST", `/cases/${id}/messages`, { text: "hello?" })).status, 403);
      const listed = (await helper.call("GET", "/cases")).body;
      assert.ok(![...listed.open, ...listed.active].some((item) => item.id === id));
      assert.equal((await she.call("GET", "/me/requests")).body[0].status, "Open");
    });

    test("a block also covers the requests she makes later", async () => {
      const { she, helper, id } = await matched();
      await she.call("POST", `/cases/${id}/block`);
      const later = await she.call("POST", "/me/requests", sample);
      assert.ok(!(await helper.call("GET", "/cases")).body.open.some((item) => item.id === later.body.id));
    });

    test("a report reaches only the desk, which can suspend the account", async () => {
      const { she, helper, id } = await matched();
      await helper.call("POST", `/cases/${id}/report`, { details: "REPORT-WORDS threatened me" });
      assert.ok(!JSON.stringify([(await she.call("GET", "/me/requests")).body, (await she.call("GET", "/notifications")).body]).includes("REPORT-WORDS"));
      const report = (await desk("GET", "/desk")).body.incidents.find((entry) => entry.caseId === id);
      assert.equal(report.reported.id, she.id);
      await desk("POST", `/desk/users/${she.id}/suspend`, { suspended: true });
      assert.equal((await she.call("GET", "/me/requests")).status, 401);
      assert.equal((await she.call("POST", "/auth/login", { username: she.username, password: "a-good-password" })).status, 403);
    });

    test("feedback comes only after the request is closed, once, and is read by the desk first", async () => {
      const { she, helper, id } = await matched();
      const give = () => she.call("POST", `/me/requests/${id}/feedback`, { rating: 5, comment: "Very kind" });
      assert.equal((await give()).status, 409);
      await helper.call("POST", `/cases/${id}/resolve`);
      assert.equal((await give()).status, 200);
      assert.equal((await give()).status, 409);
      const seen = async () => (await helper.call("GET", "/cases")).body.resolved[0].feedback;
      assert.equal(await seen(), null);
      await desk("POST", `/desk/feedback/${id}`, { status: "Published" });
      assert.deepEqual(await seen(), { rating: 5, comment: "Very kind" });
    });

    test("closed requests are deleted after the retention period", async () => {
      const { she, helper, id } = await matched();
      await helper.call("POST", `/cases/${id}/resolve`);
      await api.store.update((data) => { data.cases.find((item) => item.id === id).resolvedAt = "2020-01-01T00:00:00.000Z"; });
      await she.call("GET", "/notifications");
      assert.deepEqual((await she.call("GET", "/me/requests")).body, []);
    });

    test("invalid input is refused", async () => {
      const she = await member();
      for (const bad of [{ description: "" }, { category: "x" }, { description: { a: 1 } }, { contactWays: ["pigeon"] }, { contactWays: "chat" }]) assert.equal((await she.call("POST", "/me/requests", { ...sample, ...bad })).status, 400);
      for (const bad of [{ phone: "123" }, { consent: false }, { categories: [] }, { role: "Astronaut" }]) assert.equal((await api.browser()("POST", "/volunteers", { ...application, username: `bad${(count += 1)}`, ...bad })).status, 400);
    });

    test("20 requests at once are all saved with different numbers", async () => {
      const she = await member();
      const created = await Promise.all(Array.from({ length: 20 }, () => she.call("POST", "/me/requests", sample)));
      assert.equal(new Set(created.map((entry) => entry.body.id)).size, 20);
      assert.equal((await she.call("GET", "/me/requests")).body.length, 20);
    });
  });
}

test("guessing passwords, codes or the desk key is blocked", async () => {
  const api = await start({ limits: { submit: 99, message: 99, guess: 3 } });
  try {
    const call = api.browser();
    await call("POST", "/auth/register", { username: "target", password: "a-good-password", displayName: "Target" });
    for (let i = 0; i < 3; i += 1) assert.equal((await call("POST", "/auth/login", { username: "target", password: "wrong" })).status, 401);
    assert.equal((await call("POST", "/auth/login", { username: "target", password: "a-good-password" })).status, 429);
  } finally { await api.stop(); }
});

test("there is exactly one demo member and one demo volunteer, kept apart from real requests", async () => {
  const api = await start({ demoPassword: "demo-password-1" });
  try {
    const [real, demoMember, demoVolunteer] = [api.browser(), api.browser(), api.browser()];
    await real("GET", "/stats");
    assert.deepEqual((await api.store.read((data) => data.users.filter((user) => user.demo).map((user) => user.role))).sort(), ["member", "volunteer"]);
    await demoMember("POST", "/auth/login", { username: "demo-member", password: "demo-password-1" });
    await demoVolunteer("POST", "/auth/login", { username: "demo-volunteer", password: "demo-password-1" });
    await real("POST", "/requests", { ...sample, description: "REAL-REQUEST here" });
    await demoMember("POST", "/me/requests", { ...sample, description: "DEMO-REQUEST here" });
    const seen = JSON.stringify((await demoVolunteer("GET", "/cases")).body);
    assert.ok(seen.includes("DEMO-REQUEST") && !seen.includes("REAL-REQUEST"));
    assert.equal((await demoMember("POST", "/auth/delete", { password: "demo-password-1" })).status, 403);
  } finally { await api.stop(); }
});

test("one tap opens each demo account, only when demos are switched on, and nothing personal is kept in it", async () => {
  const off = await start();
  try { assert.equal((await off.browser()("POST", "/auth/demo", { role: "member" })).status, 404); } finally { await off.stop(); }
  const api = await start({ demoPassword: "demo-password-1" });
  try {
    const [member, volunteer] = [api.browser(), api.browser()];
    for (const [call, role] of [[member, "member"], [volunteer, "volunteer"]]) {
      const opened = await call("POST", "/auth/demo", { role });
      assert.equal(opened.status, 200);
      assert.equal(opened.body.user.role, role);
      assert.ok(!JSON.stringify(opened.body).match(/password|hash/i));
      assert.equal((await call("GET", "/auth/me")).body.user.role, role);
    }
    assert.equal((await member("POST", "/auth/demo", { role: "desk" })).status, 400);
    assert.equal((await member("PATCH", "/auth/me", { displayName: "Real Name" })).status, 403);
    assert.equal((await member("PATCH", "/auth/me", { language: "ta" })).status, 200);
    assert.equal((await member("PUT", "/safety/contact", { name: "Sister", phone: "9123456780", contactAgreed: true })).status, 403);
    await member("POST", "/me/requests", { ...sample, description: "Yesterday's demo" });
    await api.store.update((data) => { data.cases.find((item) => item.demo).createdAt = new Date(Date.now() - 25 * 3600e3).toISOString(); });
    await volunteer("GET", "/notifications");
    assert.equal((await member("GET", "/me/requests")).body.length, 0);
  } finally { await api.stop(); }
});
