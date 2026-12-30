'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),C=require('../js/plan2-classroom-core.js');
const root=path.join(__dirname,'..'),standalone=fs.readFileSync(path.join(root,'lab/classroom/core.js'),'utf8'),legacy=fs.readFileSync(path.join(root,'js/plan2-classroom-core.js'),'utf8');
// Standalone and root share the exact scanner, so decoded-key semantics do not diverge.
const body=(source,end)=>source.slice(source.indexOf('function parseStrict('),source.indexOf('function '+end+'('));assert.equal(body(legacy,'decodeImportJSON'),body(standalone,'decodeStrict'));
const decode=(s,max=1024,expected)=>{let b=Buffer.isBuffer(s)?s:Buffer.from(s);return C.decodeImportJSON(b,max,expected??b.byteLength)};
for(const good of ['{"n":0,"x":null,"arr":[true,false,"\\u0410"]}',' \r\n{"a":{"b":1},"b":{"a":2}}\t','\ufeff{"t":"汉字"}'])assert.deepEqual(decode(good),JSON.parse(good.replace(/^\ufeff/,'')));
for(const bad of ['{"a":1,"\\u0061":2}','{"x":[{"a":0,"a":9}]}','{"__proto__":{}}','{"prototype":1}','{"constructor":0}','\ufeff\ufeff{}','{"x":','{"x":1} {}','['.repeat(34)+'0'+']'.repeat(34),''])assert.throws(()=>decode(bad),undefined,bad);
assert.throws(()=>decode(Buffer.from([0x7b,0x22,0xc3,0x28,0x22,0x7d])),/UTF-8/);assert.throws(()=>decode('{}'.padEnd(10),9));assert.throws(()=>decode('{}',10,1));assert.throws(()=>decode('é',1));
console.log('Root legacy classroom exact scanner parity, UTF-8 bytes + one BOM, safely bounded input; duplicate/alias/nested/forbidden/deep/malformed/extra rejected.');
