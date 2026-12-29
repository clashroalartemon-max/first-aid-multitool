'use strict';
const assert=require('node:assert/strict'),{test}=require('node:test'),G=require('../lab/relay/js/plan2-relay-group.js'),C=require('../lab/relay/js/relay-observer-core.js');
const rec=(id,choices,modes)=>C.encode(C.create(G.encodeAudit(G.makeAudit('04.5',{choices})),id,'self',{modes}));
test('canonical CSV preserved; spreadsheet BOM+semicolon and text-safe exercise IDs; numeric zero distinct from missing',()=>{
 const l=C.createLedger();C.ingest(l,rec('a'.repeat(32),['unknown','unknown'],['text','text']));C.ingest(l,rec('b'.repeat(32),['guess2','unknown'],['audio','unknown']));
 const parse=(raw,sep)=>raw.replace(/^\ufeff/,'').trimEnd().split('\r\n').map(line=>line.split(sep).map(cell=>{assert.match(cell,/^"(?:[^"]|"")*"$/);return cell.slice(1,-1).replace(/""/g,'"')}));
 const standard=C.csv(l),spread=C.spreadsheetCsv(l),a=parse(standard,','),b=parse(spread,';');
 assert.equal(standard.charCodeAt(0),34);assert.equal(spread.charCodeAt(0),0xfeff);assert.deepEqual(a[0],b[0]);assert.equal(a.length,b.length);
 for(let i=1;i<a.length;i++){assert.equal(b[i][0],'ID '+a[i][0]);assert.deepEqual(b[i].slice(1),a[i].slice(1));assert.ok(b[i].every(cell=>!/^\s*[=+@-]/.test(cell)&&!/[\t\r\n]/.test(cell)))}
 const audio=a.find(r=>r[1]==='clarified-0-audio'),missing=a.find(r=>r[1]==='clarified-0-both');assert.deepEqual(audio.slice(3,6),['0','1','0']);assert.deepEqual(missing.slice(3,6),['','0','0']);
 assert.ok(!spread.includes('a'.repeat(32)));assert.throws(()=>rec('=SUM(1,2)',['unknown','unknown'],['text','text']));
 assert.throws(()=>rec('c'.repeat(32),['unknown','unknown'],['=HYPERLINK("x")','text']));
});
