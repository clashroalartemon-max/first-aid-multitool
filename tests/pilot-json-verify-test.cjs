#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict"),{report,prepareDraft,verifyReportJson,readinessItems,template,maxReportBytes}=require("../lab/pilot/pilot.js");
const choices=Object.fromEntries(readinessItems.map(([id])=>[id,"DECLARED_AVAILABLE"]));
const valid2=report("2",template("2")+"PRIVATE1,1,3,2,3,,,REAL\nPRIVATE2,0,4,,,,,REAL\nPRIVATE3,,,1,2,0,3,REAL\n","REAL");
const valid5=report("5",template("5")+"PRIVATE1,1,40,0,90,REAL\nPRIVATE2,0,90,1,20,REAL\nPRIVATE3,1,10,1,5,REAL\nPRIVATE4,0,90,0,90,REAL\nPRIVATE5,,,1,2,REAL\nPRIVATE6,1,60,,,REAL\n","REAL");
const draft=prepareDraft(valid5,"10","8",choices);
const verifies=(x)=>verifyReportJson(JSON.stringify(x));
for(const data of [valid2,valid5,draft,report("2",template("2"),"SYNTHETIC")]){
 const check=verifies(data);assert.equal(check.structural_consistency,true);
 assert.equal(check.provenance_verified,false);assert.equal(check.submission_ready,false);
 assert.ok(!JSON.stringify(check).includes("PRIVATE"));
}
assert.equal(verifies(draft).report_kind,"DRAFT");
assert.equal(verifies(draft).schema_variant,"DRAFT_1");
assert.equal(verifies(valid2).report_kind,"AGGREGATE");
assert.equal(verifies(valid2).schema_variant,"AGGREGATE_COVERAGE_2");
assert.equal(verifies(draft).aggregate_schema_variant,"AGGREGATE_COVERAGE_2");
assert.deepEqual(valid2.coverage,{pre_observed_pct_of_rows:66.67,post_observed_pct_of_rows:66.67,paired_pct_of_rows:33.33,all_pre_pct:16.67,all_post_pct:58.33,pre_only_pct:0,post_only_pct:50});
assert.deepEqual(valid5.coverage,{pre_observed_pct_of_rows:83.33,post_observed_pct_of_rows:83.33,paired_pct_of_rows:66.67,all_pre_pct:60,all_post_pct:60,pre_only_pct:100,post_only_pct:100});
// Compatibility with earlier small-cells aggregate/draft shapes, which had no coverage fields.
const prior={...valid2};delete prior.schema;delete prior.coverage;
assert.equal(verifies(prior).schema_variant,"AGGREGATE_SMALL_CELLS_1");
const priorDraft=prepareDraft(prior,"5","4",choices);
assert.equal(verifies(priorDraft).aggregate_schema_variant,"AGGREGATE_SMALL_CELLS_1");
// .8 historical shape: 10 full pairs but only one repeat. Legacy exports
// flagged only total paired sample; the verifier recomputes subgroup review.
const legacySource=report("2",template("2")+Array.from({length:10},(_,i)=>`L${i},1,4,1,4,${i===0?"1,4":","},SYNTHETIC\n`).join(""),"SYNTHETIC");
const legacy={...legacySource};delete legacy.schema;delete legacy.coverage;delete legacy.small_cell_fields;legacy.small_sample_warning=false;
const legacyCheck=verifies(legacy);
assert.equal(legacyCheck.schema_variant,"AGGREGATE_LEGACY_8_SHAPE");
assert.equal(legacyCheck.legacy_small_cell_warning_recomputed,true);
assert.equal(legacyCheck.small_cell_review_required,true);
assert.equal(legacyCheck.provenance_verified,false);
rejectsLegacyForged();
function rejectsLegacyForged(){
 assert.throws(()=>verifies({...legacy,small_sample_warning:true}));
 assert.throws(()=>verifies({...legacy,private:"x"}));
 assert.throws(()=>verifies({...prepareDraft(legacySource,"","",choices),aggregate:legacy}));
}
assert.equal(verifyReportJson("\ufeff"+JSON.stringify(valid5,null,2)).nomination,"5");
const rejects=(x,rx)=>assert.throws(()=>typeof x==="string"?verifyReportJson(x):verifies(x),rx);
for(const patch of [
 {provenance_verified:true},{external_approval_required:false},{paired:2},{pre_observed:5},{delta_pp:90},
 {pre_pct:101},{post_pct:"50"},{small_cell_fields:[]},{small_sample_warning:false},{secret:"PRIVATE-ROW"},
 {repeated:9999},{paired_repeated:2},{unequal_pair_totals:99},{data_state:"PAIRED_AVAILABLE",pre_only:99}
]) rejects({...valid2,...patch});
for(const patch of [{both_found:3},{pre_found_all:5},{pre_not_found_all:99},{pre_pct:50},{post_pct:0},{median_seconds_saved:.5},{median_seconds_saved:90},{changed:true}]){
 // valid5 has paired pre success 50%; choose a different forged pre percentage.
 if(patch.pre_pct===50) patch.pre_pct=25;
 rejects({...valid5,...patch});
}
rejects({...valid2,coverage:{...valid2.coverage,paired_pct_of_rows:99}});
rejects({...valid2,coverage:{...valid2.coverage,all_pre_pct:100}});
rejects({...valid5,coverage:{...valid5.coverage,pre_only_pct:0}});
rejects({...valid5,coverage:{...valid5.coverage,secret:"x"}});
rejects({...valid2,schema:"UNKNOWN"});
rejects({...draft,submission_ready:true});
rejects({...draft,provenance_verified:true});
rejects({...draft,declaration_count:6});
rejects({...draft,coordinator_counts:{...draft.coordinator_counts,started:1}});
rejects({...draft,declarations:draft.declarations.map((x,i)=>i?x:{...x,independently_verified:true})});
rejects({...draft,declarations:[...draft.declarations,draft.declarations[0]]});
rejects({...draft,aggregate:{...draft.aggregate,individual_records:["PRIVATE-ROW"]}});
rejects('{"nomination":"2","nomination":"5"}',/повторяющийся ключ/);
rejects('{"nomination":"2","nomina\\u0074ion":"5"}',/повторяющийся ключ/);
rejects('{"secret":"PRIVATE-ROW","secret":"x"}',/повторяющийся ключ/);
rejects('{"a":1,}',/Некорректный JSON/);
rejects("["+ "[".repeat(17)+"0"+"]".repeat(17)+"]",/сложная структура/);
rejects(" ".repeat(maxReportBytes+1),/128 КиБ/);
rejects('{"a":NaN}',/Некорректный JSON/);
rejects(JSON.stringify(valid2)+"{}");
rejects({...report("2",template("2"),"SYNTHETIC"),record_kind:"REAL"});
// Many binary paired outcomes verify exactly from their counts; test varied n and signs.
for(let n=1;n<=100;n++){
 let rows="";
 for(let i=0;i<n;i++){
  const a=(n+i*7)%3===0?1:0,b=(n*3+i*11)%5>1?1:0;
  rows+=`A${i},${a},${a?10+i%70:90},${b},${b?1+i%80:90},SYNTHETIC\n`;
 }
 assertsValid(report("5",template("5")+rows,"SYNTHETIC"));
}
for(let n=1;n<=100;n++){
 let rows="";
 for(let i=0;i<n;i++){
  const a=(i*7+n)%13+1,b=(i*13+n)%23+1;
  rows+=i%4===0?`M${i},${i%a},${a},,,,,SYNTHETIC\n`:i%4===1?`M${i},,,${i%b},${b},,,SYNTHETIC\n`:`M${i},${i%a},${a},${i%b},${b},,,SYNTHETIC\n`;
 }
 assertsValid(report("2",template("2")+rows,"SYNTHETIC"));
}
function assertsValid(data){assert.equal(verifies(data).structural_consistency,true);}
console.log("PASS strict aggregate/draft JSON structure verifier: valid schemas, 100 binary and 100 varied missingness/ratio datasets, corrupted denominators, provenance/approval flags, duplicate keys incl escaped alias, unsupported fields, bounds.");
