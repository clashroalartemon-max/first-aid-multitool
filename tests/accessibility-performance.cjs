"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");

const base = (process.env.QUALITY_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const outputDir = process.env.QUALITY_ARTIFACT_DIR || "artifacts/quality";
const routes = [
  "index.html", "about.html", "alg.html", "faq.html", "feedback.html",
  "glossary.html", "guide.html", "learner.html", "method.html", "npa.html",
  "progress.html", "scenarios.html", "search.html", "teachers.html", "tests.html", "tools.html"
];
fs.mkdirSync(outputDir, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
  const report = { generatedAt: new Date().toISOString(), base, routes: [], summary: { violations: {}, critical: 0, serious: 0, moderate: 0, minor: 0 } };
  try {
    for (const width of [1365, 390]) {
      const page = await browser.newPage({ viewport: { width, height: width < 500 ? 844 : 900 }, reducedMotion: "reduce" });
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
            lcpMs: Math.round(vitals.lcp || 0),
            cls: Number((vitals.cls || 0).toFixed(4)),
            layoutShifts: (vitals.shifts || []).slice(0, 10)
          };
        });
        await page.addScriptTag({ url: base + "/node_modules/axe-core/axe.min.js" });
        const accessibility = await page.evaluate(async () => {
          const axeResult = await window.axe.run(document, {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] }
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
            incomplete: axeResult.incomplete.length
          };
        });
        const result = { ...metrics, ...accessibility };
        const item = { route, viewport: width, ...result };
        report.routes.push(item);
        for (const violation of result.violations) {
          report.summary.violations[violation.id] = (report.summary.violations[violation.id] || 0) + violation.totalNodes;
          report.summary[violation.impact || "minor"] = (report.summary[violation.impact || "minor"] || 0) + violation.totalNodes;
        }
        console.log(JSON.stringify({ route, viewport: width, domContentLoadedMs: item.domContentLoadedMs, loadEventMs: item.loadEventMs, totalEncodedKB: item.totalEncodedKB, lcpMs: item.lcpMs, cls: item.cls, violations: item.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.totalNodes })) }));
      }
      await page.close();
    }
    const reportPath = path.join(outputDir, "accessibility-performance.json");
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + "\n");
    console.log("Quality audit summary: " + JSON.stringify(report.summary));
    console.log("Detailed report: " + reportPath);
    if (report.summary.critical > 0 || report.summary.serious > 0) {
      console.error("Critical or serious accessibility violations found; see the report artifact.");
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
