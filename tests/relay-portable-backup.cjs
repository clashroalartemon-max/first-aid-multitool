'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),R=require('../js/plan2-relay-core.js');
const row={type:'completed',id:'A',mode:'trio',familiar:false,selected:['A-f01'],interventions:'одно'};
test('portable synthetic history restores familiarity/rotation and rejects wrong assignment or version',()=>{
 const raw=R.backupSession([row],'trio'),x=JSON.parse(raw),r=R.importBackup(raw);
 assert.deepEqual(r.history,[row]);assert.equal(R.roles(r.history).source,'B');assert.equal(r.mode,'trio');
 for(const altered of [{...x,exercise:'other'}, {...x,synthetic:false}, {...x,schema:'bad'}, {...x,session:{...x.session,active:{id:'B',mode:'trio'}}}, {...x,session:{...x.session,history:[{...row,selected:['B-f01']}]}}])assert.throws(()=>R.importBackup(JSON.stringify(altered)));
 assert.throws(()=>R.importBackup(raw+'\n'));assert.throws(()=>R.importBackup(raw.replace('"schema":','"schema":"foreign","schema":')));
});
