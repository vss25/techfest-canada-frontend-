import test from "node:test";
import assert from "node:assert/strict";
import { textsOf } from "./fr-missing.mjs";

test("textsOf: session and event text, long text also by paragraph, empty Studio events skipped", () => {
  assert.deepEqual(textsOf({ _type: "session", title: "Break", type: "Break", description: null }), ["Break", "Break"]);
  const ev = textsOf({ _type: "event", name: "Montreal Briefing", city: "Montreal", year: 2027, description: "One.\n\nTwo  words.", invited: [{ title: "Primes", cats: [{ title: "Tier 1" }] }] });
  assert.deepEqual(ev, ["One. Two words.", "One.", "Two words.", "Primes", "Tier 1"]);
  assert.deepEqual(textsOf({ _type: "event", title: "Meeting with someone" }), []);
});
