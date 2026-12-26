"use strict";
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.QUALITY_BASE_URL || "http://127.0.0.1:4173";
const output = process.env.QUALITY_ARTIFACT_DIR || "artifacts/quality";
const pages = ["index", "scenarios", "tests", "progress", "reference", "teachers", "learner"];
const sizes = [[320, 640], [360, 800], [393, 852], [768, 1024], [800, 360]];
const report = { layouts: [], contrast: [], keys: [] };

// Supplement axe's "incomplete" results on gradients. Sample backgrounds
// beneath visible text at three points per line, without altering the layout.
// This deliberately excludes clipped, translucent and image-filled lettering.
async function sampleBackgrounds(page, selectors = [".brand-title",".nav-toggle","h1",".eyebrow",".hero-lead",".pp-kicker",".crumbs a",".hero .btn"]) {
  const regions = await page.evaluate(selectors => {
    const samples = [];
    // Computed values include color(srgb ...) for color-mix(), even when
    // both endpoints were specified as RGB. Resolve in the screenshot space.
    const swatch = document.createElement("canvas");
    swatch.width = swatch.height = 1;
    const paint = swatch.getContext("2d", {willReadFrequently:true});
    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (!el) continue;
      const style = getComputedStyle(el);
      const color = style.webkitTextFillColor;
      if (style.backgroundClip === "text") continue;
      paint.clearRect(0,0,1,1);
      paint.fillStyle = color;
      paint.fillRect(0,0,1,1);
      const [r,g,b,a] = paint.getImageData(0,0,1,1).data;
      if (a !== 255) continue;
      let opaque = true;
      for (let node = el; node; node = node.parentElement) {
        if (Number(getComputedStyle(node).opacity) !== 1) opaque = false;
      }
      if (!opaque) continue;
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 56/3 && parseInt(style.fontWeight,10) >= 700);
      const points = [];
      for (const child of el.childNodes) {
        if (child.nodeType !== Node.TEXT_NODE || !child.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(child);
        for (const rect of range.getClientRects()) {
          if (rect.width < 5 || !rect.height) continue;
          for (const fraction of [0.2,0.5,0.8]) {
            const x = Math.floor(rect.left + rect.width * fraction);
            const y = Math.floor(rect.top + rect.height / 2);
            if (document.elementFromPoint(x,y) === el) points.push([x,y]);
          }
        }
      }
      if (points.length) samples.push({selector, points, foreground:[r,g,b], threshold:large?3:4.5});
    }
    return samples;
  }, selectors);
  const mask = await page.addStyleTag({content:"body * { -webkit-text-fill-color:transparent !important; text-shadow:none !important; }"});
  try {
    const png = await page.screenshot({scale:"css", animations:"disabled"});
    return await page.evaluate(async ({regions,src}) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d",{willReadFrequently:true});
      ctx.drawImage(img,0,0);
      function luminance(rgb) {
        const [r,g,b] = rgb.map(n => n/255).map(v => v<=0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4);
        return .2126*r + .7152*g + .0722*b;
      }
      return regions.map(({selector,points,foreground,threshold}) => {
        const fg = luminance(foreground);
        const ratios = points.map(([x,y]) => {
          const bg = luminance(Array.from(ctx.getImageData(x,y,1,1).data));
          return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
        });
        return {selector,threshold,points:points.length,minRatio:Math.min(...ratios)};
      });
    },{regions,src:"data:image/png;base64,"+png.toString("base64")});
  } finally {
    await mask.evaluate(node => node.remove());
  }
}

// Measure below-fold controls where axe cannot resolve gradient/opaque layers.
async function sampleScrolled(page, selector) {
  const target = page.locator(selector).first();
  await target.waitFor({state:"visible"});
  await target.evaluate(el => el.scrollIntoView({block:"center",inline:"nearest",behavior:"instant"}));
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const samples = await sampleBackgrounds(page, [selector]);
  assert.ok(samples.length, "Expected visible contrast sample: " + selector);
  await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
  return samples;
}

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
        await page.waitForURL(url=>url.hash==="#main",{timeout:3000});
        assert.equal(new URL(page.url()).hash, "#main");
      }
      for (const [width, height] of sizes) {
        await page.setViewportSize({width, height});
        for (const scale of [100, 200]) {
          const overflow = await page.evaluate(async scale => {
            const root = document.documentElement;
            root.style.fontSize = scale === 100 ? "" : "200%";
            await document.fonts.ready;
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
      await page.evaluate(() => window.scrollTo({top:0,behavior:"instant"}));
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
            // Flush theme style recalculation before collecting transitions.
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            await Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition)
              .map(a => a.finished.catch(() => {})));
            await document.fonts.ready;
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            // Offscreen descendants can resolve inherited palette colours late.
            // The theme transition is at most 300 ms; audit only the settled palette.
            await new Promise(resolve => setTimeout(resolve, 400));
            const check = await window.axe.run(document, {runOnly: {type:"rule", values:["color-contrast"]}});
            return {violations:check.violations.flatMap(v => v.nodes.map(n => [n.target, n.failureSummary])),
              incomplete:check.incomplete.flatMap(v => v.nodes.map(n => n.target))};
          }, {theme, style});
          const measured = await sampleBackgrounds(page);
          measured.push(...await sampleScrolled(page, '.footer-extra > a[href$="guide.html"]'));
          if (route === "scenarios") {
            measured.push(...await sampleScrolled(page, ".scn-card:nth-child(3) .lab-pick"));
          }
          report.contrast.push({route, theme, style, ...result, measured});
        }
      }
    }
    const layoutIssues = report.layouts.filter(x => x.overflow > 1);
    const contrastIssues = report.contrast.filter(x => x.violations.length);
    console.log("Mobile acceptance", JSON.stringify({layouts:report.layouts.length, themes:report.contrast.length,
      keys:report.keys, layoutIssues, contrastIssues:contrastIssues.map(x => [x.route,x.theme,x.style,x.violations.length,x.violations[0]])}));
    const failures = report.contrast.flatMap(c => c.measured.filter(m => m.minRatio < m.threshold)
      .map(m => [c.route,c.theme,c.style,m.selector,m.minRatio]));
    console.log("Contrast sample failures", JSON.stringify(failures.slice(0,12)));
    assert.ok(report.contrast.every(c => c.measured.length), "Each theme needs visible text samples");
    const labels = report.contrast.filter(c => c.route === "index" && c.measured.some(m => m.selector === ".eyebrow"));
    assert.equal(new Set(labels.map(c => c.theme + "/" + c.style)).size, 12, "Home label must be measured in all 12 palettes");
    assert.equal(report.contrast.filter(c => c.measured.some(m => m.selector === '.footer-extra > a[href$="guide.html"]')).length, 84, "Footer must be sampled in every route/palette");
    assert.equal(report.contrast.filter(c => c.route === "scenarios" && c.measured.some(m => m.selector === ".scn-card:nth-child(3) .lab-pick")).length, 12, "Scenario selection must be sampled in all palettes");
    assert.deepEqual(failures, []);
    assert.deepEqual(layoutIssues, []);
    assert.ok(report.keys.every(x => x.skipLinkFirst), "Keyboard navigation must start with the skip link");
    assert.equal(contrastIssues.length, 0, "Contrast violations in built-in themes");
  } finally {
    fs.mkdirSync(output, {recursive:true});
    fs.writeFileSync(output + "/mobile-acceptance.json", JSON.stringify(report,null,2));
    await browser.close();
  }
})().catch(err => {console.error(err); process.exitCode = 1;});
