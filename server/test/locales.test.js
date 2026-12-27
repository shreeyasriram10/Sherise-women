import assert from "node:assert/strict";
import test from "node:test";
import en from "../../src/locales/en.js";
import ta from "../../src/locales/ta.js";
import te from "../../src/locales/te.js";
import { CATEGORIES as formCategories } from "../../src/lib/categories.js";
import { findSignal } from "../../src/lib/signals.js";
import { understand } from "../../src/lib/commands.js";
import { GUIDE_NOTE, GUIDES } from "../../src/lib/guides.js";
import { RIGHTS, RIGHTS_NOTE } from "../../src/lib/rights.js";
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

test("health and rights pages are complete in all three languages", () => {
  const texts = [GUIDE_NOTE, RIGHTS_NOTE, ...RIGHTS.flatMap((item) => [item.title, item.text]), ...GUIDES.flatMap((guide) => [guide.title, guide.alertTitle, ...guide.alert, ...guide.sections.flatMap(([heading, items]) => [heading, ...items])])];
  for (const [english, tamil, telugu] of texts) {
    assert.match(tamil ?? "", /[\u0B80-\u0BFF]/, english);
    assert.match(telugu ?? "", /[\u0C00-\u0C7F]/, english);
  }
});

test("spoken words open the right page, and danger is never treated as a page name", () => {
  for (const [said, place] of [["show me my request", "/my-request"], ["I need a loan", "/resources"], ["உதவித்தொகை", "/resources"], ["உடல்நலம்", "/health"], ["ఆరోగ్యం", "/health"], ["నా హక్కులు", "/rights"], ["உதவி", "/get-help"], ["తన్నే", ""]]) assert.equal(understand(said).place, place, said);
  assert.equal(understand("my husband beats me").urgent, "danger");
  assert.equal(understand("கணவர் அடிக்கிறார்").urgent, "danger");
  assert.equal(understand("I want to die").urgent, "crisis");
  assert.equal(understand("my neighbour took our ration card and will not give it back to help").place, "");
});
