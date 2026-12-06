import test from "node:test";
import assert from "node:assert/strict";
import { frRules } from "./lang.js";

test("agenda times read the Quebec way", () => {
  const cases = {
    "8:30 – 9:00 AM": "8 h 30 – 9 h",
    "11:50 AM – 12:30 PM": "11 h 50 – 12 h 30",
    "11:30 – 12:30 PM": "11 h 30 – 12 h 30",
    "2:20 – 3:15 PM": "14 h 20 – 15 h 15",
    "12:30 – 1:30 PM": "12 h 30 – 13 h 30",
    "9:15 AM": "9 h 15",
    "6:00 PM": "18 h",
    "Day 1 · 10:00": "Jour 1 · 10:00",
  };
  for (const [en, fr] of Object.entries(cases)) assert.equal(frRules(en), fr, en);
});

test("gallery lines", () => {
  assert.equal(frRules("14 photos from the day. Photos by Jane Doe."), "14 photos de la journée. Photos : Jane Doe.");
  assert.equal(frRules("1 photo and the highlights video from the day."), "1 photo et la vidéo des faits saillants de la journée.");
});

test("the early-bird line under a ticket's price (Dec 6 2026)", () => {
  assert.equal(frRules("Early bird price. Goes to $999 after Sept 30, 2027, or sooner if early-bird places run out."),
    "Prix lève-tôt. Passe à 999 $ après le 30 septembre 2027, ou plus tôt si les places lève-tôt s'épuisent.");
});
