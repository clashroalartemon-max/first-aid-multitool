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
const verifiedSources = {
  "ERC-2025": ["2025-10-22", "publisher-release", "https://www.erc.edu/news/2025-erc-guidelines-is-released/"],
  "IFRC-FA-2025": ["2026-03-18", "publisher-document-listing", "https://www.ifrc.org/document/ifrc-international-first-aid-resuscitation-and-education-guidelines-2025"]
};
for (const [locale, catalogue] of [["ru", baseIntl], ...["en", "zh"].map(lang => [lang, readJson(lang + "/data/international-sources.json")])]) {
  for (const [id, [publicationDate, publicationDateKind, publicationEvidenceUrl]] of Object.entries(verifiedSources)) {
    const matches = catalogue.sources.filter(source => source.id === id);
    assert.strictEqual(matches.length, 1, locale + ": expected one " + id);
    assert.deepStrictEqual(matches[0].provenance, {
      editionYear: 2025, publicationDate, publicationDateKind, verifiedOn: "2026-12-20", publicationEvidenceUrl
    }, locale + ": " + id + " provenance");
    assert.strictEqual(new URL(matches[0].url).protocol, "https:");
  }
}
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
  assert(!/\p{Script=Cyrillic}/u.test(visibleText), lang + " data contains Russian/Cyrillic fallback text");
}
const newRoutes = ["international.html", "special-conditions.html"];
const core = fs.readFileSync("sw.js", "utf8").match(/\bvar CORE = \[([\s\S]*?)\];/);
assert(core, "sw.js: missing literal CORE precache list");
const files = [
  ...newRoutes, ...newRoutes.map(p => "js/" + p.replace(/\.html$/, ".js")),
  ...["data", "en/data", "zh/data"].flatMap(dir =>
    ["international-sources.json", "special-conditions.json"].map(file => dir + "/" + file))
];
for (const file of files) {
  assert(fs.existsSync(file), file + ": missing");
  assert(core[1].includes('"./' + file + '"'), file + ": missing from CORE");
}
for (const page of [...newRoutes, "reference.html"]) {
  const html = fs.readFileSync(page, "utf8");
  const tabs = html.match(/<nav class="knowledge-tabs"[^>]*>([\s\S]*?)<\/nav>/);
  assert(tabs, page + ": no knowledge navigation");
  for (const route of [...newRoutes, "reference.html"]) {
    const link = tabs[1].match(new RegExp('<a href="' + route.replace(".", "\\.") + '"([^>]*)>'));
    assert(link, page + ": missing tab for " + route);
    assert.strictEqual(link[1].includes('aria-current="page"'), route === page, page + ": active tab");
  }
  if (newRoutes.includes(page)) for (const target of [/<a class="skip-link"[^>]*>/, /<p class="footer-note"[^>]*>/]) {
    const tag = html.match(target)?.[0] || "";
    assert(/data-atlas-en="[^"]+"/.test(tag) && /data-atlas-zh="[^"]+"/.test(tag), page + ": unlocalized label");
  }
}
for (const section of ["international", "special-conditions"]) {
  const script = "js/" + section + ".js";
  const source = fs.readFileSync(script, "utf8");
  const catalogue = section === "international" ? "international-sources" : section;
  assert(source.includes('PP.loadKnowledgeJson("data/' + catalogue + '.json",lang)'),
    script + " must request the expected catalogue for the pending language");
  assert(!/fetch\(["']data\//.test(source), script + " contains a language-bypassing fetch");
}
console.log("Knowledge-section EN/ZH localization parity and completeness: PASS");
