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
console.log("PASS classroom aggregate: paired denominator, imported vs manual, differing test sets, zero/null states, no identifiers, provenance/privacy boundary.");
