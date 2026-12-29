#!/usr/bin/env node
"use strict";
const assert=require("node:assert/strict"), {spawnSync}=require("node:child_process");
const core=require("../lab/pilot/pilot.js");
function compare(track, lines, kind="SYNTHETIC", transform=s=>s){
  const csv=transform(core.template(track)+lines);
  const p=spawnSync("python3",["-B","-c","import sys,json; from tools.pilot_summary import report; print(json.dumps(report(sys.argv[1],sys.stdin,sys.argv[2])))",track,kind],{input:csv,encoding:"utf8",maxBuffer:1024*1024});
  let js=null,error;
  try{js=core.report(track,csv,kind);}catch(e){error=e.message;}
  if(p.status!==0){assert.equal(js,null,"Python rejected but JS accepted");assert.ok(error,"JS reject");
    if(error.startsWith("Проверьте строку ")){
      const py=p.stderr.trim().split("\n").at(-1).replace(/^ValueError: /,"");
      assert.equal(error,py,"privacy-safe fixed row diagnostics agree");
    }
    return {rejected:true,error};}
  assert.equal(error,undefined,"JS rejected valid Python input");assert.deepEqual(js,JSON.parse(p.stdout));return js;
}
const R="SYNTHETIC";
let tests=0; const run=(...args)=>{tests++;return compare(...args)};
let x=run("2",`A1,0,5,0,5,,,${R}\nA2,,,1,2,1,2,${R}\nA3,1,3,,,,,${R}\nA4,,,,,,,${R}\nA5,1,4,1,2,0,4,${R}\n`);
assert.deepEqual([x.enrolled,x.paired,x.incomplete,x.pre_only,x.post_only,x.neither,x.pre_observed,x.post_observed],[5,2,3,1,1,1,3,3]);
assert.deepEqual([x.pre_pct,x.post_pct,x.delta_pp,x.improved,x.unchanged,x.worsened,x.unequal_pair_totals,x.repeated,x.paired_repeated,x.repeat_pct],[12.5,25,12.5,1,1,0,1,2,1,25]);
x=run("5",`A1,1,90,1,90,${R}\nA2,0,90,1,10,${R}\nA3,1,8,0,90,${R}\nA4,0,90,,,${R}\nA5,,,0,90,${R}\n`);
assert.deepEqual([x.pre_pct,x.post_pct,x.delta_pp,x.both_found,x.median_seconds_saved,x.pre_found_all,x.pre_not_found_all,x.post_found_all,x.post_not_found_all],[66.67,66.67,0,1,0,2,2,2,2]);
x=run("2",`A1,0,10,,,,,${R}\nA2,,,0,10,,,${R}\n`);
assert.equal(x.pre_pct,null);assert.equal(x.post_pct,null);assert.equal(x.delta_pp,null);assert.equal(x.data_state,"NO_COMPLETE_PAIRS");
x=run("2",`A1,0,10,0,10,,,${R}\n`);assert.deepEqual([x.pre_pct,x.post_pct,x.delta_pp],[0,0,0]);assert.equal(x.data_state,"PAIRED_AVAILABLE");
x=run("2",`A1,,,,,,,${R}\n`);assert.equal(x.data_state,"NO_MEASUREMENTS");
x=run("2",`A1,,,,,0,10,${R}\n`);assert.equal(x.data_state,"NO_COMPLETE_PAIRS");assert.equal(x.repeat_pct,0);
assert.equal(run("5","").data_state,"NO_RECORDS");
for(const [track,lines,kind] of [
 ["5","","REAL"],["5",`A1,1,90,1,90,REAL\nA2,1,90,1,90,${R}\n`,"REAL"],
 ["5",`A1,1,90,1,90,${R}\na1,0,90,1,2,${R}\n`],
 ["5",`A1,0,89,1,90,${R}\n`],["5",`A1,,90,1,90,${R}\n`],
 ["2",`A1,1,0,1,2,,,${R}\n`],["2",`A1,2,1,1,1,,,${R}\n`],
 ["2",`A1,1,1,1,1,,,OTHER\n`],["2",`A1,1,1,1,1,,,${R},bad\n`],
 ["2",`A1,1,1,1,1,,\n`],["5",`ß1,1,1,1,1,${R}\n`],
 ["5",`A1,1,1,1,1,${R}\x00\n`],["5",`"A1,1,1,1,1,${R}\n`]
]) assert.equal(run(track,lines,kind||R).rejected,true);
assert.equal(run("5",`"A1","1","90","0","90","${R}"\n`,R,s=>"\ufeff"+s.replace(/\n/g,"\r\n")).enrolled,1);
assert.equal(run("5",`\nA1,1,1,1,1,${R}\n\n`).enrolled,1);
assert.equal(run("5",`A1,1,1,1,1,${R}\n`,R,s=>"\n"+s).rejected,true);
// Deterministic varied ratios, exact fraction comparisons, symmetric rounding including negative ties.
let varied="";
for(let i=0;i<300;i++){const a=(i*13)%401+1,b=(i*23)%499+1;varied+=`S${i},${i%a},${a},${(i*2)%b},${b},,,${R}\n`;}
assert.equal(run("2",varied).enrolled,300);
assert.equal(run("2",`A1,0,4000,1,4000,,,${R}\n`).delta_pp,.03);
assert.equal(run("2",`A1,1,4000,0,4000,,,${R}\n`).delta_pp,-.03);
assert.equal(run("5",Array.from({length:10001},(_,i)=>`U${i},1,1,1,1,${R}\n`).join("")).rejected,true);
assert.equal(run("5",`A1,1,1,1,1,${R}\n`,R,s=>s+" ".repeat(1024*1024)).rejected,true);
const reason=run("5",`SECRET1,1,1,1,1,${R}\nsecret1,1,1,1,1,${R}\n`);
assert.match(reason.error,/повтор условного кода/);assert.ok(!reason.error.toLowerCase().includes("secret"));
assert.match(run("5",`SECRET1,PRIVATE,1,1,1,${R}\n`).error,/поле pre_found/);
assert.match(run("2",`SECRET1,2,,1,2,,,${R}\n`).error,/частично заполнена пара/);
const semicolon=run("5",`" A1\u00a0","1","\u202f10\u2009","1","20","${R}"\n`,R,s=>"\ufeffsep=;\r\n"+s.replace(/,/g,";").replace(/\n/g,"\r\n"));
assert.equal(semicolon.enrolled,1);assert.equal(semicolon.median_seconds_saved,-10);
assert.equal(run("5",`A1,1,10,1,20,${R}\n`,R,s=>s.replace(/,/g,";").replace(/\n/g,"\r\n")).enrolled,1);
assert.equal(run("5",`A1,1,10,1,20,${R}\n`,R,s=>"sep=,\n"+s).enrolled,1);
assert.equal(run("5",`A1,1,10,1,20,${R}\n`,R,s=>"sep=;\n"+s).rejected,true);
assert.equal(run("5",`A1,1,10,1,20,${R}\n`,R,s=>"\ufeff\ufeff"+s).rejected,true);
assert.equal(run("5",`A\ufeff1,1,10,1,20,${R}\n`).rejected,true);
assert.equal(run("5",`A1,1,\u008510,1,20,${R}\n`).rejected,true);
assert.equal(run("5",`A1,1,1\u00a0000,1,20,${R}\n`).rejected,true);
const dExcel=run("5",`A1,1,10,1,20,${R}\na1,1,10,1,20,${R}\n`,R,s=>"sep=;\r\n"+s.replace(/,/g,";").replace(/\n/g,"\r\n"));
assert.match(dExcel.error,/строку 4: повтор условного кода/);
assert.equal(run("5",Array.from({length:10000},(_,i)=>`U${i},1,1,1,1,${R}\n`).join("")).enrolled,10000);
assert.match(core.template("5",true),/^\ufeffsep=;\r\ncode;pre_found;/);
assert.equal(run("5",`A1,1,"${" ".repeat(4095)}1",1,20,${R}\n`).enrolled,1);
for(const size of [4096,150000]){
 const bad=run("5",`SECRET1,1,"${" ".repeat(size)}1",1,20,${R}\n`);
 assert.match(bad.error,/Слишком длинное поле CSV/);assert.ok(!bad.error.includes("SECRET1"));
}
assert.equal(run("5",`A1,1,"\r\n10",1,20,${R}\n`).enrolled,1);
assert.match(run("5",`A1,1,"\r\n10",1,20,${R}\na1,1,10,1,20,${R}\n`).error,/строку 4: повтор условного кода/);
const serial=JSON.stringify(x);assert.ok(!serial.includes("A1"));assert.equal(x.provenance_verified,false);
console.log("PASS",tests,"Python/JS parity cases, including missing vs zero, exact direction, UTF-8/CSV validation, bounded import, duplicate and provenance gates.");
