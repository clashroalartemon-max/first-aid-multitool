"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const css = fs.readFileSync(path.join(root, "css/theme.css"), "utf8");
const sw = fs.readFileSync(path.join(root, "sw.js"), "utf8");
assert.ok(fs.existsSync(path.join(root, "docs/stage-5-design-system.md")), "stage 5 design-system guide must be present");
const pages = ["index.html","reference.html","npa.html","alg.html","method.html","tests.html","scenarios.html","tools.html","search.html","glossary.html","teachers.html","learner.html","progress.html"];
for (const token of ["--pp-space-1","--pp-content-max","--pp-control-min","--pp-focus-ring","@media (max-width: 760px)","@media (max-width: 420px)","@media (min-width: 761px) and (max-width: 1020px)","main :where(.card,.test-card,.tool-card","env(safe-area-inset-bottom)","prefers-reduced-motion: reduce","forced-colors: active"]) assert.ok(css.includes(token), "missing design-system requirement: " + token);
assert.match(sw, /var CACHE = "pp-v\d+\.\d+"/, "service-worker cache must be versioned and refreshed after integrating the reference and question bank");
for (const page of pages) {
  const html = fs.readFileSync(path.join(root, page), "utf8");
  assert.match(html, /css\/theme\.css\?v=/, page + " must load the shared design tokens");
}
console.log("Stage 5 design-system checks passed: shared theme, responsive breakpoints, touch sizing, safe areas, focus, reduced motion, forced colors and cache version.");
