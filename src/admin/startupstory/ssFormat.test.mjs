// StartupStory value lists and small helpers. Run: node --test src/admin/startupstory/ssFormat.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_TAXONOMY, LEAD_STAGES, cellIdOf, clock, fillSponsor, fromLocalInput, leadsByStage, money, parseCellId, quotePieces, slugify,
  linesToLinks, linksToLines, submissionFields, submissionValue, taxonomyOf, toLocalInput,
} from "./ssFormat.js";

test("the 5x5: server labels win, the seeded lists fill a missing half", () => {
  const server = { pillars: [{ key: "ai", label: "AI" }], sectors: [] };
  const t = taxonomyOf(server);
  assert.deepEqual(t.pillars, [{ key: "ai", label: "AI" }]);
  assert.equal(t.sectors, DEFAULT_TAXONOMY.sectors);
  assert.equal(taxonomyOf(null).pillars.length, 5);
  assert.equal(cellIdOf("ai", "health"), "ai-health");
  assert.equal(cellIdOf("ai", ""), "");
  assert.deepEqual(parseCellId("cleantech-energy"), { pillar: "cleantech", sector: "energy" });
  assert.equal(parseCellId("ai-nowhere"), null);
});

test("money, clock and dates", () => {
  assert.equal(money(5200000), "$5.2M");
  assert.equal(money(450000), "$450K");
  assert.equal(money(1250), "$1,250");
  assert.equal(money(2e9, "USD"), "US$2B");
  assert.equal(money(""), "");
  assert.equal(money(null), "");
  assert.equal(clock(75), "1:15");
  assert.equal(clock(3725), "1:02:05");
  assert.equal(clock(undefined), "0:00");
  const iso = fromLocalInput("2027-01-05T09:30");
  assert.equal(toLocalInput(iso), "2027-01-05T09:30");
  assert.equal(fromLocalInput(""), "");
  assert.equal(fromLocalInput("nope"), "");
  assert.equal(toLocalInput("bad"), "");
});

test("slugs and sponsor labels", () => {
  assert.equal(slugify("L’équipe de Montréal lève 5 M$ !"), "lequipe-de-montreal-leve-5-m");
  assert.equal(slugify("  --Hello   World--  "), "hello-world");
  assert.equal(fillSponsor("Presented by {sponsor}", "RBC"), "Presented by RBC");
  assert.equal(fillSponsor("Sponsored", "RBC"), "Sponsored");
});

test("submission answers from a list or an object, in the form's order", () => {
  const obj = { fields: { email: "a@b.ca", company: "Acme", consent: true, extra: "x" } };
  assert.deepEqual(submissionFields(obj).map((f) => f.key), ["company", "email", "consent", "extra"]);
  assert.equal(submissionFields(obj)[0].label, "Company");
  const arr = { fields: [{ key: "website", label: "Site", value: "acme.ca" }, { key: "company", value: "Acme" }] };
  assert.deepEqual(submissionFields(arr).map((f) => [f.key, f.label]), [["company", "Company"], ["website", "Site"]]);
  assert.equal(submissionValue(arr, "website"), "acme.ca");
  assert.equal(submissionValue({}, "website"), "");
  // The console's flat row (submissionView): prompts as a list, empty answers left out.
  const flat = { id: "1", status: "new", company: "Acme", founderName: "Ada", email: "a@acme.ca", website: "", prompts: ["Why", "", "", "", "Last"], createdAt: "x" };
  assert.deepEqual(submissionFields(flat).map((f) => f.key), ["company", "founderName", "email", "prompt1", "prompt5"]);
  assert.equal(submissionValue(flat, "founderName"), "Ada");
});

test("leads in kanban columns", () => {
  const cols = leadsByStage([{ id: 1, ssStage: "won" }, { id: 2 }, { id: 3, ssStage: "weird" }, { id: 4, ssStage: "new" }]);
  assert.deepEqual(Object.keys(cols), LEAD_STAGES.map((s) => s.value));
  assert.deepEqual(cols.new.map((l) => l.id), [2, 3, 4]);
  assert.deepEqual(cols.won.map((l) => l.id), [1]);
});

test("quote pieces: quotes the check knows are marked found or not, the rest is plain", () => {
  const text = "She said “we ship weekly” and then \"never   on Fridays\". Also “unchecked words”.";
  const pieces = quotePieces(text, [{ quote: "we ship weekly", found: true, start: 12.5 }, { quote: "never on Fridays", found: false, start: null }]);
  assert.equal(pieces.map((p) => p.text).join(""), text);
  assert.deepEqual(pieces.filter((p) => p.quote).map((p) => [p.text, p.quote.found, p.quote.start]), [["“we ship weekly”", true, 12.5], ["\"never   on Fridays\"", false, null]]);
  assert.deepEqual(quotePieces("", []), []);
});

test("menu links as text, with an optional French label", () => {
  const links = linesToLinks("Startups | /startups\nAbout | /about | À propos\n\n");
  assert.deepEqual(links, [{ label: "Startups", href: "/startups" }, { label: "About", href: "/about", labelFr: "À propos" }]);
  assert.equal(linksToLines(links), "Startups | /startups\nAbout | /about | À propos");
});
