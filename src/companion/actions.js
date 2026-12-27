import { api } from "../lib/api";
import { readPage } from "../lib/pageReader";
import { check, describe, findForm, pointTo } from "./forms";

const OPEN_TO_ALL = {
  home: "/", get_help: "/get-help", volunteer_registration: "/volunteer", health: "/health", health_periods: "/health#period", health_pregnancy: "/health#pregnancy", health_feelings: "/health#mind",
  rights: "/rights", schemes: "/resources", safety: "/safety", sign_in: "/account", make_account: "/account?mode=register"
};
const TABS = { member: { my_requests: "requests", appointments: "times", updates: "updates", profile: "profile" }, volunteer: { updates: "updates", profile: "profile", my_requests: "mine", appointments: "mine", messages: "mine", volunteer_dashboard: "requests" } };
const PRIVATE_PAGES = /^\/(dashboard|volunteer-dashboard|desk|my-request|account)/;
const later = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Carries out what Asha asks for, and nothing outside this list. Each page still
 * checks permission on the server; this only decides what to open.
 * Asha is told what happened, never what private pages or messages say.
 */
export function createActions({ go, getUser, onEmergency, onMood }) {
  const openPage = async (page) => {
    const user = getUser();
    if (OPEN_TO_ALL[page]) {
      if (user && ["sign_in", "make_account"].includes(page)) return { ok: false, reason: "She is already signed in." };
      go(OPEN_TO_ALL[page]);
      return { ok: true, opened: page };
    }
    if (!user) {
      if (["my_requests", "messages"].includes(page)) { go("/my-request"); return { ok: true, opened: "the page where she types her private code", note: "She is not signed in. She must type the code herself; do not ask for it. If she has an account she can sign in instead." }; }
      go("/account");
      return { ok: false, opened: "sign in", reason: "This needs her to sign in first. She must type her username and password herself." };
    }
    if (user.role === "volunteer") {
      if (!TABS.volunteer[page]) return { ok: false, reason: "That page is not for volunteers." };
      go(`/volunteer-dashboard?tab=${TABS.volunteer[page]}`);
      return user.volunteer.status === "Approved" ? { ok: true, opened: page } : { ok: false, opened: "her application", reason: `Her application is ${user.volunteer.status}. Requests and messages open only after the support desk approves her.` };
    }
    if (page === "volunteer_dashboard") return { ok: false, reason: "Only approved volunteers can open that. She is signed in as a Member." };
    if (page === "messages") {
      let requests;
      try { requests = await api.myRequests(); } catch { return { ok: false, reason: "Her messages could not be opened just now." }; }
      const talking = requests.filter((item) => item.volunteer && item.status !== "Resolved");
      if (!talking.length) { go("/dashboard?tab=requests"); return { ok: false, opened: "her requests", reason: requests.length ? "No volunteer has accepted yet, so there is no conversation yet." : "She has not asked for help yet." }; }
      go(`/dashboard?tab=requests&open=${talking[0].id}`);
      return { ok: true, opened: "her conversation with her volunteer", note: talking.length > 1 ? `She has ${talking.length} conversations; the newest is open.` : "You can write a draft for her with fill_form message. She presses send." };
    }
    go(`/dashboard?tab=${TABS.member[page]}`);
    return { ok: true, opened: page };
  };

  const run = {
    open_page: ({ page }) => openPage(page),
    show_emergency: ({ kind }) => { onEmergency(kind === "crisis" ? "crisis" : "danger"); return { ok: true, shown: "112, 181 and 14416 as large call buttons. She must press one herself; you cannot call." }; },
    set_expression: ({ mood }) => { onMood({ warm: "glad", caring: "comfort", calm: "attend", unsure: "unsure" }[mood] ?? ""); return { ok: true }; },
    read_form: async () => { const form = await findForm(); return form ? { ok: true, ...describe(form) } : { ok: false, reason: "No form is open. Open get_help or volunteer_registration first." }; },
    fill_form: async (given) => {
      const form = await findForm();
      if (!form) return { ok: false, reason: "No form is open. Open the page with the form first." };
      const { accepted, refused } = check(form.fields, given);
      if (Object.keys(accepted).length) {
        form.set(accepted);
        await later(150);
        const last = Object.keys(accepted).at(-1);
        pointTo(`[data-field="${last}"], [name="${last}"]`);
      }
      const now = await findForm();
      return { ok: Object.keys(accepted).length > 0, written: Object.keys(accepted), ...(Object.keys(refused).length ? { refused } : {}), ...(now ? describe(now) : {}), sent: false };
    },
    review_form: async () => {
      const form = await findForm();
      if (!form) return { ok: false, reason: "No form is open." };
      const state = describe(form);
      if (state.still_needed.length) return { ok: false, reason: "Not complete yet.", ...state };
      form.show?.();
      await later(200);
      pointTo("[data-companion-send]");
      return { ok: true, ...state, sent: false, note: "Read the important parts back to her. Tell her to press the marked button herself if it is right." };
    },
    read_page: async () => {
      await later(500);
      if (PRIVATE_PAGES.test(window.location.pathname)) return { ok: false, reason: "This page is private to her, so you cannot see it." };
      const text = readPage(document.getElementById("content"), "en").map((part) => part.text).join("\n").slice(0, 5000);
      return { ok: true, page: window.location.pathname, text };
    }
  };
  return async (name, input) => {
    if (!Object.hasOwn(run, name)) return { ok: false, reason: "You cannot do that." };
    try { return await run[name](input && typeof input === "object" ? input : {}); } catch { return { ok: false, reason: "That did not work." }; }
  };
}
