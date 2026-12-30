"use strict";
// Maintenance contract for the intentionally local copy of the teacher's
// pure strict JSON scanner. The learner does not load classroom modules.
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),crypto=require("node:crypto");
const root=path.resolve(process.argv[2]||path.join(__dirname,".."));
const learner=fs.readFileSync(path.join(root,"js/learner.js"),"utf8").replace(/\r\n/g,"\n");
const corePath=process.argv[3]||path.join(root,"js/classroom-core.js");
const core=fs.readFileSync(corePath,"utf8").replace(/\r\n/g,"\n");
function section(raw,end){const start=raw.indexOf("  function fitsUtf8("),stop=raw.indexOf("  function "+end+"(",start);assert.ok(start>=0&&stop>start,"strict scanner source boundary missing");return raw.slice(start,stop)}
const scanner=section(learner,"validAssignment");
const expected="bf59fbe6c26aa522efc8c188531f37fbedb4ba77efb02f4fe2b65364b2a539f2";
assert.equal(crypto.createHash("sha256").update(scanner).digest("hex"),expected,"teacher scanner audited source hash");
if(core.includes("  function fitsUtf8(")){
 assert.equal(scanner,section(core,"parseScenarioResult"),"teacher and learner strict parser must stay source-identical");
 console.log("PASS exact pure scanner source parity with teacher core");
}else{
 assert.equal(process.argv[3],undefined,"explicit teacher scanner source must be present");
 console.log("PASS audited pure scanner hash; this older teacher core has no strict scanner yet");
}
