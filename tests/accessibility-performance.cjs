"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const base = (process.env.QUALITY_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const outputDir = process.env.QUALITY_ARTIFACT_DIR || "artifacts/quality";
const routes = [
  "index.html", "about.html", "alg.html", "faq.html", "feedback.html",
  "glossary.html", "guide.html", "international.html", "learner.html", "method.html", "npa.html",
  "progress.html", "reference.html", "scenarios.html", "search.html", "special-conditions.html", "teachers.html", "tests.html", "tools.html"
];
fs.mkdirSync(outputDir, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const report = { generatedAt: new Date().toISOString(), base, routes: [], summary: { violations: {}, critical: 0, serious: 0, moderate: 0, minor: 0, performanceBudgetViolations: 0 } };
  try {
    for (const width of [1365, 390]) {
      const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
      await page.addInitScript(() => {
        window.__qualityVitals = { lcp: 0, cls: 0, shifts: [] };
        try {
          new PerformanceObserver(list => {
            const entries = list.getEntries();
            const last = entries[entries.length - 1];
            if (last) window.__qualityVitals.lcp = last.startTime;
          }).observe({ type: "largest-contentful-paint", buffered: true });
          new PerformanceObserver(list => {
            for (const entry of list.getEntries()) {
              if (!entry.hadRecentInput) {
                window.__qualityVitals.cls += entry.value;
                if (entry.value >= 0.01) {
                  window.__qualityVitals.shifts.push({
                    value: Number(entry.value.toFixed(4)),
                    sources: (entry.sources || []).slice(0, 3).map(source => ({
                      node: source.node ? source.node.tagName : null,
                      id: source.node && source.node.id ? source.node.id : "",
                      className: source.node && typeof source.node.className === "string" ? source.node.className.slice(0, 120) : "",
                      previousRect: source.previousRect || null,
                      currentRect: source.currentRect || null
                    }))
                  });
                }
              }
            }
          }).observe({ type: "layout-shift", buffered: true });
        } catch (_) {}
      });
      for (const route of routes) {
        const response = await page.goto(base + "/" + route, { waitUntil: "networkidle", timeout: 45000 });
        if (!response || !response.ok()) throw new Error(route + " returned " + (response ? response.status() : "no response"));
        // Network idle alone can precede DOM/load completion on a busy runner.
        // Never allow an unobserved LCP or zero navigation timings to pass.
        await page.waitForLoadState("load", { timeout: 45000 });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });
        await page.waitForFunction(() => {
          const nav = performance.getEntriesByType("navigation")[0];
          return nav && nav.domContentLoadedEventEnd > 0 && nav.loadEventEnd > 0 &&
            window.__qualityVitals && window.__qualityVitals.lcp > 0;
        }, null, { timeout: 45000 });
        // Capture page performance before injecting axe-core. The audit bundle
        // is test infrastructure, not a resource the site ships to visitors.
        const metrics = await page.evaluate(() => {
          const nav = performance.getEntriesByType("navigation")[0];
          const resources = performance.getEntriesByType("resource").filter(x =>
            x.name.startsWith(location.origin) && !new URL(x.name).pathname.startsWith("/node_modules/axe-core/")
          );
          const vitals = window.__qualityVitals || {};
          return {
            title: document.title,
            lang: document.documentElement.lang,
            domContentLoadedMs: Math.round(nav?.domContentLoadedEventEnd || 0),
            loadEventMs: Math.round(nav?.loadEventEnd || 0),
            totalEncodedKB: Math.round(resources.reduce((n, x) => n + (x.encodedBodySize || 0), 0) / 1024),
            resourceCount: resources.length,
            topResources: resources.map(x => ({
              path: new URL(x.name).pathname,
              encodedKB: Math.round((x.encodedBodySize || 0) / 1024 * 10) / 10,
              transferKB: Math.round((x.transferSize || 0) / 1024 * 10) / 10,
              initiatorType: x.initiatorType
            })).sort((a, b) => b.encodedKB - a.encodedKB).slice(0, 10),
            lcpMs: vitals.lcp > 0 ? Math.round(vitals.lcp) : null,
            cls: Number((vitals.cls || 0).toFixed(4)),
            layoutShifts: (vitals.shifts || []).slice(0, 10),
            layoutBoxes: ["lab-top", "lab-panel", "scn-list"].map(id => {
              const el = document.getElementById(id);
              if (!el) return { id, missing: true };
              const rect = el.getBoundingClientRect();
              const style = getComputedStyle(el);
              return {
                id, hidden: el.hidden, empty: !el.children.length,
                top: Number(rect.top.toFixed(2)), height: Number(rect.height.toFixed(2)),
                minHeight: style.minHeight, display: style.display
              };
            })
          };
        });
        await page.addScriptTag({ url: base + "/node_modules/axe-core/axe.min.js" });
        const accessibility = await page.evaluate(async () => {
          const axeResult = await window.axe.run(document, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }
          });
          return {
            violations: axeResult.violations.map(v => ({
              id: v.id, impact: v.impact, help: v.help, helpUrl: v.helpUrl,
              nodes: v.nodes.slice(0, 12).map(n => ({
                target: n.target, summary: n.failureSummary,
                html: n.html.slice(0, 240)
              })),
              totalNodes: v.nodes.length
            })),
            passes: axeResult.passes.length,
            incomplete: axeResult.incomplete.length,
            manualReview: axeResult.incomplete.map(v => ({
              id: v.id, helpUrl: v.helpUrl, totalNodes: v.nodes.length,
              targets: v.nodes.slice(0, 12).map(n => n.target)
            }))
          };
        });
        const result = { ...metrics, ...accessibility };
        // Conservative regression guards: these catch clearly poor page-level
        // performance without pretending to replace field Core Web Vitals data.
        const budgetViolations = [];
        if (metrics.domContentLoadedMs > 5000) budgetViolations.push({ metric: "domContentLoadedMs", actual: metrics.domContentLoadedMs, limit: 5000 });
        if (metrics.lcpMs === null || metrics.lcpMs > 2500) budgetViolations.push({ metric: "lcpMs", actual: metrics.lcpMs, limit: 2500 });
        if (metrics.cls > 0.1) budgetViolations.push({ metric: "cls", actual: metrics.cls, limit: 0.1 });
        if (metrics.totalEncodedKB > 5000) budgetViolations.push({ metric: "totalEncodedKB", actual: metrics.totalEncodedKB, limit: 5000 });
        if (metrics.resourceCount > 160) budgetViolations.push({ metric: "resourceCount", actual: metrics.resourceCount, limit: 160 });
        const item = { route, viewport: width, ...result, performanceBudgetViolations: budgetViolations };
        report.routes.push(item);
        report.summary.performanceBudgetViolations += budgetViolations.length;
        for (const violation of result.violations) {
          report.summary.violations[violation.id] = (report.summary.violations[violation.id] || 0) + violation.totalNodes;
          report.summary[violation.impact || "minor"] = (report.summary[violation.impact || "minor"] || 0) + violation.totalNodes;
        }
        console.log(JSON.stringify({ route, viewport: width, domContentLoadedMs: item.domContentLoadedMs, loadEventMs: item.loadEventMs, totalEncodedKB: item.totalEncodedKB, lcpMs: item.lcpMs, cls: item.cls, layoutBoxes: item.layoutBoxes, performanceBudgetViolations: budgetViolations, violations: item.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.totalNodes, targets: v.nodes.map(n => n.target) })) }));
      }
      await page.close();
    }
    const reportPath = path.join(outputDir, "accessibility-performance.json");
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
    console.log("Quality audit summary: " + JSON.stringify(report.summary));
    console.log("Detailed report: " + reportPath);
    if (report.summary.critical > 0 || report.summary.serious > 0 || report.summary.performanceBudgetViolations > 0) {
      console.error("Critical/serious accessibility violations or performance budget regressions found; see the report artifact.");
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
