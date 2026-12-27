import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { createApp } from "../app.js";
import { createStore } from "../store.js";

const DESK_KEY = "test-desk-key-123";
const deskHeaders = { "x-desk-key": DESK_KEY };
const sample = { category: "Dowry pressure", description: "They keep asking my family for money.", location: "Cuddalore" };
const person = {
  fullName: "Asha Kumar", email: "asha@example.com", phone: "98765 43210", role: "Lawyer",
  experience: "Five years of legal aid work with women.", location: "Chennai", languages: "Tamil, English", consent: true
};

async function start(limits = { submit: 1000, message: 1000, guess: 1000 }) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "sherise-"));
  const file = path.join(directory, "store.json");
  const server = createApp({ store: createStore(file), deskKey: DESK_KEY, limits }).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, url, body, headers = {}) => {
    const response = await fetch(base + url, {
      method, headers: { "content-type": "application/json", ...headers }, body: body && JSON.stringify(body)
    });
    return { status: response.status, body: await response.json() };
  };
  return { call, file, stop: async () => { server.close(); server.closeAllConnections(); await fs.rm(directory, { recursive: true }); } };
}

describe("SheRise API", () => {
  let api;
  before(async () => { api = await start(); });
  after(() => api.stop());

  const ask = async (extra) => (await api.call("POST", "/requests", { ...sample, ...extra })).body;
  const auth = (token) => ({ authorization: `Bearer ${token}` });
  async function volunteer({ approve = true } = {}) {
    const { body } = await api.call("POST", "/volunteers", person);
    if (approve) await api.call("POST", `/desk/volunteers/${body.volunteer.id}/review`, { status: "Approved" }, deskHeaders);
    return { id: body.volunteer.id, headers: auth(body.token) };
  }

  test("a request returns a private code that opens it, in any spacing or case", async () => {
    const { code, request } = await ask();
    assert.match(code, /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    const found = await api.call("POST", "/requests/track", { code: code.toLowerCase().replaceAll("-", " ") });
    assert.equal(found.body.id, request.id);
    assert.equal((await api.call("POST", "/requests/track", { code: "AAAA-AAAA-AAAA" })).status, 404);
    assert.equal((await api.call("POST", "/requests/track", {})).status, 404);
  });

  test("codes and tokens are never written to disk", async () => {
    const { code } = await ask();
    const { body } = await api.call("POST", "/volunteers", person);
    const saved = await fs.readFile(api.file, "utf-8");
    assert.ok(!saved.includes(code) && !saved.includes(code.replaceAll("-", "")) && !saved.includes(body.token));
  });

  test("invalid input is refused", async () => {
    assert.equal((await api.call("POST", "/requests", { ...sample, description: "" })).status, 400);
    assert.equal((await api.call("POST", "/requests", { ...sample, category: "x" })).status, 400);
    assert.equal((await api.call("POST", "/requests", { ...sample, description: { a: 1 } })).status, 400);
    assert.equal((await api.call("POST", "/volunteers", { ...person, phone: "123" })).status, 400);
    assert.equal((await api.call("POST", "/volunteers", { ...person, consent: false })).status, 400);
  });

  test("nobody can list volunteers, cases or the desk without permission", async () => {
    assert.equal((await api.call("GET", "/volunteers")).status, 404);
    assert.equal((await api.call("GET", "/cases")).status, 401);
    for (const url of ["/desk/volunteers", "/desk/cases"]) {
      assert.equal((await api.call("GET", url)).status, 401);
      assert.equal((await api.call("GET", url, undefined, { "x-desk-key": "wrong" })).status, 401);
    }
  });

  test("a volunteer cannot approve herself or see requests while pending", async () => {
    const pending = await volunteer({ approve: false });
    assert.equal((await api.call("GET", "/cases", undefined, pending.headers)).status, 403);
    assert.equal((await api.call("POST", `/desk/volunteers/${pending.id}/review`, { status: "Approved" }, pending.headers)).status, 401);
  });

  test("an approved volunteer can accept a request (regression: used to return 403)", async () => {
    const helper = await volunteer();
    const { request } = await ask();
    const accepted = await api.call("POST", `/cases/${request.id}/accept`, {}, helper.headers);
    assert.equal(accepted.status, 200);
    assert.equal(accepted.body.status, "Assigned");
  });

  test("two volunteers cannot take the same request", async () => {
    const [one, two] = [await volunteer(), await volunteer()];
    const { request } = await ask();
    const results = await Promise.all([one, two].map((v) => api.call("POST", `/cases/${request.id}/accept`, {}, v.headers)));
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  });

  test("messages go both ways, and only the assigned volunteer can read them", async () => {
    const [helper, other] = [await volunteer(), await volunteer()];
    const { code, request } = await ask();
    await api.call("POST", `/cases/${request.id}/accept`, {}, helper.headers);
    await api.call("POST", `/cases/${request.id}/messages`, { text: "Are you safe right now?" }, helper.headers);
    const reply = await api.call("POST", "/requests/messages", { code, text: "Yes, for now." });
    assert.deepEqual(reply.body.messages.map((m) => m.from), ["volunteer", "requester"]);
    assert.equal((await api.call("POST", `/cases/${request.id}/messages`, { text: "Hi" }, other.headers)).status, 403);
    const seen = JSON.stringify((await api.call("GET", "/cases", undefined, other.headers)).body);
    assert.ok(!seen.includes("Yes, for now."));
  });

  test("internal notes and volunteer contact details never reach the requester", async () => {
    const helper = await volunteer();
    const { code, request } = await ask();
    await api.call("POST", `/cases/${request.id}/accept`, {}, helper.headers);
    await api.call("PUT", `/cases/${request.id}/notes`, { notes: "PRIVATE-NOTE" }, helper.headers);
    const view = JSON.stringify((await api.call("POST", "/requests/track", { code })).body);
    for (const hidden of ["PRIVATE-NOTE", person.email, "Asha", helper.id, "codeHash"]) assert.ok(!view.includes(hidden));
  });

  test("nothing is escalated without consent; the desk then works in order", async () => {
    const helper = await volunteer();
    const { code, request } = await ask({ urgent: true });
    await api.call("POST", `/cases/${request.id}/accept`, {}, helper.headers);
    const escalate = () => api.call("POST", `/cases/${request.id}/escalate`, { reason: "Needs legal protection" }, helper.headers);
    assert.equal((await escalate()).status, 403);
    await api.call("POST", "/requests/consent", { code, escalationConsent: true });
    const escalated = await escalate();
    assert.equal(escalated.status, 200);

    const act = (body) => api.call("POST", `/desk/cases/${escalated.body.escalation.id}/action`, body, deskHeaders);
    assert.equal((await act({ action: "close" })).status, 409);
    assert.equal((await act({ action: "assign", authority: "Nobody" })).status, 400);
    assert.equal((await act({ action: "assign", authority: "Legal Aid" })).body.authority, "Legal Aid");
    assert.equal((await act({ action: "investigate" })).status, 200);
    assert.equal((await act({ action: "resolve" })).status, 400);
    assert.equal((await act({ action: "resolve", resolutionNotes: "Protection order filed" })).status, 200);
    assert.equal((await act({ action: "close" })).body.status, "Closed");
    assert.equal((await api.call("POST", "/requests/delete", { code })).status, 409);
  });

  test("she can delete her request completely", async () => {
    const { code } = await ask({ description: "DELETE-ME please remove" });
    assert.equal((await api.call("POST", "/requests/delete", { code })).status, 200);
    assert.equal((await api.call("POST", "/requests/track", { code })).status, 404);
    assert.ok(!(await fs.readFile(api.file, "utf-8")).includes("DELETE-ME"));
  });

  test("removing a volunteer's approval returns her open requests to the queue", async () => {
    const helper = await volunteer();
    const { code, request } = await ask();
    await api.call("POST", `/cases/${request.id}/accept`, {}, helper.headers);
    await api.call("POST", `/desk/volunteers/${helper.id}/review`, { status: "Rejected" }, deskHeaders);
    assert.equal((await api.call("GET", "/cases", undefined, helper.headers)).status, 403);
    assert.equal((await api.call("POST", "/requests/track", { code })).body.status, "Open");
  });

  test("30 requests at once are all saved with different numbers", async () => {
    const created = await Promise.all(Array.from({ length: 30 }, () => ask()));
    assert.equal(new Set(created.map((entry) => entry.request.id)).size, 30);
    const saved = JSON.parse(await fs.readFile(api.file, "utf-8"));
    for (const { request } of created) assert.ok(saved.cases.some((item) => item.id === request.id));
  });
});

test("guessing codes or the desk key is blocked, correct use is not", async () => {
  const api = await start({ submit: 1000, message: 1000, guess: 3 });
  try {
    const { code } = (await api.call("POST", "/requests", sample)).body;
    for (let i = 0; i < 5; i += 1) assert.equal((await api.call("POST", "/requests/track", { code })).status, 200);
    for (let i = 0; i < 3; i += 1) assert.equal((await api.call("GET", "/desk/cases")).status, 401);
    assert.equal((await api.call("GET", "/desk/cases", undefined, deskHeaders)).status, 429);
  } finally {
    await api.stop();
  }
});
