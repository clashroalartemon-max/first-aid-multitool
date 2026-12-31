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
// Primary navigation is intentionally compact. Supplementary modules are explicitly
// enumerated, classified and tested through their actual teacher-cabinet entry links.
const primary = ["about.html","alg.html","faq.html","feedback.html","field.html","glossary.html","guide.html","index.html","international.html","learner.html","memo.html","method.html","npa.html","progress.html","reference.html","scenarios.html","search.html","special-conditions.html","teachers.html","tests.html","tools.html"].sort();
const supplementStyles = new Map([
  ["bank-review.html","css/bank-review.css"],
  ["plan2-classroom.html","css/plan2-classroom.css"],
  ["plan2-practice.html","css/plan2-relay.css"],
  ["plan2-projector.html","css/plan2-classroom.css"],
  ["plan2-readiness.html","css/plan2-readiness.css"],
  ["plan2-relay.html","css/plan2-relay.css"]
]);
if (fs.existsSync(path.join(root,"bank-workshop.html"))) supplementStyles.set("bank-workshop.html","css/bank-workshop.css");
supplementStyles.set("plan2-study.html","css/plan2-study.css");
const rootPages=htmlFiles.filter(f=>path.dirname(f)===root).map(f=>path.basename(f)).sort();
assert.deepEqual(rootPages,[...primary,...supplementStyles.keys()].sort(),"Every public root page must be explicitly classified");
const releasePages = ["bank-review.html", "plan2-classroom.html", "plan2-practice.html", "plan2-relay.html", "plan2-readiness.html"];
if (supplementStyles.has("bank-workshop.html")) releasePages.push("bank-workshop.html");
releasePages.push("plan2-study.html");
const teacher=fs.readFileSync(path.join(root,"teachers.html"),"utf8");
const cabinet=teacher.match(/<section[^>]*id="plan2-modules"[^>]*>([\s\S]*?)<\/section>/);
assert.ok(cabinet,"Teacher cabinet must expose supplementary module entry points");
for (const name of releasePages) {
  const refs=[...cabinet[1].matchAll(/<a\b[^>]*href="([^"?#]+)(?:[^" ]*)"/g)].map(m=>m[1]);
  assert.equal(refs.filter(r=>r===name).length,1,name+" must be linked exactly once from the teacher module section");
}
const graph=new Map();
for (const name of rootPages) {
  const source=fs.readFileSync(path.join(root,name),"utf8");
  graph.set(name,[...source.matchAll(/<a\b[^>]*href="([^"?#]+)(?:[^" ]*)"/g)].map(m=>m[1]).filter(x=>rootPages.includes(x)));
}
const seen=new Set(["teachers.html"]), frontier=["teachers.html"];
while(frontier.length) for(const name of graph.get(frontier.shift())) if(!seen.has(name)){seen.add(name);frontier.push(name);}
assert.ok(graph.get("plan2-classroom.html").includes("plan2-projector.html"),"Projector must be reachable directly from the classroom page");
for(const name of supplementStyles.keys()) assert.ok(seen.has(name),name+" not reachable through local cabinet links");
const crypto=require("node:crypto");
let sriChecks=0;
function precacheLab(file){return fs.readFileSync(path.join(root,'sw.js'),'utf8').includes('"./'+path.relative(root,file).split(path.sep).join('/')+'"')}
function strictSecurity(source,page) {
  assert.ok(source.includes('id="site-trust"'),page+": trust controls missing");
  const csp=source.match(/<meta[^>]*http-equiv="Content-Security-Policy"[^>]*content="([^"]+)"/i);
  assert.ok(csp,page+": CSP missing");
  for(const policy of ["default-src 'self'","connect-src 'self'","object-src 'none'","frame-src 'none'","form-action 'none'","base-uri 'none'","script-src 'self'","script-src-attr 'none'"]) assert.ok(csp[1].split(";").some(x=>x.trim()===policy),page+": required CSP "+policy);
  for(const tag of source.matchAll(/<(script|link)\b[^>]*>/gi)) {
    const kind=tag[1].toLowerCase(), text=tag[0];if(kind==="link"&&!text.includes('rel="stylesheet"'))continue;
    const asset=text.match(/\b(?:src|href)="([^"?]+)(?:[^" ]*)"/),sri=text.match(/\bintegrity="sha384-([A-Za-z0-9+/=]+)"/);
    assert.ok(asset&&sri,page+": local script/style SRI required "+text);
    assert.ok(/^[a-z0-9._/-]+$/.test(asset[1])&&!asset[1].includes("..")&&!asset[1].startsWith("/"),page+": nonlocal asset "+asset[1]);
    const hash=crypto.createHash("sha384").update(fs.readFileSync(path.join(root,asset[1]))).digest("base64");
    assert.equal(sri[1],hash,page+": mismatched SRI "+asset[1]);sriChecks++;
  }
  assert.ok(!/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/i.test(source),page+": inline script prohibited");
}
for (const file of htmlFiles) {
  const source = fs.readFileSync(file, "utf8");
  if (file === path.join(root,"intro","index.html")) {
    assert.ok(precacheLab(file), "Scene picker must be available offline");
    const policy = source.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1];
    for (const directive of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "connect-src 'self'",
      "worker-src 'self'", "base-uri 'none'", "frame-src 'none'", "form-action 'none'", "object-src 'none'", "script-src-attr 'none'"])
      assert.ok(policy?.split(";").map(x=>x.trim()).includes(directive), directive);
    assert.ok(!/unsafe-(?:inline|eval)|<script\b(?![^>]*\bsrc=)|\son\w+=/i.test(source));
    const tags=[...source.matchAll(/<(?:script|link)\b[^>]*>/gi)].map(m=>m[0]);
    assert.equal(tags.length,4);
    for(const name of ["motion.js","gallery.js","motion.css","gallery.css"]) {
      const target=path.join(root,"intro",name);
      assert.ok(precacheLab(target), name + " missing from offline gallery");
      const digest = crypto.createHash("sha384").update(fs.readFileSync(target)).digest("base64");
      assert.ok(tags.some(tag=>tag.includes('="' + name + '?v=') && tag.includes('integrity="sha384-' + digest + '"')));
    }
  } else if (file === path.join(root,"update","index.html")) {
    // The standalone updater must work even when navigation and all ordinary
    // app assets are served by a prior offline release.
    const policy = source.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1];
    for (const directive of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "connect-src 'self'",
      "worker-src 'self'", "base-uri 'none'", "frame-src 'none'", "form-action 'none'", "object-src 'none'", "script-src-attr 'none'"])
      assert.ok(policy?.split(";").map(x=>x.trim()).includes(directive), directive);
    assert.ok(!/unsafe-(?:inline|eval)|<script\b(?![^>]*\bsrc=)|\son\w+=/i.test(source));
    const tags = [...source.matchAll(/<(?:script|link)\b[^>]*>/gi)].map(m=>m[0]);
    assert.equal(tags.length,2);
    for(const name of ["run.js","style.css"]) {
      const digest = crypto.createHash("sha384").update(fs.readFileSync(path.join(root,"update",name))).digest("base64");
      assert.ok(tags.some(tag=>tag.includes('="' + name + '?v=') && tag.includes('integrity="sha384-' + digest + '"')));
    }
    const updater=fs.readFileSync(path.join(root,"update","run.js"),"utf8");
    assert.doesNotMatch(updater,/localStorage|sessionStorage|indexedDB|\.unregister\s*\(|caches\.(?:delete|open)\s*\(/);
    assert.doesNotMatch(fs.readFileSync(path.join(root,"sw.js"),"utf8"),/"\.\/update\//);
  } else if(file.startsWith(path.join(root,'lab')+path.sep)){
    assert.ok(precacheLab(file),file+" missing from lab core");
    assert.ok(source.includes('Content-Security-Policy')&&(source.includes("script-src 'self'")||(!source.includes("<script")&&source.includes("default-src 'none'")&&!source.includes("script-src"))),file);
    // Only the room's exact, non-executable import-map JSON may be inline.
    // It pins the two transitive ESM imports; an arbitrary inline script
    // or wildcard CSP exception is not allowed.
    const isRoom=path.relative(root,file).split(path.sep).join('/')==="lab/room/index.html";
    const mapTags=[...source.matchAll(/<script type="importmap">([^<]+)<\/script>/g)];
    if(isRoom){
      assert.equal(mapTags.length,1,"Room dependency integrity map required");
      const raw=mapTags[0][1], parsed=JSON.parse(raw);
      const deps=["three.module.js","three.core.js"];
      const expected={integrity:Object.fromEntries(deps.map(name=>{
        const p=path.join(path.dirname(file),name);
        assert.ok(precacheLab(p),name+" missing from lab CORE");
        return ["./"+name,"sha384-"+crypto.createHash("sha384").update(fs.readFileSync(p)).digest("base64")];
      }))};
      assert.deepEqual(parsed,expected,"Only the two concrete dependency hashes are allowed");
      assert.equal(raw,JSON.stringify(expected),"Import-map exact bytes required");
      const sha="sha256-"+crypto.createHash("sha256").update(raw).digest("base64");
      const csp=source.match(/<meta[^>]*http-equiv="Content-Security-Policy"[^>]*content="([^"]+)"/i)[1];
      assert.ok(csp.split(";").some(x=>x.trim()==="script-src 'self' '"+sha+"'"),"Only exact import-map CSP hash allowed");
      assert.ok(!csp.includes("'unsafe-inline'")&&!csp.includes("'unsafe-eval'"),"No CSP weakening");
    }else assert.equal(mapTags.length,0,"No other inline import maps");
    if(path.relative(root,file).split(path.sep).join('/')==="lab/speech/index.html"){
      const library=path.join(root,"lab/speech/vosk.js"),loader=fs.readFileSync(path.join(root,"lab/speech/speech.js"),"utf8");
      assert.ok(precacheLab(library),"Vosk library missing from signed CORE");
      const expected="sha384-"+crypto.createHash("sha384").update(fs.readFileSync(library)).digest("base64");
      assert.equal(loader.match(/script\.integrity='(sha384-[A-Za-z0-9+/=]+)'/)?.[1],expected,"Dynamically loaded speech library requires matching SRI");
      assert.match(loader,/script\.integrity='[^']+';\s*script\.src='vosk\.js';[\s\S]*?document\.head\.append\(script\)/,"Set speech library integrity before src and append");
      const worker=fs.readFileSync(path.join(root,"lab/speech/worker.js"),"utf8");
      const digests=JSON.parse(worker.match(/const digests=(\[[^\n]+\]);/)?.[1]);
      assert.equal(digests.length,12);
      for(let i=0;i<digests.length;i++){
        const segment=path.join(root,"lab/speech/ru022-"+String(i).padStart(2,"0")+".bin");
        assert.equal(digests[i],crypto.createHash("sha256").update(fs.readFileSync(segment)).digest("base64"),"Speech model segment SHA-256 mismatch");
      }
    }
    for(const m of source.matchAll(/<(script|link)\b[^>]*>/gi)){
      const tag=m[0]; if(m[1]==='link'&&!tag.includes('stylesheet'))continue;
      if(isRoom && tag==='<script type="importmap">')continue;
      const asset=tag.match(/(?:href|src)="([^"?]+)/)[1];
      const p=path.resolve(path.dirname(file),asset);
      assert.ok(p.startsWith(path.join(root,'lab')+path.sep)&&precacheLab(p),asset);
      assert.ok(tag.includes('sha384-'+crypto.createHash('sha384').update(fs.readFileSync(p)).digest('base64')),asset);
    }
  } else if (!file.includes(path.sep + "archive" + path.sep)) {
    const page=path.basename(file);
    if(supplementStyles.has(page)) {
      assert.ok(source.includes('href="'+supplementStyles.get(page)),page+" must load its own approved module stylesheet");
      assert.ok(!/<nav[^>]*id="main-nav"/.test(source),page+" must not duplicate the main menu in a focused supplementary module");
      if(page!=="plan2-readiness.html") {
        assert.match(source,/src="js\/plan2-entry-gate\.js(?:[?"])/,page+" must retain the signed entry gate");
        assert.match(source,/id="plan2-release-gate"/,page+" signed gate status missing");
        assert.match(source,/<main[^>]*data-plan2-protected[^>]*hidden[^>]*inert/,page+" must start with protected controls hidden and inert");
      } else {
        assert.match(source,/src="js\/plan2-readiness\.js(?:[?"])/,page+" requires signed cache verification module");
      }
    } else {
      assert.match(source, /href="css\/atlas\.css(?:\?[^"]*)?"/, page + " must load the Atlas stylesheet");
      const nav=source.match(/<nav[^>]*id="main-nav"[^>]*>([\s\S]*?)<\/nav>/);
      assert.ok(nav,page+" must have a main navigation");
      const routes=[...nav[1].matchAll(/href="([^"]+\.html)"/g)].map(m=>m[1]).sort();
      assert.deepEqual(routes,primary,page+" must link to every primary page exactly once in the main menu");
    }
    const canonical=source.match(/<link rel="canonical" href="([^"]+)"/i);
    assert.ok(canonical,page+": canonical URL missing");
    assert.equal(canonical[1],"https://clashroalartemon-max.github.io/first-aid-multitool/"+(page==="index.html"?"":page),page+": canonical URL mismatch");
    assert.match(source, /<meta property="og:title" content="[^"]+"/i, page + ": Open Graph title missing");
    assert.match(source, /<meta property="og:description" content="[^"]+"/i, page + ": Open Graph description missing");
    assert.match(source, /<meta name="twitter:card" content="summary">/i, page + ": Twitter card metadata missing");
    strictSecurity(source,page);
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
for(const page of rootPages) assert.ok(precache.includes("./"+page),page+" missing from signed CORE list");
for (const asset of ["css/plan2-study.css","js/plan2-study.js","js/plan2-study-access.js"]) assert.ok(precache.includes("./"+asset),asset+" must be present in the new unsigned CORE for later signature");
console.log("Navigation contract: "+primary.length+" primary pages, "+supplementStyles.size+" cabinet modules; "+sriChecks+" root script/style hashes verified.");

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
