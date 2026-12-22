// The season timeline under each hero. Run: node --test src/lib/seasonRail.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { seasonStops } from "./seasonRail.js";

const byCity = {
  van: { startDate: "2027-02-03" },
  mtl: { startDate: "2027-04-14" },
  tor: { startDate: "2027-10-26", endDate: "2027-10-27" },
};

test("Toronto 2026 is done, the first event that hasn't ended is next", () => {
  const s = seasonStops(byCity, "2026-11-25");
  assert.equal(s.length, 7);
  assert.deepEqual(s[0], { id: "past", name: "Toronto 2026", when: "Recap", state: "done" });
  assert.deepEqual(s[1], { id: "van", name: "Vancouver", when: "Feb 3 · Next", state: "next" });
  assert.deepEqual(s[2], { id: "mtl", name: "Montreal", when: "Apr 14", state: "" });
  assert.equal(s[6].when, "Toronto · Oct 26–27");
  assert.deepEqual([s[4].name, s[6].name], ["Toronto Briefing", "Flagship"]);
  assert.equal(s.filter((x) => x.state === "next").length, 1);
});

test("an event that has ended is done and the next one moves on", () => {
  const s = seasonStops(byCity, "2027-02-04");
  assert.equal(s[1].state, "done");
  assert.equal(s[1].when, "Feb 3");
  assert.deepEqual(s[2], { id: "mtl", name: "Montreal", when: "Apr 14 · Next", state: "next" });
});

test("no records: the design's months, Vancouver next", () => {
  const s = seasonStops({}, "2026-11-25");
  assert.equal(s[1].when, "Mar 2027 · Next");
  assert.equal(s[3].when, "Jun 2027");
});

test("an undated event's month comes from its status note (Dec 1 2026)", async () => {
  const { noteMonth, seasonStops } = await import("./seasonRail.js");
  assert.equal(noteMonth("April 2027 · One day"), "2027-04");
  assert.equal(noteMonth("Spring 2027"), "");
  const stops = seasonStops({ mtl: { statusNote: "May 2027 · One day" } }, "2026-12-01");
  assert.equal(stops.find((x) => x.id === "mtl").when, "May 2027");
});

test("a fixed date shows in full on every stop; an undated one keeps its month (Dec 22 2026)", () => {
  const s = seasonStops({
    van: { startDate: "2027-03-30", endDate: "2027-03-30" },
    mtl: { startDate: "2027-04-14", endDate: "2027-04-14" },
    cgy: { startDate: "2027-06-07" },
    tob: { statusNote: "June 2027 · One day" },
    tor: { startDate: "2027-10-21", endDate: "2027-10-22" },
  }, "2026-12-22");
  assert.deepEqual(s.map((x) => x.when), ["Recap", "Mar 30 · Next", "Apr 14", "Jun 7", "Jun 2027", "Sep 2027", "Toronto · Oct 21–22"]);
  const across = seasonStops({ tor: { startDate: "2027-06-30", endDate: "2027-07-01" } }, "2026-12-22");
  assert.equal(across[6].when, "Toronto · Jun 30 – Jul 1");
});
