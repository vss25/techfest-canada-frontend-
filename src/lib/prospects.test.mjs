import test from "node:test";
import assert from "node:assert/strict";
import { FITS, FUNCTIONS, WAYS, placeOf, sellingRole, prospectsFor, suppliersFor, matchScore, hasAudience, audienceNote } from "./prospects.js";
import { VANCOUVER_2027_INVITED } from "../data/invitedVancouver2027.js";
import { MONTREAL_2027_INVITED } from "../data/invitedMontreal2027.js";

test("every audience group in a brochure has a fit, and no fit names a group that is not there", () => {
  for (const [city, list] of [["van", VANCOUVER_2027_INVITED], ["mtl", MONTREAL_2027_INVITED]]) {
    const titles = list[0].cats.map((c) => c.title);
    assert.deepEqual(Object.keys(FITS[city]).sort(), [...titles].sort());
    assert.equal(Object.keys(FUNCTIONS[city]).length, 5);
  }
});

test("a company is placed as a buyer, a seller or neither", () => {
  assert.deepEqual(placeOf("bc hydro", "van"), { side: "buyer", group: "Utilities", pillar: "" });
  assert.deepEqual(placeOf("Fortinet", "van"), { side: "seller", group: "Cybersecurity", pillar: "cybersecurity" });
  assert.equal(placeOf("WSP", "van").side, "other");
  assert.equal(placeOf("Some Startup", "van"), null);
  assert.equal(placeOf("BC Hydro", "cgy"), null);
});

test("selling roles are recognised", () => {
  for (const r of ["VP Sales", "Head of Partnerships", "Account Executive", "Founder & CEO", "Business Development Manager"]) assert.ok(sellingRole(r), r);
  for (const r of ["Plant Manager", "CISO", "Director, Permitting", ""]) assert.ok(!sellingRole(r), r);
});

test("a cybersecurity seller in Vancouver is pointed at the groups that run control systems, best fit first", () => {
  const f = prospectsFor("van", ["cybersecurity"]);
  assert.equal(f.total, 9);
  assert.ok(f.groups.length >= 4 && f.groups.length < 9);
  assert.ok(["LNG, Gas & Midstream", "Public & Institutional"].includes(f.groups[0].title));
  assert.ok(f.groups.every((g) => g.fit.includes("cybersecurity") && g.orgs.length && g.share > 0 && g.share <= 1));
  assert.ok(!f.groups.some((g) => g.title === "Cement, Lime & Smelting"));
  assert.equal(f.people[0], "CISO and OT Security Lead");
});

test("no pillar chosen still shows the whole room; an event without a brochure list shows nothing", () => {
  assert.equal(prospectsFor("van", []).groups.length, 9);
  assert.deepEqual(prospectsFor("cgy", ["ai"]), { groups: [], total: 0, people: [] });
  assert.ok(hasAudience("mtl") && !hasAudience("cgy"));
  assert.match(audienceNote("van"), /do not imply confirmed attendance/);
});

test("a buyer is shown the technology companies for the pillars they care about", () => {
  const s = suppliersFor("mtl", ["robotics"]);
  assert.equal(s.length, 1);
  assert.equal(s[0].pillar, "robotics");
  assert.equal(suppliersFor("van", []).length, 5);
});

test("the match is a number from 62 to 98 that grows with fit, and the ways to take part carry no prices", () => {
  const wide = matchScore(prospectsFor("van", ["ai", "climate"])), narrow = matchScore(prospectsFor("van", ["quantum"]));
  assert.ok(wide > narrow && wide <= 98 && narrow >= 62);
  assert.equal(matchScore(prospectsFor("cgy", ["ai"])), 0);
  assert.deepEqual(WAYS.map((w) => w.id), ["seat", "pillar", "reception", "host"]);
  assert.ok(!/[$\d]/.test(JSON.stringify(WAYS)));
});

test("potential meetings come from the groups that fit, spread across them", async () => {
  const { meetingProspects, prospectsFor } = await import("./prospects.js");
  const six = meetingProspects("van", ["cybersecurity"], 6);
  assert.equal(six.length, 6);
  const groups = prospectsFor("van", ["cybersecurity"]).groups.map((g) => g.title);
  assert.equal(six[0].group, groups[0]);
  assert.ok(new Set(six.map((x) => x.group)).size > 1);
  assert.equal(new Set(six.map((x) => x.name)).size, 6);
  assert.equal(meetingProspects("van", [], 3).length, 3);
  assert.deepEqual(meetingProspects("cgy", ["ai"], 6), []);
  assert.deepEqual(meetingProspects("tor", ["ai"], 6), []);
});
