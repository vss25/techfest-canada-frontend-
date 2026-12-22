/* node --test src/lib/itinerary.test.mjs: the rules-based "plan my day" matcher (no AI, nothing leaves the page).
   The agenda below is Vancouver 2027's as published on Dec 22 2026 (titles, times, formats and pillars only). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { COMPANY_HINTS, ITINERARY_KEY, MAX_PICKS, PILLARS, PILLAR_LABEL, REASON, ROLE_FAMILIES, buildItinerary, loadAsk, profileOf, saveAsk, scoreSession } from "./itinerary.js";

const S = (time, title, format, pillar = null, isBreak = false) => ({ _id: `s-${time}-${title.slice(0, 6)}`, day: 1, time, title, format, pillar, isBreak });
const VANCOUVER = [
  S("08:30", "Registration, Networking, & Exhibition Opens", "networking"),
  S("09:15", "Opening Remarks", "opening"),
  S("09:25", "The Corridor - The Alberta Molecules & The BC Tidewater", "panel", "climate"),
  S("10:25", "Networking Break", "networking", null, true),
  S("11:00", "400 Megawatts: Who Gets Power in BC for the Data Center?", "panel", "ai"),
  S("11:50", "What Is Actually Running: What Broke, What It Cost, What Works?", "keynote"),
  S("12:30", "Networking Lunch", "networking", null, true),
  S("13:35", "The Money: Life After Subsidies", "panel", "climate"),
  S("14:20", "Structuring the Deal", "dialogue", "robotics"),
  S("14:20", "The Surface We Keep Adding", "dialogue", "cybersecurity"),
  S("14:20", "Buying for Labour, Not for Cost", "dialogue", "robotics"),
  S("14:20", "Why Projects Actually Die", "dialogue", "robotics"),
  S("14:20", "What Would Have to Be True", "dialogue", "quantum"),
  S("15:15", "Roundtable Report Back", "networking"),
  S("15:30", "Networking Break", "networking", null, true),
  S("16:05", "How is BC Going to Build this Decade?", "closing", "climate"),
  S("16:40", "Closing Remarks", "closing"),
  S("16:50", "Evening Reception", "networking", null, true),
];
const at = (plan, time) => plan.sessions.filter((s) => s.time === time);

test("the mapping only names the site's five pillars, and every reason is a fixed sentence", () => {
  assert.deepEqual([...PILLARS].sort(), Object.keys(PILLAR_LABEL).sort());
  ROLE_FAMILIES.forEach((f) => Object.keys(f.pillars || {}).forEach((k) => assert.ok(PILLARS.includes(k), `${f.key}: ${k}`)));
  COMPANY_HINTS.forEach((h) => assert.ok(ROLE_FAMILIES.some((f) => f.key === h.key), h.key));
  PILLARS.forEach((k) => assert.equal(typeof REASON[k], "string"));
  Object.values(REASON).forEach((r) => assert.doesNotMatch(r, /\d|\$\{/));
});

test("a job title is read for plain words; a company name counts for half", () => {
  const ciso = profileOf("Summit Horizon Bank", "Chief Information Security Officer");
  assert.ok(ciso.families.includes("security") && ciso.families.includes("leadership") && ciso.families.includes("finance"));
  assert.ok(ciso.pillars.cybersecurity > ciso.pillars.climate);
  assert.equal(profileOf("", "VP Operations").families[0], "operations");
  assert.equal(profileOf("BC Hydro", "Manager").pillars.climate, 1.5);
  assert.equal(profileOf("", "IT Director").families[0], "technology");
  // "it" inside another word is not IT.
  assert.deepEqual(profileOf("", "Visitor").families, []);
});

test("a role nobody mapped is not matched, and nothing is invented for it", () => {
  const p = profileOf("Acme", "Florist");
  assert.equal(p.matched, false);
  const plan = buildItinerary(VANCOUVER, p);
  assert.equal(plan.picks, 0);
  assert.equal(plan.matched, false);
  assert.equal(plan.dropped, 0);
  assert.equal(plan.sessions.length, VANCOUVER.length); // the whole day, every roundtable still there
  assert.ok(plan.sessions.every((s) => !s.pick && !s.reason));
});

test("a security lead gets the cybersecurity roundtable out of the five at 2:20, and the rest of the day whole", () => {
  const plan = buildItinerary(VANCOUVER, profileOf("", "CISO"));
  const tables = at(plan, "14:20");
  assert.equal(tables.length, 1);
  assert.equal(tables[0].title, "The Surface We Keep Adding");
  assert.equal(tables[0].pick, true);
  assert.equal(tables[0].reason, REASON.cybersecurity);
  assert.equal(plan.dropped, 4);
  assert.equal(plan.sessions.length, VANCOUVER.length - 4);
  // Breaks, lunch and the reception stay, and are never "picked".
  assert.equal(plan.sessions.filter((s) => s.isBreak).length, 4);
  assert.ok(plan.sessions.filter((s) => s.isBreak).every((s) => !s.pick));
  assert.equal(plan.matched, true);
});

test("a weak hint from the company name does not flood the day with picks", () => {
  const picks = buildItinerary(VANCOUVER, profileOf("Summit Horizon Bank", "Chief Information Security Officer")).sessions.filter((s) => s.pick).map((s) => s.title);
  assert.deepEqual(picks, ["400 Megawatts: Who Gets Power in BC for the Data Center?", "The Surface We Keep Adding", "How is BC Going to Build this Decade?"]);
  // The session kept out of several at the same time is always marked: we chose it for them.
  const cto = buildItinerary(VANCOUVER, profileOf("", "Chief Technology Officer"));
  assert.equal(cto.sessions.filter((s) => s.time === "14:20").length, 1);
  assert.equal(cto.sessions.find((s) => s.time === "14:20").pick, true);
});

test("different roles get different days", () => {
  const pickTitles = (role, company = "") => buildItinerary(VANCOUVER, profileOf(company, role)).sessions.filter((s) => s.pick).map((s) => s.title);
  assert.ok(pickTitles("Chief Technology Officer").includes("400 Megawatts: Who Gets Power in BC for the Data Center?"));
  assert.ok(pickTitles("Director, Sustainability").includes("The Money: Life After Subsidies"));
  assert.equal(at(buildItinerary(VANCOUVER, profileOf("", "Quantum Research Scientist")), "14:20")[0].title, "What Would Have to Be True");
  assert.equal(at(buildItinerary(VANCOUVER, profileOf("", "Chief Financial Officer")), "14:20")[0].title, "Structuring the Deal");
  assert.notDeepEqual(pickTitles("CISO"), pickTitles("VP Operations"));
});

test("never more than five picks, in the day's order, and a topic the visitor ticks wins", () => {
  const all = buildItinerary(VANCOUVER, profileOf("BC Hydro Energy Bank", "CEO and Chief Technology Officer", PILLARS));
  assert.ok(all.picks <= MAX_PICKS);
  const times = all.sessions.map((s) => s.time);
  assert.deepEqual(times, [...times].sort());
  const plan = buildItinerary(VANCOUVER, profileOf("", "CISO", ["quantum"]));
  const table = at(plan, "14:20")[0];
  assert.equal(table.title, "What Would Have to Be True");
  assert.equal(table.reason, REASON.focus);
  // A ticked topic alone is enough to build a day.
  assert.equal(buildItinerary(VANCOUVER, profileOf("", "", ["climate"])).matched, true);
  // A pillar that is not one of the five is ignored.
  assert.equal(profileOf("", "", ["nonsense"]).matched, false);
});

test("a session on its own is scored the same way; breaks score nothing", () => {
  const p = profileOf("", "CISO");
  assert.ok(scoreSession(VANCOUVER[9], p).score > scoreSession(VANCOUVER[8], p).score);
  assert.deepEqual(scoreSession(VANCOUVER[3], p), { score: 0, reason: "" });
  assert.deepEqual(scoreSession(null, p), { score: 0, reason: "" });
  assert.deepEqual(buildItinerary(null, p), { sessions: [], picks: 0, dropped: 0, matched: false });
});

test("what was typed stays in this tab's storage, trimmed, and never throws", () => {
  const data = {};
  const store = { setItem: (k, v) => { data[k] = v; }, getItem: (k) => data[k] ?? null };
  saveAsk(store, { company: "  Summit   Horizon ", role: "CIO", city: "van" });
  assert.deepEqual(JSON.parse(data[ITINERARY_KEY]), { company: "Summit Horizon", role: "CIO", city: "van" });
  assert.deepEqual(loadAsk(store), { company: "Summit Horizon", role: "CIO", city: "van" });
  assert.equal(loadAsk({ getItem: () => "{broken" }), null);
  assert.equal(loadAsk({ getItem: () => { throw new Error("off"); } }), null);
  assert.doesNotThrow(() => saveAsk({ setItem: () => { throw new Error("full"); } }, {}));
  assert.equal(profileOf("x".repeat(500), "y".repeat(500)).role.length, 120);
});
