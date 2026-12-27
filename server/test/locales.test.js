import assert from "node:assert/strict";
import test from "node:test";
import en from "../../src/locales/en.js";
import ta from "../../src/locales/ta.js";
import te from "../../src/locales/te.js";
import { CATEGORIES as formCategories } from "../../src/lib/categories.js";
import { findSignal } from "../../src/lib/signals.js";
import { CATEGORIES } from "../catalog.js";

test("Tamil and Telugu cover every English text and every category", () => {
  for (const [name, locale] of [["ta", ta], ["te", te]]) {
    assert.deepEqual([...Object.keys(en), ...CATEGORIES].filter((key) => !locale[key]), [], `missing in ${name}`);
  }
});

test("the form and the server offer the same categories", () => assert.deepEqual(formCategories, CATEGORIES));

test("danger words are noticed in all three languages, and crisis comes first", () => {
  for (const text of ["He beats me", "கணவர் அடிக்கிறார்", "భర్త కొడుతున్నాడు"]) assert.equal(findSignal(text), "danger", text);
  assert.equal(findSignal("He hits me and I want to die"), "crisis");
  assert.equal(findSignal("My period cramps are bad"), "period");
  assert.equal(findSignal("Hello"), "none");
});
