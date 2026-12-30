#!/usr/bin/env node
"use strict";

// Post-deployment verification, independent of browser cache and local build.
// The expected manifest blob AND the explicitly provided key fingerprint must
// come from trusted Git/release evidence, not from the live site's response.
// The built-in pin is retained solely for backwards-compatible legacy calls.
const assert = require("node:assert/strict");
const {createHash, createPublicKey, generateKeyPairSync, sign, verify} = require("node:crypto");

const SITE = "https://clashroalartemon-max.github.io/first-aid-multitool/";
const PIN = "MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEzFB6U+HA/Pw2zPD8Qt5OhDYX8FR3b3Jr109gyJnXm1CP0HGCXIYe3Mwx1vdjTZ7ELY8F0XcPislqtrQrVKmpMg==";
const ROUTES = [
  "", "index.html", "about.html", "alg.html", "faq.html", "feedback.html",
  "field.html", "glossary.html", "guide.html", "international.html", "learner.html",
  "memo.html", "method.html", "npa.html", "progress.html", "reference.html",
  "scenarios.html", "search.html", "special-conditions.html", "teachers.html",
  "tests.html", "tools.html", "sw.js", "manifest.webmanifest", "js/extras.js",
  "js/site-trust.js", "js/common.js", "css/main.css", "js/custom-assessment-teacher.js",
];

function gitBlob(bytes) {
  return createHash("sha1").update("blob " + bytes.length + "\0").update(bytes).digest("hex");
}
function sha256(bytes, encoding = "base64") {
  return createHash("sha256").update(bytes).digest(encoding);
}

async function readPublic(path) {
  const url = new URL(path, SITE);
  const response = await fetch(url, {
    redirect: "error", cache: "no-store",
    headers: {"Cache-Control": "no-cache", "Accept-Encoding": "identity"},
    signal: AbortSignal.timeout(15000),
  });
  if (response.status !== 200 || response.url !== url.href) {
    await response.body?.cancel();
    throw Error("HTTP " + response.status + " or unexpected URL");
  }
  const maxBytes = 8 * 1024 * 1024;
  if (Number(response.headers.get("content-length")) > maxBytes) {
    await response.body?.cancel();
    throw Error("Response exceeds verification limit");
  }
  if (!response.body) throw Error("Missing response body");
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw Error("Response exceeds verification limit");
      }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks, size);
}

function canonicalSpki(value) {
  if (typeof value !== "string" || value.length > 512 ||
      !/^[A-Za-z0-9+/]+={0,2}$/.test(value)) throw Error("Invalid manifest key encoding");
  const bytes = Buffer.from(value, "base64");
  if (bytes.toString("base64") !== value) throw Error("Invalid manifest key encoding");
  let key;
  try { key = createPublicKey({key: bytes,format:"der",type:"spki"}); }
  catch { throw Error("Invalid manifest key encoding"); }
  if (key.asymmetricKeyType !== "ec" || key.asymmetricKeyDetails?.namedCurve !== "prime256v1" ||
      !key.export({format:"der",type:"spki"}).equals(bytes)) throw Error("Invalid manifest key type/encoding");
  return {key, bytes};
}

function verifyManifest(bytes, expected, pin = PIN) {
  if (!/^[0-9a-f]{40}$/.test(expected.blob)) throw Error("Expected Git blob SHA-1 is required");
  if (!/^\d{4}\.\d{2}\.\d{2}\.\d+$/.test(expected.version)) throw Error("Expected release version is required");
  if (expected.pinSha256 !== undefined && !/^[0-9a-f]{64}$/i.test(expected.pinSha256))
    throw Error("Expected key SHA-256 must contain 64 hexadecimal characters");
  if (gitBlob(bytes) !== expected.blob) throw Error("Public release.json differs from expected Git blob");
  const record = JSON.parse(bytes.toString("utf8"));
  const payload = record.payload;
  const {key, bytes: spki} = canonicalSpki(record.key);
  // Never implicitly trust the public key embedded in the downloaded manifest.
  const pinned = expected.pinSha256 !== undefined ?
    sha256(spki, "hex") === expected.pinSha256.toLowerCase() : record.key === pin;
  if (!pinned || payload?.format !== "first-aid-release-1" ||
      payload?.site !== SITE || payload?.version !== expected.version ||
      !payload.files || Object.getPrototypeOf(payload.files) !== Object.prototype ||
      !payload.images || Object.getPrototypeOf(payload.images) !== Object.prototype) {
    throw Error("Manifest identity, version or release format does not match");
  }
  if (typeof record.signature !== "string") throw Error("Signature verification failed");
  const signature = Buffer.from(record.signature, "base64");
  if (signature.length !== 64 || signature.toString("base64") !== record.signature ||
      !verify("sha256", Buffer.from(JSON.stringify(payload)), {
    key,
    dsaEncoding: "ieee-p1363",
  }, signature)) throw Error("Signature verification failed");
  return payload;
}

function localizedRoutes(payload) {
  const paths = Object.keys(payload.files).filter(p => /^(en|zh)\//.test(p));
  const locales = {en: new Set(), zh: new Set()};
  for (const path of paths) {
    if (!/^(en|zh)\/(data|scenarios|tests)\/[A-Za-z0-9._/-]+\.json$/.test(path) ||
        path.split("/").some(part => !part || part === "." || part === "..")) {
      throw Error("Unexpected localized resource path: " + path);
    }
    const relative = path.slice(3);
    if (!Object.hasOwn(payload.files, relative)) throw Error("Missing signed Russian counterpart: " + relative);
    locales[path.slice(0, 2)].add(relative);
  }
  if (!locales.en.size || locales.en.size !== locales.zh.size ||
      [...locales.en].some(path => !locales.zh.has(path))) {
    throw Error("Signed English and Chinese resource sets differ or are empty");
  }
  return paths.sort();
}

async function verifyPublic({expected, pin = PIN, read = readPublic, routes = ROUTES, localized = false}) {
  const manifest = await read("release.json");
  const payload = verifyManifest(manifest, expected, pin);
  if (localized) routes = localizedRoutes(payload);
  const checks = new Array(routes.length);
  let next = 0;
  await Promise.all(Array.from({length: Math.min(4, routes.length)}, async () => {
    while (next < routes.length) {
      const i = next++;
      const route = routes[i];
      const path = route || "index.html";
      try {
        if (!Object.hasOwn(payload.files, path)) throw Error("Missing signed file entry");
        const bytes = await read(route);
        const actual = sha256(bytes);
        if (actual !== payload.files[path]) throw Error("SHA-256 mismatch");
        checks[i] = {path: route || "/", ok: true, bytes: bytes.length, sha256: actual};
      } catch (error) {
        checks[i] = {path: route || "/", ok: false, error: error.message};
      }
    }
  }));
  return {
    checkedAt: new Date().toISOString(), site: SITE, version: payload.version,
    manifestGitBlob: gitBlob(manifest), manifestSha256: sha256(manifest, "hex"),
    signedCoreFiles: Object.keys(payload.files).length,
    signedImages: Object.keys(payload.images).length, signatureVerified: true,
    keySha256: expected.pinSha256?.toLowerCase() ?? sha256(Buffer.from(pin,"base64"),"hex"),
    pinSource: expected.pinSha256 !== undefined ? "explicit-trusted-fingerprint" : "legacy-pinned-key",
    mode: localized ? "localized-data" : "route-sample",
    checked: checks.length, passed: checks.filter(x => x.ok).length, checks,
    note: "HTTP byte integrity only; not a browser UX, medical or physical-device acceptance test",
  };
}

async function selfTest() {
  const pair = generateKeyPairSync("ec", {namedCurve: "prime256v1"});
  const pin = pair.publicKey.export({format: "der", type: "spki"}).toString("base64");
  const bytes = Buffer.from("actual test body");
  const payload = {format: "first-aid-release-1", site: SITE, version: "2026.12.26.1",
    files: {"index.html": sha256(bytes), "data/test.json": sha256(bytes),
      "en/data/test.json": sha256(bytes), "zh/data/test.json": sha256(bytes)}, images: {}};
  const record = {key: pin, payload, signature: sign("sha256", Buffer.from(JSON.stringify(payload)),
    {key: pair.privateKey, dsaEncoding: "ieee-p1363"}).toString("base64")};
  const manifest = Buffer.from(JSON.stringify(record));
  const expected = {blob: gitBlob(manifest), version: payload.version};
  const read = async path => path === "release.json" ? manifest : bytes;
  assert.equal((await verifyPublic({expected,pin,read,routes:["","index.html"]})).passed, 2);
  assert.throws(() => verifyManifest(manifest, {...expected,blob:"0".repeat(40)}, pin), /Git blob/);
  assert.throws(() => verifyManifest(manifest, {...expected,version:"2026.12.26.2"}, pin), /identity/);
  assert.throws(() => verifyManifest(manifest, expected, PIN), /identity/);
  const altered = Buffer.from(JSON.stringify({...record,payload:{...payload,files:{"index.html":"x"}}}));
  assert.throws(() => verifyManifest(altered,{...expected,blob:gitBlob(altered)},pin), /Signature/);
  assert.equal((await verifyPublic({expected,pin,read,routes:["missing.html"]})).passed,0);
  let result = await verifyPublic({expected,pin,routes:[""],read:async p=>p==="release.json"?manifest:Buffer.from("altered")});
  assert.equal(result.checks[0].error,"SHA-256 mismatch");
  result = await verifyPublic({expected,pin,routes:[""],read:async p=>{if(p==="release.json")return manifest;throw Error("HTTP 404");}});
  assert.equal(result.checks[0].error,"HTTP 404");
  assert.deepEqual(localizedRoutes(payload), ["en/data/test.json", "zh/data/test.json"]);
  result = await verifyPublic({expected,pin,read,localized:true});
  assert.equal(result.mode,"localized-data");
  assert.equal(result.checked,2); assert.equal(result.passed,2);
  // Reproduce a release with a valid signed manifest but a damaged Chinese
  // resource: route sampling remains green; the new localized gate fails.
  const corruptLocal = async p => p === "release.json" ? manifest :
    p === "zh/data/test.json" ? Buffer.from("altered") : bytes;
  assert.equal((await verifyPublic({expected,pin,read:corruptLocal,routes:["","index.html"]})).passed,2);
  result = await verifyPublic({expected,pin,read:corruptLocal,localized:true});
  assert.equal(result.passed,1); assert.equal(result.checks[1].error,"SHA-256 mismatch");
  assert.throws(() => localizedRoutes({files:{"data/test.json":"x","en/data/test.json":"x"}}), /sets differ/);
  assert.throws(() => localizedRoutes({files:{"en/data/../test.json":"x"}}), /Unexpected localized/);
  assert.throws(() => localizedRoutes({files:{"en/data/test.json":"x","zh/data/test.json":"x"}}), /Russian counterpart/);
  const fingerprint = sha256(Buffer.from(pin,"base64"),"hex");
  const explicit = {...expected,pinSha256:fingerprint};
  assert.equal((await verifyPublic({expected:explicit,read,routes:["","index.html"]})).passed,2);
  const resultPinned = await verifyPublic({expected:explicit,read,routes:[""]});
  assert.equal(resultPinned.pinSource,"explicit-trusted-fingerprint");
  assert.equal(resultPinned.keySha256,fingerprint);
  assert.throws(()=>verifyManifest(manifest,{...expected,pinSha256:"0".repeat(64)}),/identity/);
  assert.throws(()=>verifyManifest(manifest,{...expected,pinSha256:"x"}),/64 hexadecimal/);
  assert.equal(verifyManifest(manifest,{...explicit,pinSha256:fingerprint.toUpperCase()}).version,payload.version);
  const roguePair=generateKeyPairSync("ec",{namedCurve:"prime256v1"});
  const roguePin=roguePair.publicKey.export({format:"der",type:"spki"}).toString("base64");
  const rogueManifest=Buffer.from(JSON.stringify({...record,key:roguePin,signature:sign("sha256",
    Buffer.from(JSON.stringify(payload)),{key:roguePair.privateKey,dsaEncoding:"ieee-p1363"}).toString("base64")}));
  assert.throws(()=>verifyManifest(rogueManifest,{...explicit,blob:gitBlob(rogueManifest)}),/identity/);
  const malformed=Buffer.from(JSON.stringify({...record,key:pin+"="}));
  assert.throws(()=>verifyManifest(malformed,{...explicit,blob:gitBlob(malformed)}),/key encoding/);
  const rsaPair=generateKeyPairSync("rsa",{modulusLength:2048});
  const rsaPin=rsaPair.publicKey.export({format:"der",type:"spki"});
  const wrongType=Buffer.from(JSON.stringify({...record,key:rsaPin.toString("base64")}));
  assert.throws(()=>verifyManifest(wrongType,{...expected,blob:gitBlob(wrongType),pinSha256:sha256(rsaPin,"hex")}),/key type/);
  assert.deepEqual(parseArguments(["--localized","--pin-sha256",fingerprint,expected.blob,expected.version]),{localized:true,expected:explicit});
  assert.deepEqual(parseArguments([expected.blob,expected.version]),{localized:false,expected});
  assert.throws(()=>parseArguments(["--pin-sha256","x",expected.blob,expected.version]),/64 hexadecimal/);
  assert.throws(()=>parseArguments(["--pin-sha256",fingerprint,"--pin-sha256",fingerprint,expected.blob,expected.version]),/Usage/);
  assert.throws(()=>parseArguments(["--bad",expected.blob,expected.version]),/Usage/);
  console.log("Post-deployment verifier scenarios passed: signed manifest/route/localized gates, rotated key, rogue key, malformed key, argument validation and legacy compatibility");
}

function parseArguments(args) {
  const usage="Usage: node tools/verify_public_release.cjs [--localized] [--pin-sha256 <trusted SPKI SHA-256>] <release.json Git blob SHA-1> <expected version>";
  let localized=false, pinSha256;
  const positional=[];
  for(let i=0;i<args.length;i++) {
    const arg=args[i];
    if(arg==="--localized"&&!localized) localized=true;
    else if(arg==="--pin-sha256"&&pinSha256===undefined) {
      pinSha256=args[++i];
      if(typeof pinSha256!=="string"||!/^[0-9a-f]{64}$/i.test(pinSha256))
        throw Error("Expected key SHA-256 must contain 64 hexadecimal characters");
      pinSha256=pinSha256.toLowerCase();
    } else if(arg.startsWith("--")) throw Error(usage);
    else positional.push(arg);
  }
  if(positional.length!==2||!/^[0-9a-f]{40}$/.test(positional[0])||!/^\d{4}\.\d{2}\.\d{2}\.\d+$/.test(positional[1])) throw Error(usage);
  const expected={blob:positional[0],version:positional[1]};
  if(pinSha256!==undefined) expected.pinSha256=pinSha256;
  return {expected,localized};
}

async function main(args) {
  if (args.length === 1 && args[0] === "--self-test") return selfTest();
  const {expected,localized} = parseArguments(args);
  const result = await verifyPublic({expected,localized});
  console.log(JSON.stringify(result,null,2));
  if (result.passed !== result.checked) process.exitCode = 1;
}
module.exports = Object.freeze({verifyManifest, readPublic, gitBlob, sha256});
if (require.main === module) main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
