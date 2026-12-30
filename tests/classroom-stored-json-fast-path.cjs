'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let calls=0;
const json={parse(...args){calls++;return JSON.parse(...args);},stringify:JSON.stringify};
const ctx={window:{},JSON:json};vm.runInNewContext(fs.readFileSync('js/classroom-core.js','utf8'),ctx);const parse=ctx.window.PP_CLASSROOM_CORE.parseStoredJson;
const keys=['"a"','"\\u0061"','"A"','"\\u0041"','"\\uD83D\\uDE00"','"😀"','"é"','"\\u00e9"','"e\\u0301"','"é"','"\\\\"','"\\u005c"','"\\\""','"\\u0022"','"\\/"','"/"','"\\n"','"\\u000a"','"\\t"','"\\u0009"','""','"__proto__"','"constructor"','"prototype"','"\\u0000"','"\\u2028"','"\u2028"','"\\ud800"','"\ud800"'];
let checked=0;function test(raw,valid){if(valid)assert.equal(JSON.stringify(parse(raw)),JSON.stringify(JSON.parse(raw)));else assert.throws(()=>parse(raw));checked++;}
for(const a of keys)for(const b of keys){const equal=JSON.parse(a)===JSON.parse(b);test('{'+a+':1,'+b+':2}',!equal);test('{"nested":[{'+a+':"{\\\"key\\\": 1}"},{'+b+':"[tricky]"}]}',true);test('{"nested":[{'+a+':0,'+b+':1}]}',!equal);}
for(const raw of ['{"a":1,}','[1,]','{"a":}','{"a":"\\x"}','{"a":1} {}','{"a":NaN}','{"a":1e}','{"a":1,"\\u0061":2}','{"outer":{"x":1,"\\u0078":2}}','\ufeff{"a":1}'])test(raw,false);
const sample={code:'QA-SYNTH',scores:[null,null,null,null,null],preTest:null,postTest:null,topicScores:{safety:{score:1,reviewedAt:'2088-01-02'}},quizResults:[],scenarioResults:[]};const raw=JSON.stringify({version:1,sessions:Array.from({length:100},(_,i)=>({id:'s'+i,date:'2088-01-02',group:'QA',title:'Synthetic only',createdAt:1,students:Array.from({length:60},(_,j)=>({...sample,code:'QA-'+j}))}))});
assert.ok(Buffer.byteLength(raw)>1000000);test(raw,true);test(raw.replace('"group":"QA"','"group":"QA","g\\u0072oup":"ALT"'),false);test(raw.replace('"group":"QA"','"g\\u0072oup":"QA"'),true);
// Exact operation count independent of host timing: one whole-input parse,
// plus native decoding only for object keys that actually contain escapes.
calls=0;parse(raw);assert.equal(calls,1);calls=0;parse('{"a":1,"\\u0062":2,"nested":[{"c":3,"\\u0064":4}]}');assert.equal(calls,3);calls=0;parse('{"value":"\\u0061\\\"\\n","nested":["\\u0062"]}');assert.equal(calls,1);
console.log('PASS',checked,'persistent JSON exact semantic cases, large bytes',Buffer.byteLength(raw),'and deterministic native parse operations 1/3/1.');
