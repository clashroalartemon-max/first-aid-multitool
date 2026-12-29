"use strict";
const assert=require("node:assert/strict");const{chromium}=require("playwright");
const K="pp-field-check-20261225",base=(process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173").replace(/\/$/,"");
assert.ok(["localhost","127.0.0.1","[::1]"].includes(new URL(base).hostname));
(async()=>{const browser=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});try{
 for(const lang of ["ru","en","zh"]){
 const ctx=await browser.newContext({serviceWorkers:"block"});await ctx.addInitScript(lang=>localStorage.setItem("pp-lang",lang),lang);
 const p=await ctx.newPage(),q=await ctx.newPage(),seed=await ctx.newPage();await seed.goto(base+"/field.html");const original='{"memo":true}';
 await seed.evaluate(({K,original})=>localStorage.setItem(K,original),{K,original});
 await Promise.all([p,q].map(page=>page.goto(base+"/field.html")));
 const controls=page=>page.locator("#field-list input"),raw=page=>page.evaluate(K=>localStorage.getItem(K),K);
 await p.evaluate(()=>{navigator.locks.request=()=>Promise.reject(new DOMException("Synthetic lock refusal","SecurityError"));});
 await q.evaluate(()=>{navigator.locks.request=()=>{throw new DOMException("Synthetic synchronous lock refusal","SecurityError");};});
 await Promise.all([controls(p).nth(0).check(),controls(q).nth(1).check()]);
 await Promise.all([p,q].map(page=>page.locator("#field-storage-warning").waitFor()));
 assert.equal(await raw(p),original);assert.equal(await raw(q),original);assert.ok(await controls(p).nth(0).isChecked());assert.ok(await controls(q).nth(1).isChecked());assert.ok(await controls(p).nth(7).isChecked());
 assert.ok(await p.locator("#field-storage-warning").isVisible());assert.ok(await q.locator("#field-storage-warning").isVisible());
 await p.locator("#field-reset").click();await p.waitForFunction(()=>document.querySelectorAll("#field-list input:checked").length===0);
 assert.equal(await raw(p),original);assert.ok(await p.locator("#field-storage-warning").isVisible());
 console.log(lang+" rejected async/sync lock leaves durable original, local marks and reset warning PASS");
 // A subsequent real acknowledged reset in a fresh tab is permitted.
 await p.reload();await controls(p).first().waitFor();await p.locator("#field-reset").click();await p.waitForFunction(K=>localStorage.getItem(K)===null,K);assert.ok(await p.locator("#field-storage-warning").isHidden());
 console.log(lang+" real lock reset succeeds, no false permanent denial PASS");
 await ctx.close();
 }
 // Web Locks absent: sequential fallback is still usable, with optimistic raw check.
 const ctx=await browser.newContext({serviceWorkers:"block"});await ctx.addInitScript(()=>Object.defineProperty(navigator,"locks",{value:undefined}));const p=await ctx.newPage(),q=await ctx.newPage();await Promise.all([p,q].map(page=>page.goto(base+"/field.html")));
 await p.locator("#field-list input").nth(0).check();await q.locator("#field-list input").nth(1).check();assert.deepEqual(JSON.parse(await p.evaluate(K=>localStorage.getItem(K),K)),{home:true,alg:true});
 console.log("Web Locks genuinely absent: sequential fallback PASS (not atomic concurrency guarantee)");await ctx.close();
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1;});
