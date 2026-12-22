import test from "node:test";
import assert from "node:assert/strict";
import { orgNames, fold, namesFor, suggest, MAX_SUGGESTIONS } from "./orgSuggest.js";

test("orgNames flattens a list, drops repeats and sorts", () => {
  const list = [{ cats: [{ orgs: [{ name: "Zeta" }, { name: "alpha" }] }, { orgs: [{ name: "ALPHA" }, { name: " " }, {}] }] }];
  assert.deepEqual(orgNames(list), ["alpha", "Zeta"]);
  assert.deepEqual(orgNames(null), []);
});

test("each event offers its own published list; no event offers every list; Calgary offers none", () => {
  assert.ok(namesFor("van").includes("BC Hydro"));
  assert.ok(!namesFor("van").includes("Bombardier"));
  assert.ok(namesFor("mtl").includes("Bombardier"));
  assert.ok(namesFor("").includes("BC Hydro") && namesFor("").includes("Bombardier"));
  assert.deepEqual(namesFor("cal"), []);
  assert.equal(new Set(namesFor("").map(fold)).size, namesFor("").length);
});

test("suggest: nothing typed gives nothing, and the list is capped", () => {
  assert.deepEqual(suggest(namesFor(""), ""), []);
  assert.deepEqual(suggest(namesFor(""), "   "), []);
  assert.ok(suggest(namesFor(""), "a").length <= MAX_SUGGESTIONS);
});

test("suggest: names that start with the text come first, then later words, then inside matches", () => {
  const names = ["Port of Vancouver", "Vancouver Airport", "Novarc", "Metro Vancouver"];
  assert.deepEqual(suggest(names, "van"), ["Vancouver Airport", "Port of Vancouver", "Metro Vancouver"]);
  assert.deepEqual(suggest(names, "ar"), ["Novarc"]);
  assert.deepEqual(suggest(names, "v", 2), ["Vancouver Airport", "Port of Vancouver"]);
});

test("suggest ignores case and accents, and stops once the name is complete", () => {
  assert.ok(suggest(namesFor("mtl"), "aeroports").includes("Aéroports de Montréal"));
  assert.deepEqual(suggest(namesFor("van"), "bc hydro"), []);
  assert.deepEqual(suggest(namesFor("van"), "zzzz"), []);
});
