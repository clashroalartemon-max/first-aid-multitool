'use strict';
// All records are deliberately synthetic fixtures, not actual participants/measurements.
const assert=require('node:assert/strict'),{test}=require('node:test'),G=require('../lab/relay/js/plan2-relay-group.js'),C=require('../lab/relay/js/relay-observer-core.js');
function add(l,id,exercise,input,detail){const packet=G.encodeAudit(G.makeAudit(exercise,input));const raw=C.encode(C.create(packet,id.repeat(32),'self',detail));assert.equal(C.ingest(l,raw),'accepted');return G.replayAudit(packet)}
function metrics(l,id){return C.summarize(l).exercises[id].metrics}
const cell=(m,k,n,d,missing=0)=>assert.deepEqual([m[k].numerator,m[k].denominator,m[k].missing],[n,d,missing],k);
test('II-04.3 corrected location eligible denominator excludes already-correct reports; one-value-per-field',()=>{
 const l=C.createLedger(),correct={object:'Лист',location:'Полка',time:'Неизвестно'};
 add(l,'1','04.3',{before:{...correct,location:'Стол'},after:correct},{});add(l,'2','04.3',{before:correct,after:correct},{});
 const m=metrics(l,'04.3');cell(m,'correct',2,2);cell(m,'changed',1,1);cell(m,'untouched',4,4);cell(m,'single',2,2);
});
test('II-04.4 constrained words and manually selected semantic units; retained vs initial and target counts distinct',()=>{
 const l=C.createLedger(),input={beforeWords:40,afterWords:20,beforeUnits:['0','1','2'],afterUnits:['0','2','3'],manualConfirmed:true};
 add(l,'3','04.4',input,{});const m=metrics(l,'04.4');cell(m,'before',3,6);cell(m,'after',3,6);cell(m,'kept',2,3);cell(m,'shortened',1,1);
 assert.throws(()=>G.makeAudit('04.4',{...input,afterWords:21}));assert.throws(()=>G.makeAudit('04.4',{...input,beforeWords:30,afterWords:20}));assert.throws(()=>G.makeAudit('04.4',{...input,manualConfirmed:false}));
});
test('II-04.5 selected guess/clarification; mode missing not an observed zero',()=>{
 const l=C.createLedger();const p=add(l,'4','04.5',{choices:['guess2','unknown']},{modes:['text','unknown']});
 assert.equal(p.result.guesses,1);const m=metrics(l,'04.5');cell(m,'clarified',1,2);cell(m,'clarified-0-text',0,1);cell(m,'clarified-1-text',0,0,1);
});
test('II-04.6 paired manual marks and facilitator declaration, unknown rounds excluded from denominator',()=>{
 const l=C.createLedger();add(l,'5','04.6',{rounds:[{before:['0'],after:['0','1'],fix:'1'},{before:['0','1'],after:['0','1'],fix:'none'}]},{rounds:[{before:'yes',after:'yes',intervention:'no'},{before:'unknown',after:'unknown',intervention:'unknown'}]});
 const m=metrics(l,'04.6');cell(m,'before',1,4,4);cell(m,'after',2,4,4);cell(m,'restored',1,3,1);cell(m,'withoutFacilitator',1,1);
});
test('II-06.1/2/4/6 local manual and declared metrics; privacy and translation expert gate remain explicit',()=>{
 const l=C.createLedger();
 add(l,'6','06.1',{terms:[{status:'yes',asked:false},{status:'partial',asked:true},{status:'no',asked:true},{status:'unknown',asked:false},{status:'yes',asked:false}]},{});
 add(l,'7','06.2',{understood:'yes',considered:'skip'},{});add(l,'8','06.4',{manual:['yes','no','unknown','yes']},{});
 const p=add(l,'9','06.6',{responses:['Папки','Две','Не указано','Неизвестно'],review:'local'},{});
 let m=metrics(l,'06.1');cell(m,'exact',2,4,1);cell(m,'partial',1,4,1);cell(m,'asked',2,5);
 m=metrics(l,'06.2');cell(m,'understood',1,1);cell(m,'considered',0,0,1);
 m=metrics(l,'06.4');cell(m,'manual-0',1,1);cell(m,'manual-1',0,1);cell(m,'manual-2',0,0,1);cell(m,'manual-3',1,1);
 m=metrics(l,'06.6');cell(m,'matched-0',1,1);cell(m,'matched-1',0,1);cell(m,'matched-2',1,1);cell(m,'matched-3',1,1);cell(m,'expert',0,0,1);assert.equal(p.result.expertReviewed,false);
 assert.ok(!JSON.stringify(C.summarize(l)).includes('7'.repeat(32)));
});
