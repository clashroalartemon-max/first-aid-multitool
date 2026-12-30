/* Exact fixture-only reproduction/negative checks for the retained technical map. */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..'),manifest=JSON.parse(fs.readFileSync(path.join(root,'release.json'),'utf8')).payload,names=Object.keys(manifest.files),source=p=>/(?:^|\/)tests\/.*\.json$|(?:^|\/)scenarios\/(?:bank|index)\.json$|js\/(?:scenario-routes|scenario-keys|question-bank)\.js$/.test(p),map=p=>/^data\/bank-review\/(ru|en|zh)\.json$/.test(p);const files=names.filter(p=>source(p)||map(p)),maps=files.filter(map);assert.equal(files.filter(source).length,75);assert.equal(maps.length,3);const {refresh,verify}=require('../tools/refresh_bank_review.cjs');
verify(root,names,manifest.version);
const fixture=fs.mkdtempSync(path.join(os.tmpdir(),'pp-bank-map-provenance-'));
try{
 for(const f of files){const dest=path.join(fixture,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,f),dest);}
 const read=f=>fs.readFileSync(path.join(fixture,f),'utf8'),write=(f,v)=>fs.writeFileSync(path.join(fixture,f),v),snapshot=()=>Object.fromEntries(maps.map(f=>[f,read(f)]));const before=snapshot();
 for(const version of ['2000.01.01.1','2099.12.29.2']){
  refresh(fixture,names,version);verify(fixture,names,version);for(const f of maps){const a=JSON.parse(before[f]),b=JSON.parse(read(f));assert.equal(b.release,version);a.release=b.release;assert.deepEqual(a,b);}
  const once=snapshot();refresh(fixture,names,version);assert.deepEqual(snapshot(),once);assert.throws(()=>verify(fixture,names,'2001.01.01.1'),/release does not match/);
 }
 const version='2099.12.29.3',stable=snapshot(),changed=files.find(source),input=read(changed);
 write(changed,input+'\n');assert.throws(()=>refresh(fixture,names,version),/source changed/);assert.deepEqual(snapshot(),stable);write(changed,input);
 assert.throws(()=>refresh(fixture,[...names,'tests/new-test.json'],version),/source set changed/);assert.deepEqual(snapshot(),stable);
 const f=maps.at(-1),bad=JSON.parse(stable[f]);bad.stats.routes++;write(f,JSON.stringify(bad)+'\n');const altered=snapshot();assert.throws(()=>refresh(fixture,names,version),/technical metadata changed/);assert.deepEqual(snapshot(),altered);
 write(f,stable[f].replace('"schema":1','"schema":2,"schema":1'));const duplicate=snapshot();assert.throws(()=>refresh(fixture,names,version),/encoding or duplicate/);assert.deepEqual(snapshot(),duplicate);write(f,stable[f]);verify(fixture,names,'2099.12.29.2');
 console.log('PASS 75 exact inputs, three map payloads unchanged except release, deterministic repeat; mismatched release, mutated source, new source path, map mutation and duplicate members rejected without partial writes');
}finally{fs.rmSync(fixture,{recursive:true,force:true});}
