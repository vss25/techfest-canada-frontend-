import test from "node:test";
import assert from "node:assert/strict";
import { textsOf } from "./fr-missing.mjs";

test("textsOf: session and event text, long text also by paragraph, empty Studio events skipped", () => {
  assert.deepEqual(textsOf({ _type: "session", title: "Break", type: "Break", description: null }), ["Break", "Break"]);
  const ev = textsOf({ _type: "event", name: "Montreal Briefing", city: "Montreal", year: 2027, description: "One.\n\nTwo  words.", invited: [{ title: "Primes", cats: [{ title: "Tier 1" }] }] });
  assert.deepEqual(ev, ["One. Two words.", "One.", "Two words.", "Primes", "Tier 1"]);
  assert.deepEqual(textsOf({ _type: "event", title: "Meeting with someone" }), []);
});

test("textsOf: a ticket's name, description and both lists", () => {
  assert.deepEqual(textsOf({ _type: "ticket", name: "Apex Pass", description: "Full access.", inclusions: ["A seat at the roundtables"], exclusions: ["Parking"] }),
    ["Apex Pass", "Full access.", "A seat at the roundtables", "Parking"]);
});
