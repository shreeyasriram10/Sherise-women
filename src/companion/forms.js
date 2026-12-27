import { useEffect, useRef } from "react";

// The form now on screen, if it lets Asha help. She can write a draft into it, and nothing else.
let open = null;
const settle = () => new Promise((resolve) => setTimeout(resolve, 120));

/**
 * `fields` describes what Asha may fill: { name: { kind: "choice" | "many" | "text" | "yesno", options, max, min, required } }.
 * `byHand` names what only she may fill. There is no way to submit from here.
 */
export function useCompanionForm(id, { fields, values, set, byHand = [], show, enabled = true }) {
  const latest = useRef(null);
  latest.current = enabled ? { id, fields, values, set, byHand, show } : null;
  useEffect(() => { open = latest; return () => { if (open === latest) open = null; }; }, []);
}
export async function findForm(wait = 2500) {
  for (const started = Date.now(); !open?.current && Date.now() - started < wait;) await settle();
  return open?.current ?? null;
}
const empty = (value) => value === undefined || value === "" || (Array.isArray(value) && !value.length);

export function describe({ id, fields, values, byHand }) {
  const missing = Object.keys(fields).filter((name) => (fields[name].required && empty(values[name])) || (fields[name].min && !empty(values[name]) && values[name].trim().length < fields[name].min));
  return { form: id, filled: Object.fromEntries(Object.keys(fields).filter((name) => !empty(values[name])).map((name) => [name, values[name]])), still_needed: missing, optional: Object.keys(fields).filter((name) => !fields[name].required && empty(values[name])), she_must_do_by_hand: byHand };
}

/** Keeps only answers this form accepts, and says plainly what it refused. */
export function check(fields, given) {
  const accepted = {}, refused = {};
  for (const [name, value] of Object.entries(given ?? {})) {
    const field = fields[name];
    if (!field) { refused[name] = "not a field you can fill in this form"; continue; }
    if (field.kind === "yesno") { if (typeof value === "boolean") accepted[name] = value; else refused[name] = "answer yes or no"; continue; }
    if (field.kind === "choice") { if (field.options.includes(value)) accepted[name] = value; else refused[name] = `choose one of: ${field.options.join(", ")}`; continue; }
    if (field.kind === "many") { const list = (Array.isArray(value) ? value : [value]).filter((item) => field.options.includes(item)); if (list.length) accepted[name] = [...new Set([...(field.always ?? []), ...list])]; else refused[name] = `choose from: ${field.options.join(", ")}`; continue; }
    if (typeof value === "string") accepted[name] = value.trim().slice(0, field.max); else refused[name] = "must be text";
  }
  return { accepted, refused };
}

export function pointTo(selector) {
  const element = document.querySelector(selector);
  if (!element) return;
  element.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  element.classList.add("pointed");
  setTimeout(() => element.classList.remove("pointed"), 3500);
}
