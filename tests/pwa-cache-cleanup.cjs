"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

(async () => {
  const handlers = {};
  const scope = "/first-aid-multitool/";
  const origin = "https://example.test";
  const oldKey = "A".repeat(23) + "==";
  const same = "pp-v11.1-first-aid-" + scope + "-" + oldKey;
  const previous = "pp-v11.0-first-aid-" + scope + "-" + oldKey;
  const sibling = "pp-v11.0-first-aid-/sibling/-" + oldKey;
  const child = "pp-v11.1-first-aid-" + scope + "-other/-" + oldKey;
  const unrelated = "pp-v11.1-first-aid-" + scope + "-photos";
  const legacy = "pp-v10.05";
  const legacyOther = "pp-v9.0";
  const legacyMixed = "pp-v9.1", legacyUnknown = "pp-v9.2", legacyQuery = "pp-v9.3", legacyNested = "pp-v9.4";
  const ownedLegacy = [legacy,legacyMixed,legacyUnknown,legacyQuery,legacyNested];
  const code = fs.readFileSync(process.env.TEST_WORKER || path.join(__dirname, "../sw.js"), "utf8");
  const cacheVersion = code.match(/var CACHE = "(pp-v\d+\.\d+)";/)[1];
  const current = cacheVersion + "-first-aid-" + scope + "-" +
    code.match(/const publicKey = "([^"]+)"/)[1].slice(-25);
  const names = new Set([same, previous, sibling, child, unrelated, legacy, legacyOther, legacyMixed, legacyUnknown, legacyQuery, legacyNested, current, "application-cache"]);
  let claimed = false;
  vm.runInNewContext(code, {
    URL,
    self: {
      location: { href: origin + scope + "sw.js" },
      addEventListener(name, callback) { handlers[name] = callback; },
      clients: { async claim() { claimed = true; } }
    },
    caches: {
      async keys() { return [...names]; },
      async delete(name) { return names.delete(name); },
      async open(name) { return {
        async match(url) {
          return ownedLegacy.includes(name) && String(url) === origin + scope + "index.html";
        },
        async keys() {
          const key=url=>({method:"GET",url});
          const owned=key(origin+scope+"index.html");
          if(name===legacyMixed)return [owned,key(origin+"/sibling/guide.html")];
          if(name===legacyUnknown)return [owned,key(origin+scope+"retired-legacy.html")];
          if(name===legacyQuery)return [owned,key(origin+scope+"guide.html?old=1")];
          if(name===legacyNested)return [owned,key(origin+scope+"lab/index.html"),key(origin+scope+"lab/bank/index.html")];
          return [owned,key(origin+scope+"guide.html"),key(origin+scope)];
        }
      }; }
    }
  });
  let activation;
  handlers.activate({ waitUntil(task) { activation = task; } });
  await activation;
  assert.ok(claimed);
  assert.deepEqual([...names].sort(), [sibling, child, unrelated, legacyOther, legacyMixed, legacyUnknown, legacyQuery, legacyNested, current, "application-cache"].sort());
  console.log("Prior signed caches for this scope removed; current/other-scope/unrelated caches retained.");
})().catch(error => { console.error(error); process.exitCode = 1; });
