"use strict";
const assert=require("node:assert/strict");
const {report,preparePublicReview,verifyReportJson,template}=require("../lab/pilot/pilot.js");
const r2=(rows)=>report("2",template("2")+rows.map((body,i)=>`SECRET${i},${body},SYNTHETIC\n`).join(""),"SYNTHETIC");
const r5=(rows)=>report("5",template("5")+rows.map((body,i)=>`SECRET${i},${body},SYNTHETIC\n`).join(""),"SYNTHETIC");
const rep=(n,row)=>Array.from({length:n},()=>row);
const same="1,2,1,2,,";
const improve="0,2,1,2,,";
const worsen="1,2,0,2,,";
const expectedKeys=["schema","scope","nomination","record_kind","provenance_verified","submission_ready","anonymity_verified","distribution_approved","manual_disclosure_review_required","repeated_release_risk","sample_band"].sort();
function publicReport(d,band){
 const p=preparePublicReview(d), text=JSON.stringify(p);
 assert.deepEqual(Object.keys(p).sort(),expectedKeys);
 assert.equal(p.sample_band,band);assert.equal(p.record_kind,"SYNTHETIC");
 assert.equal(p.anonymity_verified,false);assert.equal(p.distribution_approved,false);assert.equal(p.submission_ready,false);
 assert.equal(p.provenance_verified,false);assert.equal(p.manual_disclosure_review_required,true);assert.equal(p.repeated_release_risk,true);
 assert.ok(!text.includes("SECRET"));assert.ok(!Object.values(p).some(v=>typeof v==="number"));
 assert.throws(()=>verifyReportJson(text),/Структура агрегатов/);
 assert.ok(!Object.keys(p).some(k=>/date|mean|pct|count|seconds|median|code|delta|declaration/i.test(k)));
 return p;
}
for(const n of [0,1,4,5,9]) publicReport(r2(rep(n,same)),null);
for(const n of [10,11,48,49]) publicReport(r2(rep(n,same)),"10–49");
for(const n of [50,51,199]) publicReport(r2(rep(n,same)),"50–199");
for(const n of [200,201]) publicReport(r2(rep(n,same)),"200+");
// Exact small complements not always represented in internal small-cell flags.
let d=r2([...rep(11,"1,2,1,2,1,2"),same]);
assert.deepEqual(d.small_cell_fields,[]);publicReport(d,null);
d=r2([...rep(11,"1,2,2,4,,"),same]);
assert.deepEqual(d.small_cell_fields,[]);publicReport(d,null);
publicReport(r2([...rep(9,improve),worsen]),null);
publicReport(r2([...rep(10,same),"1,2,,,,"]),null);
publicReport(r5([...rep(11,"1,10,1,20"),"0,90,0,90"]),null);
publicReport(r5([...rep(10,"1,10,1,20"),...rep(5,"0,90,0,90")]),"10–49");
publicReport(r5([...rep(10,"1,10,1,20"),...rep(5,"1,10,0,90"),...rep(5,"0,90,1,20")]),"10–49");
// Repeated or adjacent reports within a band carry no metrics or new exact
// counts. Crossing a band still carries differencing risk: always flagged.
assert.deepEqual(publicReport(r2(rep(20,same)),"10–49"),publicReport(r2([...rep(10,same),...rep(11,improve)]),"10–49"));
assert.deepEqual(publicReport(r2([...rep(19,same),worsen]),null),publicReport(r2([...rep(19,same),...rep(2,worsen)]),null));
assert.throws(()=>preparePublicReview({...r2(rep(10,same)),enrolled:11}),/Показатели агрегатов/);
console.log("PASS public-review: separate lossy schema, exact counts absent, complementary cells suppressed including unflagged internal complements, repeated/adjacent reports, no verification/approval claim.");
