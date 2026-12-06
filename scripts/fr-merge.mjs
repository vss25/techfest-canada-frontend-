#!/usr/bin/env node
/* Adds translations to src/i18n/fr.json: node scripts/fr-merge.mjs filled.json ({ "English": "French" }).
   Empty values are skipped; existing entries are never overwritten (change those by hand). Keeps the file's order. */
import fs from "node:fs";
const path = new URL("../src/i18n/fr.json", import.meta.url);
const dict = JSON.parse(fs.readFileSync(path, "utf8"));
const add = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
let n = 0;
for (const [en, fr] of Object.entries(add)) {
  if (typeof fr !== "string" || !fr.trim() || en in dict) continue;
  dict[en] = fr.trim();
  n += 1;
}
fs.writeFileSync(path, "{\n" + Object.entries(dict).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n}\n");
console.log(`Added ${n} translations to src/i18n/fr.json`);
