'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),W=require('../lab/classroom/workshop-core.js');
const raw='atMs,type,unit,value\n0,stage,s,0\n2,signal,count,\n3,signal,count,1\n';
test('synthetic telemetry audit roundtrip canonical markers; missing zero distinct, derived claims untrusted',()=>{
 const x=W.telemetrySnapshot(raw,[{id:2,atMs:2},{id:1,atMs:0}]);assert.deepEqual(x.markers,[{id:1,atMs:0},{id:2,atMs:2}]);
 assert.deepEqual(x.counts,{missing:1,zero:1,nonzero:1});assert.deepEqual(x.rows.map(r=>r.marker),[1,2,2]);assert.deepEqual(W.telemetryImport({...x,counts:{missing:99},rows:[]}),x);
 for(const v of [{...x,synthetic:false},{...x,schema:'bad'},{...x,markers:[{id:1,atMs:0},{id:2,atMs:0}]},{...x,source:raw.replace('signal,count,1','bad,count,1')},{...x,unexpected:true}])assert.throws(()=>W.telemetryImport(v));
});
