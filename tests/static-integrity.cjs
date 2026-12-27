"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const failures = [];
const checked = new Set();

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if ([".git", "node_modules", "dist"].includes(entry.name)) return [];
      return walk(full);
    }
    return [full];
  });
}

function localTarget(raw, fromFile, context) {
  const value = raw.trim();
  if (!value || value.startsWith("#") || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(value)) return;
  if (value.startsWith("$" + "{")) return;
  let pathname = value.split("#", 1)[0].split("?", 1)[0];
  if (!pathname) return;
  try { pathname = decodeURIComponent(pathname); } catch {}
  const target = path.resolve(pathname.startsWith("/")
    ? root + pathname
    : path.dirname(fromFile) + path.sep + pathname);
  if (!target.startsWith(root + path.sep) && target !== root) {
    failures.push(context + ": путь выходит за пределы репозитория: " + raw);
    return;
  }
  checked.add(path.relative(root, target) || ".");
  if (!fs.existsSync(target)) failures.push(context + ": отсутствует " + raw);
}

const files = walk(root);
const htmlFiles = files.filter(file => file.endsWith(".html"));
for (const file of htmlFiles) {
  const source = fs.readFileSync(file, "utf8");
  if (!file.includes(path.sep + "archive" + path.sep)) {
    assert.match(source, /href="css\/atlas\.css(?:\?[^"]*)?"/, path.basename(file) + " must load the Atlas stylesheet");
    const nav = source.match(/<nav[^>]*id="main-nav"[^>]*>([\s\S]*?)<\/nav>/);
    assert.ok(nav, path.basename(file) + " must have a main navigation");
    const routes = [...nav[1].matchAll(/href="([^"]+\.html)"/g)].map(m => m[1]).sort();
    assert.deepEqual(routes, htmlFiles.filter(f => path.dirname(f) === root).map(f => path.basename(f)).sort(),
      path.basename(file) + " must link to every public page exactly once in the main menu");
    assert.match(source, /<link rel="canonical" href="https:\/\//i, path.relative(root, file) + ": canonical URL missing");
    assert.match(source, /<meta property="og:title" content="/i, path.relative(root, file) + ": Open Graph title missing");
    assert.match(source, /<meta property="og:description" content="/i, path.relative(root, file) + ": Open Graph description missing");
    assert.match(source, /<meta name="twitter:card" content="summary">/i, path.relative(root, file) + ": Twitter card metadata missing");
  }
  const attr = /\b(?:src|href|action|poster)\s*=\s*(["'])(.*?)\1/gi;
  let match;
  while ((match = attr.exec(source))) localTarget(match[2], file, path.relative(root, file));
}

const cssFiles = files.filter(file => file.endsWith(".css"));
for (const file of cssFiles) {
  const source = fs.readFileSync(file, "utf8");
  const urls = /url\(\s*(?:(["'])(.*?)\1|([^)]*?))\s*\)/gi;
  let match;
  while ((match = urls.exec(source))) localTarget(match[2] || match[3] || "", file, path.relative(root, file));
  const imports = /@import\s+(?:url\(\s*)?(["'])(.*?)\1/gi;
  while ((match = imports.exec(source))) localTarget(match[2], file, path.relative(root, file));
}

const swPath = path.join(root, "sw.js");
assert.ok(fs.existsSync(swPath), "sw.js должен существовать");
const sw = fs.readFileSync(swPath, "utf8");
const coreMatch = sw.match(/\bvar\s+CORE\s*=\s*\[([\s\S]*?)\];/);
assert.ok(coreMatch, "sw.js должен содержать статический массив CORE");
const precache = Array.from(coreMatch[1].matchAll(/["']([^"']+)["']/g), item => item[1]);
assert.ok(precache.length > 0, "список офлайн-кэша не должен быть пустым");
const duplicates = precache.filter((item, index) => precache.indexOf(item) !== index);
assert.deepEqual([...new Set(duplicates)], [], "в списке офлайн-кэша не должно быть дубликатов");
for (const asset of ["css/atlas.css", "css/fonts/serif-700.woff2", "css/fonts/text-400.woff2", "css/fonts/text-700.woff2"]) {
  assert.ok(precache.includes("./" + asset), asset + " must be available offline");
}
for (const entry of precache) localTarget(entry, swPath, "sw.js CORE");

const robotsPath = path.join(root, "robots.txt");
assert.ok(fs.existsSync(robotsPath), "robots.txt должен существовать");
const robots = fs.readFileSync(robotsPath, "utf8");
assert.ok(robots.includes("Sitemap: https://"), "robots.txt должен указывать абсолютный sitemap");

const sitemapPath = path.join(root, "sitemap.xml");
assert.ok(fs.existsSync(sitemapPath), "sitemap.xml должен существовать");
const sitemap = fs.readFileSync(sitemapPath, "utf8");
assert.ok(sitemap.includes("<urlset"), "sitemap.xml должен содержать urlset");
const sitemapUrls = sitemap.split("<loc>").slice(1).map(item => item.split("</loc>")[0]);
assert.ok(sitemapUrls.length >= 5, "sitemap должен содержать основные публичные страницы");
for (const url of sitemapUrls) {
  assert.ok(url.startsWith("https://"), "адреса sitemap должны быть абсолютными");
  const pathname = new URL(url).pathname.replace("/first-aid-multitool/", "");
  localTarget(pathname || "index.html", sitemapPath, "sitemap.xml");
}

const manifestPath = path.join(root, "manifest.webmanifest");
assert.ok(fs.existsSync(manifestPath), "manifest.webmanifest должен существовать");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
assert.ok(manifest.name && manifest.short_name && manifest.start_url && manifest.scope, "манифест должен содержать основные поля");
assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0, "манифест должен содержать иконки");
for (const icon of manifest.icons) localTarget(icon.src, manifestPath, "manifest.webmanifest");

if (failures.length) {
  console.error("Static integrity failed (" + failures.length + "):");
  failures.forEach(item => console.error(" - " + item));
  process.exitCode = 1;
} else {
  console.log("Static integrity passed: " + htmlFiles.length + " HTML pages, " +
    cssFiles.length + " stylesheets, " + precache.length + " precache entries, " +
    manifest.icons.length + " PWA icons. Checked " + checked.size + " local paths.");
}

// The joint project emblem is a single local footer component.
const extras = fs.readFileSync(path.join(root, "js/extras.js"), "utf8");
assert.match(extras, /function mountParaMark\(footer\)/);
assert.match(extras, /footer\.querySelector\("\.footer-para-mark"\)/);
assert.match(extras, /width="52" height="34" viewBox="0 0 300 192" aria-hidden="true" focusable="false"/);
assert.match(extras, /data-atlas-en="Para traces" data-atlas-zh="双足迹"/);
assert.ok(!/brand\.setAttribute\("data-atlas-(en|zh)"/.test(extras), "Translation must not replace the emblem SVG");

// Run the deterministic verification negatives in CI without fetching the public site.
require("node:child_process").execFileSync(process.execPath,
  [path.join(root, "tools/verify_public_release.cjs"), "--self-test"], {stdio: "inherit"});
