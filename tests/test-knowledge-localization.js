"use strict";
const fs = require("fs");
const assert = require("assert");
function readJson(path) { return JSON.parse(fs.readFileSync(path, "utf8")); }
function ids(items) { return items.map(x => x.id).sort(); }
const baseIntl = readJson("data/international-sources.json");
const baseSpecial = readJson("data/special-conditions.json");
for (const lang of ["en", "zh"]) {
  const intl = readJson(lang + "/data/international-sources.json");
  const special = readJson(lang + "/data/special-conditions.json");
  assert.deepStrictEqual(ids(intl.categories), ids(baseIntl.categories), lang + " category IDs differ");
  assert.deepStrictEqual(ids(intl.sources), ids(baseIntl.sources), lang + " source IDs differ");
  assert.deepStrictEqual(ids(special.tracks), ids(baseSpecial.tracks), lang + " track IDs differ");
  const categories = new Set(intl.categories.map(x => x.id));
  const sources = new Map(intl.sources.map(x => [x.id, x]));
  for (const source of intl.sources) {
    assert(categories.has(source.category), lang + " source has unknown category: " + source.id);
    for (const key of ["title", "organization", "date", "region", "audience", "scope", "status", "notes", "url"])
      assert(typeof source[key] === "string" && source[key].trim(), lang + " missing " + key + " for " + source.id);
    assert(/^https:\/\//.test(source.url), lang + " source URL is not HTTPS: " + source.id);
  }
  for (const track of special.tracks) {
    for (const sourceId of track.sources)
      assert(sources.has(sourceId), lang + " track " + track.id + " has unresolved source " + sourceId);
    assert(track.topics.length > 0, lang + " track has no topics: " + track.id);
  }
  const visibleText = JSON.stringify([intl.notice, intl.categories, intl.sources, special.notice, special.tracks]);
  assert(!/\p{Script=Cyrillic}/u.test(visibleText), lang + " data contains Russian/Cyrillic fallback text");
}
for (const page of ["international.html", "special-conditions.html"]) {
  const html = fs.readFileSync(page, "utf8");
  for (const label of ["Особые условия", "Международные источники"])
    if (html.includes(label)) assert(html.includes('data-atlas-en=') && html.includes('data-atlas-zh='), page + " navigation localization missing");
}
for (const script of ["js/international.js", "js/special-conditions.js"]) {
  const source = fs.readFileSync(script, "utf8");
  assert(source.includes("PP.loadJson("), script + " must use language-aware PP.loadJson");
  assert(!/fetch\(["']data\//.test(source), script + " contains a language-bypassing fetch");
}
console.log("Knowledge-section EN/ZH localization parity: PASS");
