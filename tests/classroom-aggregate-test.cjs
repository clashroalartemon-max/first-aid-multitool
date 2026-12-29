#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const {pairedAggregate}=require("../js/classroom-analytics.js");
const context={window:{},globalThis:{},Number,Date,Object,Array,String,Math,JSON,RegExp,Error};
vm.runInNewContext(fs.readFileSync("js/classroom-core.js","utf8"),context);
const core=context.window.PP_CLASSROOM_CORE;
const receipt=(file,stage,score,total)=>({file,stage,score,total,percent:Math.round(100*score/total),title:"private-fixture",completedAt:1797200000000});
const session={date:"private-date",group:"private-group",title:"private-title",students:[
{code:"SECRET1",preTest:0,postTest:0},
{code:"SECRET2",preTest:100,postTest:null},
{code:"SECRET3",preTest:null,postTest:20},
{code:"SECRET4",preTest:null,postTest:null},
{code:"SECRET5",preTest:100,postTest:null,quizResults:[receipt("test-01-obiazannosti.json","pre",1,10),receipt("test-03-slr-and.json","post",5,10)]},
{code:"SECRET6",preTest:90,postTest:100,quizResults:[receipt("test-01-obiazannosti.json","pre",0,10),receipt("test-01-obiazannosti.json","post",10,10)]}
]};
let r=pairedAggregate(session,core);
assert.deepEqual([r.enrolled,r.pre_observed,r.post_observed,r.paired,r.incomplete,r.pre_only,r.post_only,r.neither],[6,4,4,3,3,1,1,1]);
assert.deepEqual([r.pre_pct,r.post_pct,r.delta_pp],[3.33,50,46.67]);
assert.deepEqual([r.paired_imported_both,r.paired_manual_or_mixed,r.imported_pairs_with_different_test_sets],[2,1,1]);
assert.ok(!JSON.stringify(r).includes("SECRET")&&!JSON.stringify(r).includes("private-"));
assert.equal(r.provenance_verified,false);assert.equal(r.small_sample_warning,true);assert.equal(r.external_approval_required,true);
r=pairedAggregate({students:[{code:"SECRET1",preTest:0,postTest:null},{code:"SECRET2",preTest:null,postTest:0}]},core);
assert.deepEqual([r.pre_pct,r.post_pct,r.delta_pp,r.data_state],[null,null,null,"NO_COMPLETE_PAIRS"]);
r=pairedAggregate({students:[{code:"SECRET1",preTest:0,postTest:0}]},core);
assert.deepEqual([r.pre_pct,r.post_pct,r.delta_pp,r.data_state],[0,0,0,"PAIRED_AVAILABLE"]);
assert.equal(pairedAggregate({students:[{code:"SECRET1",preTest:null,postTest:null}]},core).data_state,"NO_MEASUREMENTS");
assert.equal(pairedAggregate(null,core).data_state,"NO_RECORDS");
const large={students:Array.from({length:10},(_,i)=>({code:"PRIVATE"+i,preTest:10,postTest:i===0?null:10}))};
r=pairedAggregate(large,core);
assert.equal(r.paired,9);
assert.equal(r.small_sample_warning,true);
assert.deepEqual(r.small_cell_fields,["incomplete","pre_only"]);
// Receipt ratios must not be rounded at the participant level: 1/3 to 2/3
// is +33.33 pp even though legacy display labels are 33% and 67%.
r=pairedAggregate({students:[{code:"PRIVATE-RATIO",preTest:100,postTest:0,
  quizResults:[receipt("test-01-obiazannosti.json","pre",1,3),receipt("test-01-obiazannosti.json","post",2,3)]}]},core);
assert.equal(r.schema,"pp-classroom-paired-aggregate-2");
assert.deepEqual([r.pre_pct,r.post_pct,r.delta_pp],[33.33,66.67,33.33]);
assert.equal(r.stage_precision,"RAW_RECEIPT_RATIO_OR_MANUAL_PERCENT");
assert.deepEqual([r.paired_imported_both,r.paired_manual_both,r.paired_mixed],[1,0,0]);
r=pairedAggregate({students:[
  {code:"PRIVATE-MIX",preTest:25,postTest:99,quizResults:[receipt("test-01-obiazannosti.json","post",2,3)]},
  {code:"PRIVATE-MAN",preTest:0,postTest:100},
  {code:"PRIVATE-TOTAL",quizResults:[receipt("test-01-obiazannosti.json","pre",1,3),receipt("test-01-obiazannosti.json","post",1,6)]},
  {code:"PRIVATE-INVALID",preTest:100,postTest:60,quizResults:[receipt("test-01-obiazannosti.json","pre",2,1)]},
  {code:"PRIVATE-DUP",preTest:100,postTest:60,quizResults:[receipt("test-01-obiazannosti.json","pre",1,3),receipt("test-01-obiazannosti.json","pre",1,3)]}
]},core);
assert.deepEqual([r.paired,r.pre_only,r.post_only,r.invalid_stage_observations],[3,0,2,2]);
assert.deepEqual([r.paired_imported_both,r.paired_manual_both,r.paired_mixed,r.imported_pairs_with_different_test_sets,r.imported_pairs_with_different_question_totals],[1,1,1,0,1]);
assert.equal(r.paired_manual_or_mixed,2);
assert.ok(!JSON.stringify(r).includes("PRIVATE"));
const sameReceipt=receipt("test-01-obiazannosti.json","pre",1,3);
r=pairedAggregate({students:[
  {code:"SECRET-DUP-A",quizResults:[sameReceipt,{...sameReceipt,stage:"post"}]},
  {code:"SECRET-DUP-B",quizResults:[sameReceipt]},
  {code:"SECRET-NORMAL",quizResults:[{...sameReceipt,completedAt:sameReceipt.completedAt+1}]}
]},core);
assert.deepEqual([r.potential_duplicate_receipt_groups,r.potential_duplicate_receipt_entries],[1,3]);
assert.equal(r.paired,1);assert.equal(r.pre_pct,33.33); // observations are flagged, not silently discarded.
assert.ok(!JSON.stringify(r).includes("SECRET")&&!JSON.stringify(r).includes("private-fixture")&&!JSON.stringify(r).includes(sameReceipt.file));
console.log("PASS duplicate receipt signal: matching locations counted without fingerprints/codes; no automatic removal.");
console.log("PASS exact imported ratios, separate source types and question totals, invalid/duplicate receipts never resurrect stale manual score.");
console.log("PASS classroom aggregate: paired denominator, imported vs manual, differing test sets, zero/null states, no identifiers, provenance/privacy boundary.");
