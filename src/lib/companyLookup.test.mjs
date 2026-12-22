import test from "node:test";
import assert from "node:assert/strict";
import { cleanName, industryIds, lookupCompany, pillarsOf, readCompanies, searchUrl } from "./companyLookup.js";

const claim = (id) => ({ mainsnak: { datavalue: { value: { id } } } });
const ENTITIES = {
  Q1: { labels: { en: { value: "Acme Shield" }, fr: { value: "Acme Shield" } }, descriptions: { en: { value: "network security corporation" }, fr: { value: "entreprise de sécurité réseau" } }, claims: { P452: [claim("Q10")] } },
  Q2: { labels: { en: { value: "Acme Open" } }, descriptions: { en: { value: "golf tournament" } }, claims: {} },
  Q3: { missing: "" },
};
const LABELS = { Q10: { labels: { en: { value: "computer security" }, fr: { value: "sécurité informatique" } } } };

test("words in a description become pillars, in English and French", () => {
  assert.deepEqual(pillarsOf(["network security corporation"]), ["cybersecurity"]);
  assert.deepEqual(pillarsOf(["Canadian Quantum Computing Company"]), ["quantum", "ai"]);
  assert.deepEqual(pillarsOf(["electrical industry", "industrial automation"]), ["robotics", "climate"]);
  assert.deepEqual(pillarsOf(["entreprise de logiciels"]), ["ai"]);
  assert.deepEqual(pillarsOf(["food industry"]), []);
  assert.deepEqual(pillarsOf([]), []);
});

test("the search asks for a name only, and only for companies", () => {
  assert.equal(cleanName('  Acme "Corp" | haswbstatement:P31  '), "Acme Corp haswbstatement P31");
  const u = new URL(searchUrl("Acme"));
  assert.equal(u.hostname, "www.wikidata.org");
  assert.match(u.searchParams.get("srsearch"), /^Acme haswbstatement:P452\|P31=/);
  assert.equal(u.searchParams.get("origin"), "*");
});

test("answers are read into companies with sectors and pillars", () => {
  assert.deepEqual(industryIds(ENTITIES), ["Q10"]);
  const en = readCompanies(["Q1", "Q2", "Q3", "Q9"], ENTITIES, LABELS, "en");
  assert.equal(en.length, 2);
  assert.deepEqual(en[0], { id: "Q1", name: "Acme Shield", about: "network security corporation", sectors: ["computer security"], pillars: ["cybersecurity"] });
  assert.deepEqual(en[1].pillars, []);
  const fr = readCompanies(["Q1"], ENTITIES, LABELS, "fr")[0];
  assert.equal(fr.about, "entreprise de sécurité réseau");
  assert.deepEqual(fr.sectors, ["sécurité informatique"]);
  assert.deepEqual(fr.pillars, ["cybersecurity"]);   // always from the English words
});

test("a lookup makes three calls, remembers the answer, and never throws", async () => {
  const calls = [];
  const fetcher = async (link) => {
    calls.push(link);
    const u = new URL(link);
    const body = u.searchParams.get("action") === "query" ? { query: { search: [{ title: "Q1" }, { title: "Q2" }] } }
      : u.searchParams.get("props") === "labels" ? { entities: LABELS } : { entities: ENTITIES };
    return { ok: true, json: async () => body };
  };
  const out = await lookupCompany("Acme Shield", { fetcher });
  assert.equal(out[0].name, "Acme Shield");
  assert.equal(calls.length, 3);
  await lookupCompany("acme shield", { fetcher });
  assert.equal(calls.length, 3);
  assert.deepEqual(await lookupCompany("x", { fetcher }), []);
  assert.deepEqual(await lookupCompany("Offline Co", { fetcher: async () => { throw new Error("down"); } }), []);
  assert.deepEqual(await lookupCompany("Busy Co", { fetcher: async () => ({ ok: false, status: 429 }) }), []);
  assert.deepEqual(await lookupCompany("Nobody Inc", { fetcher: async () => ({ ok: true, json: async () => ({ query: { search: [] } }) }) }), []);
});
