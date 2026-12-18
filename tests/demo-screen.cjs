"use strict";
const fs = require("node:fs");
const path = require("node:path");

// Only synthetic fixtures in the isolated browser profiles of these tests.
module.exports = page => async (name, selector) => {
  const dir = path.join(process.env.SMOKE_ARTIFACT_DIR || "artifacts/browser-smoke", "demo");
  fs.mkdirSync(dir, {recursive:true});
  await page.locator(selector).first().evaluate(async el => {
    await document.fonts.ready;
    el.scrollIntoView({block:"center", behavior:"instant"});
  });
  await page.screenshot({path:path.join(dir,name+".png"), animations:"disabled"});
};
