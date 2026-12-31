"use strict";
// This small online-only entry must stay reachable from every old worker.
// Only generate its comparison data from the signed release in this checkout.
const fs = require("node:fs");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");
const read = file => fs.readFileSync(file, "utf8");
const hash = (file, type = "sha256") => crypto.createHash(type).update(fs.readFileSync(file)).digest("base64");
module.exports = function updateEntry(write = false) {
  const {key,payload} = JSON.parse(read("release.json"));
  const sw = read("sw.js");
  const core = JSON.parse(sw.match(/var CORE = (\[[\s\S]*?\]);/)[1]);
  const prefix = sw.match(/var CACHE = "(pp-v\d+\.\d+)";/)[1];
  assert.ok(!core.some(p => p.startsWith("./update/")));
  const paths = core.filter(p => p !== "./").map(p => p.slice(2)).concat("sw.js");
  assert.equal(payload.files["index.html"], hash("index.html"));
  // The worker verifies batches of sixteen. Probe the first item of a later
  // batch to show progress without opening or writing to Cache Storage.
  const target = {
    version:payload.version, manifest:hash("release.json"), index:payload.files["index.html"],
    prefix, keyTag:key.slice(-25), samples:paths.filter((_,i) => i % 32 === 0)
  };
  const expected = JSON.stringify(target, null, 2) + "\n";
  const html = read("update/index.html").replace(/<(?:script|link)\b[^>]*>/gi, tag => {
    const file = tag.match(/(?:href|src)="(style\.css|run\.js)(?:\?[^"]*)?"/)[1];
    const rev = hash("update/" + file).replace(/[^a-zA-Z0-9]/g,"").slice(0,14);
    return tag.replace(/ integrity="[^"]*"/g,"").replace(/((?:href|src)=")[^"]+"/,"$1" + file + "?v=" + rev + '"')
      .replace(/>$/, ' integrity="sha384-' + hash("update/" + file,"sha384") + '">');
  });
  if (write) {
    fs.writeFileSync("update/target.json", expected);
    fs.writeFileSync("update/index.html", html);
  }
  assert.equal(read("update/target.json"), expected, "Outdated online update target");
  assert.equal(read("update/index.html"), html, "Outdated update entry integrity");
};
