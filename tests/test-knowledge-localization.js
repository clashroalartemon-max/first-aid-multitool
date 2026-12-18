"use strict";
const fs = require("fs");
const assert = require("assert");
function readJson(path) { return JSON.parse(fs.readFileSync(path, "utf8")); }
function ids(items, label) {
  const values = items.map(x => x.id);
  assert.strictEqual(new Set(values).size, values.length, label + " IDs must be unique");
  return values.sort();
}
function requiredStrings(object, keys, label) {
  for (const key of keys)
    assert(typeof object[key] === "string" && object[key].trim(), label + " missing " + key);
}
const baseIntl = readJson("data/international-sources.json");
const baseSpecial = readJson("data/special-conditions.json");
for (const lang of ["en", "zh"]) {
  const intl = readJson(lang + "/data/international-sources.json");
  const special = readJson(lang + "/data/special-conditions.json");
  assert.deepStrictEqual(ids(intl.categories, lang + " category"), ids(baseIntl.categories, "RU category"), lang + " category IDs differ");
  assert.deepStrictEqual(ids(intl.sources, lang + " source"), ids(baseIntl.sources, "RU source"), lang + " source IDs differ");
  assert.deepStrictEqual(ids(special.tracks, lang + " track"), ids(baseSpecial.tracks, "RU track"), lang + " track IDs differ");
  requiredStrings(intl, ["notice"], lang + " international catalogue");
  requiredStrings(special, ["notice"], lang + " special conditions");
  for (const category of intl.categories)
    requiredStrings(category, ["title", "description"], lang + " category " + category.id);
  const categories = new Set(intl.categories.map(x => x.id));
  const sources = new Map(intl.sources.map(x => [x.id, x]));
  for (const source of intl.sources) {
    assert(categories.has(source.category), lang + " source has unknown category: " + source.id);
    requiredStrings(source, ["title", "organization", "date", "region", "audience", "scope", "status", "notes", "url"], lang + " source " + source.id);
    assert(/^https:\/\//.test(source.url), lang + " source URL is not HTTPS: " + source.id);
  }
  for (const track of special.tracks) {
    requiredStrings(track, ["title", "audience", "description"], lang + " track " + track.id);
    assert(Array.isArray(track.topics) && track.topics.length > 0, lang + " track has no topics: " + track.id);
    assert(track.topics.every(topic => typeof topic === "string" && topic.trim()), lang + " track has an empty topic: " + track.id);
    assert(Array.isArray(track.sources), lang + " track has no source list: " + track.id);
    for (const sourceId of track.sources)
      assert(sources.has(sourceId), lang + " track " + track.id + " has unresolved source " + sourceId);
  }
  const visibleText = JSON.stringify([intl.notice, intl.categories, intl.sources, special.notice, special.tracks]);
  assert(!/\\p{Script=Cyrillic}/u.test(visibleText), lang + " data contains Russian/Cyrillic fallback text");
}
for (const page of ["international.html", "special-conditions.html"]) {
  const html = fs.readFileSync(page, "utf8");
  for (const label of ["Особые условия", "Международные источники"])
    if (html.includes(label)) assert(html.includes("data-atlas-en=") && html.includes("data-atlas-zh="), page + " navigation localization missing");
}
for (const script of ["js/international.js", "js/special-conditions.js"]) {
  const source = fs.readFileSync(script, "utf8");
  assert(source.includes("PP.loadJson("), script + " must use language-aware PP.loadJson");
  assert(!/fetch\(["']data\//.test(source), script + " contains a language-bypassing fetch");
}
console.log("Knowledge-section EN/ZH localization parity and completeness: PASS");
