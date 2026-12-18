"use strict";
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.QUALITY_BASE_URL || "http://127.0.0.1:4173";
const output = process.env.QUALITY_ARTIFACT_DIR || "artifacts/quality";
const pages = ["index", "scenarios", "tests", "progress", "reference", "teachers"];
const sizes = [[320, 640], [360, 800], [393, 852], [768, 1024], [800, 360]];
const report = { layouts: [], contrast: [], keys: [] };

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ serviceWorkers: "block", reducedMotion: "reduce" });
    for (const route of pages) {
      await page.goto(base + "/" + route + ".html", {waitUntil:"networkidle"});
      await page.keyboard.press("Tab");
      const first = await page.evaluate(() => document.activeElement.matches('a[href="#main"]'));
      report.keys.push({route, skipLinkFirst: first});
      if (first) {
        await page.keyboard.press("Enter");
        assert.equal(new URL(page.url()).hash, "#main");
      }
      for (const [width, height] of sizes) {
        await page.setViewportSize({width, height});
        for (const scale of [100, 200]) {
          const overflow = await page.evaluate(async scale => {
            const root = document.documentElement;
            root.style.fontSize = scale === 100 ? "" : "200%";
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            return root.scrollWidth - innerWidth;
          }, scale);
          const elements = overflow > 1 ? await page.evaluate(() => Array.from(document.querySelectorAll("body *"))
            .filter(el => el.getBoundingClientRect().right > innerWidth + 1 && el.closest("main") && !el.closest(".pp-table-wrap,.pc-table,.pc-scroll"))
            .slice(0,12).map(el => [el.tagName, el.id, el.className, Math.round(el.getBoundingClientRect().right)])) : [];
          report.layouts.push({route, width, height, scale, overflow, elements});
        }
        await page.evaluate(() => document.documentElement.style.removeProperty("font-size"));
      }
      await page.setViewportSize({width:393, height:852});
      // Force offscreen cards to render too. Otherwise the browser can retain
      // the previous palette on skipped content until the next scroll.
      await page.addStyleTag({content: ".scn-card,.pp-term { content-visibility: visible !important; }"});
      await page.addScriptTag({url:base + "/node_modules/axe-core/axe.min.js"});
      for (const theme of ["light", "dark"]) {
        for (const style of ["classic", "ocean", "forest", "sunset", "rose", "graphite"]) {
          const result = await page.evaluate(async ({theme,style}) => {
            Object.assign(document.documentElement.dataset, {theme, style});
            // Measure the final colours after the theme switch has settled.
            await document.fonts.ready;
            await Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition)
              .map(a => a.finished.catch(() => {})));
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            const check = await window.axe.run(document, {runOnly: {type:"rule", values:["color-contrast"]}});
            return {violations:check.violations.flatMap(v => v.nodes.map(n => [n.target, n.failureSummary])),
              incomplete:check.incomplete.flatMap(v => v.nodes.map(n => n.target))};
          }, {theme, style});
          report.contrast.push({route, theme, style, ...result});
        }
      }
    }
    const layoutIssues = report.layouts.filter(x => x.overflow > 1);
    const contrastIssues = report.contrast.filter(x => x.violations.length);
    console.log("Mobile acceptance", JSON.stringify({layouts:report.layouts.length, themes:report.contrast.length,
      keys:report.keys, layoutIssues, contrastIssues:contrastIssues.map(x => [x.route,x.theme,x.style,x.violations.length,x.violations[0]])}));
    assert.deepEqual(layoutIssues, []);
    assert.ok(report.keys.every(x => x.skipLinkFirst), "Keyboard navigation must start with the skip link");
    assert.equal(contrastIssues.length, 0, "Contrast violations in built-in themes");
  } finally {
    fs.mkdirSync(output, {recursive:true});
    fs.writeFileSync(output + "/mobile-acceptance.json", JSON.stringify(report,null,2));
    await browser.close();
  }
})().catch(err => {console.error(err); process.exitCode = 1;});
