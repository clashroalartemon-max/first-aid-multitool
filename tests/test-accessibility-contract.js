"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const theme=fs.readFileSync("css/theme.css","utf8");
const doc=fs.readFileSync("docs/stage-5-design-system.md","utf8");
for(const token of ["--pp-control-min","--pp-focus-ring","--pp-page-gutter","--pp-content-max"]) assert.ok(theme.includes(token),"missing design token "+token);
assert.match(theme,/@media\s*\(prefers-reduced-motion:\s*reduce\)/);
assert.match(theme,/@media\s*\(forced-colors:\s*active\)/);
assert.match(theme,/:focus-visible/);
assert.match(theme,/env\(safe-area-inset-bottom\)/);
assert.match(theme,/@media\s*\(max-width:\s*420px\)/);
assert.match(theme,/@media\s*\(max-width:\s*760px\)/);
assert.match(theme,/@media\s*\(max-height:\s*520px\)/);
for(const file of ["index.html","reference.html","progress.html","teachers.html","scenarios.html"]){
 const html=fs.readFileSync(file,"utf8");
 assert.match(html,/class="skip-link"/,file+" must have a skip link");
 assert.match(html,/<main\b[^>]*id="main"/,file+" must expose a main landmark");
 assert.match(html,/aria-label="Основная навигация"/,file+" must label primary navigation");
}
assert.match(doc,/4\.5:1/);
assert.match(doc,/320, 360 и 393/);
assert.match(doc,/Android WebView/);
console.log("Accessibility contract tests passed: landmarks, skip links, focus, motion, forced colors, safe areas and mobile breakpoints.");
