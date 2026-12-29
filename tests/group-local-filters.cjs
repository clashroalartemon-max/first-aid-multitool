'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),G=require('../lab/groups/teacher-core.js');
const receipt='a'.repeat(24),sample=JSON.stringify({schema:'plan2-v6-summary-1',exercise:'synthetic',receipt,mode:'trio',order:'AB',rounds:['A','B'].map(story=>({story,matched:4,missed:2,added:1,conflicts:0,supported:3,helper:false,updated:true}))},null,2);
const selection={wire:'plan2-v6-summary-1',mode:'trio',order:'AB',empty:true};
const fresh=()=>{const c=G.createCollector();c.ingest([sample]);return c};
test('local selection round-trips, portable backup and anonymous aggregate stay unchanged',()=>{
 const c=fresh(),raw=G.localSnapshot(c,selection),other=G.createCollector(),restored=G.restoreLocal(raw,other);
 assert.deepEqual(restored.filters,selection);assert.equal(restored.filtersRecovered,true);assert.deepEqual(c.report(),other.report());
 assert.deepEqual(c.backup(),other.backup());assert.equal(Object.hasOwn(c.backup(),'filters'),false);assert.equal(Object.hasOwn(c.report(),'filters'),false);assert.ok(!JSON.stringify(c.report()).includes(receipt));assert.throws(()=>c.restore(raw));
});
test('legacy portable local snapshot migrates with defaults; invalid selection retains valid data and resets only filter',()=>{
 const c=fresh(),legacy=G.restoreLocal(JSON.stringify(c.backup(),null,2),G.createCollector());
 assert.equal(legacy.legacy,true);assert.deepEqual(legacy.filters,G.defaults());assert.equal(legacy.report.acceptedAttempts,1);
 const x=JSON.parse(G.localSnapshot(c,selection));x.filters.wire='foreign';
 const recovered=G.restoreLocal(JSON.stringify(x,null,2),G.createCollector());assert.equal(recovered.filtersRecovered,false);assert.deepEqual(recovered.filters,G.defaults());assert.equal(recovered.report.acceptedAttempts,1);
 assert.throws(()=>G.localSnapshot(c,{...selection,receipt}));
});
test('ambiguous wrapper or bad nested backup rejected atomically',()=>{
 const c=fresh(),raw=G.localSnapshot(c,selection),old=c.backup(),x=JSON.parse(raw);
 for(const bad of [raw.replace('"schema":','"schema":"other",\n  "schema":'),JSON.stringify({...x,metadata:'x'},null,2),JSON.stringify({...x,backup:{...x.backup,entries:[{receipt:'bad',record:null}]}},null,2)]){assert.throws(()=>G.restoreLocal(bad,c));assert.deepEqual(c.backup(),old)}
});
