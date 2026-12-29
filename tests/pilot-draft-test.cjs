#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const {report,prepareDraft,readinessItems,template}=require("../lab/pilot/pilot.js");
const choices=Object.fromEntries(readinessItems.map(([id])=>[id,"NOT_PROVIDED"]));
const allDeclared=Object.fromEntries(readinessItems.map(([id])=>[id,"DECLARED_AVAILABLE"]));
const rows=Array.from({length:10},(_,i)=>`SECRET${i},1,4,1,4,${i===0?"0,4":","},REAL\n`).join("");
const aggregate=report("2",template("2")+rows,"REAL");
assert.deepEqual(aggregate.small_cell_fields,["paired_repeated","repeated"]);
assert.equal(aggregate.small_sample_warning,true);
let d=prepareDraft(aggregate,"","",choices);
assert.deepEqual(d.coordinator_counts,{source:"COORDINATOR_DECLARATION_UNVERIFIED",invited:null,started:null,rows_in_csv:10,complete_pairs:10,started_without_csv_rows:null});
assert.equal(d.declaration_state,"NO_DECLARATIONS");
d=prepareDraft(aggregate,"15","11",allDeclared);
assert.deepEqual(d.coordinator_counts,{source:"COORDINATOR_DECLARATION_UNVERIFIED",invited:15,started:11,rows_in_csv:10,complete_pairs:10,started_without_csv_rows:1});
assert.deepEqual(d.declaration_small_cells,["started_without_csv_rows"]);
assert.equal(d.declaration_state,"ALL_DECLARED_UNVERIFIED");
assert.equal(d.declaration_count,7);
assert.ok(d.declarations.every(item=>item.status==="DECLARED_AVAILABLE"&&item.independently_verified===false));
assert.equal(d.submission_ready,false);assert.equal(d.provenance_verified,false);assert.equal(d.external_approval_required,true);assert.equal(d.disclosure_review_required,true);
assert.ok(!JSON.stringify(d).includes("SECRET"));
// Any extra fields must be discarded; only scalar aggregate fields survive.
d=prepareDraft({...aggregate,private_notes:"SECRET-EXTRA",participants:["SECRET-ROW"]},"","",choices);
assert.ok(!JSON.stringify(d).includes("SECRET"));
for(const [a,b] of [["9","10"],["11","9"],["10","11"],["-1",""],["1.2",""],["0xB",""],["10001",""],["","Infinity"]]){
 assert.throws(()=>prepareDraft(aggregate,a,b,choices));
}
assert.throws(()=>prepareDraft(aggregate,"","",{...choices,medical_review:"VERIFIED"}),/Недопустимое/);
assert.throws(()=>prepareDraft(aggregate,"","",{...choices,private_notes:"SECRET"}),/Недопустимое/);
assert.equal(prepareDraft(aggregate,"\u00a015\u202f","11",choices).coordinator_counts.invited,15);
for(const raw of ["\ufeff15","\u008515"," ".repeat(65)+"15"]){
 assert.throws(()=>prepareDraft(aggregate,raw,"",choices));
}
const empty=report("2",template("2"),"SYNTHETIC");
d=prepareDraft(empty,"0","0",choices);
assert.equal(d.coordinator_counts.invited,0);assert.equal(d.coordinator_counts.started,0);assert.equal(d.coordinator_counts.started_without_csv_rows,0);assert.equal(d.aggregate.pre_pct,null);
console.log("PASS pilot draft: optional flow/null/zero, inconsistent counts rejected, 7 declarations never verified, small subgroups flagged, whitelist export strips private fields.");
