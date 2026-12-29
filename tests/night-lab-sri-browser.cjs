"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {chromium}=require("playwright");
const root=path.resolve(process.argv[2]),m=JSON.parse(fs.readFileSync(path.join(root,"release.json"))).payload;
const types={html:"text/html",js:"text/javascript",css:"text/css",json:"application/json",svg:"image/svg+xml",webmanifest:"application/manifest+json",woff2:"font/woff2",png:"image/png",webp:"image/webp",wav:"audio/wav"};
let altered=null,hits=0,workerHits=0,parts=new Set(),legacyIgnore=false;
const server=http.createServer((req,res)=>{
 const rel=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";
 if(rel!=="release.json"&&!Object.hasOwn(m.files,rel)&&!Object.hasOwn(m.images,rel)&&!Object.hasOwn(m.speech||{},rel))return res.writeHead(404).end();
 let bytes=fs.readFileSync(path.join(root,rel));
 // Controlled older-browser approximation: ignore the import-map block
 // while leaving all scripts and the restrictive policy unchanged.
 if(legacyIgnore&&rel==="lab/room/index.html")bytes=Buffer.from(bytes.toString().replace(/<script type="importmap">[^<]+<\/script>/,""));
 if(altered===rel){hits++;bytes=Buffer.concat([Buffer.from("window.__qaUnexpectedDependency=true;\n"),bytes]);}
 if(rel==="lab/speech/worker.js")workerHits++;
 if(/^lab\/speech\/ru022-\d\d\.bin$/.test(rel))parts.add(rel);
 res.writeHead(200,{"Content-Type":types[path.extname(rel).slice(1)]||"application/octet-stream","Cache-Control":"no-store","Connection":"close"}).end(bytes);
});
function audioFixture(){
 const n=16000*1,raw=Buffer.alloc(44+n*2);
 raw.write("RIFF");raw.writeUInt32LE(raw.length-8,4);raw.write("WAVEfmt ",8);raw.writeUInt32LE(16,16);raw.writeUInt16LE(1,20);raw.writeUInt16LE(1,22);
 raw.writeUInt32LE(16000,24);raw.writeUInt32LE(32000,28);raw.writeUInt16LE(2,32);raw.writeUInt16LE(16,34);raw.write("data",36);raw.writeUInt32LE(n*2,40);
 return {name:"synthetic-silence.wav",mimeType:"audio/wav",buffer:raw};
}
(async()=>{
 let b;
 try{
  await new Promise(r=>server.listen(0,"127.0.0.1",r));const base="http://127.0.0.1:"+server.address().port+"/";
  b=await chromium.launch({headless:true,args:["--no-sandbox"]});
  const open=async url=>{const c=await b.newContext({serviceWorkers:"allow",reducedMotion:"reduce"});const p=await c.newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));await p.goto(base+url);assert.equal(await p.evaluate(()=>!!navigator.serviceWorker.controller),false);return {c,p,errors}};
  // Direct fresh speech first visit, modified dynamic library blocked by SRI.
  altered="lab/speech/vosk.js";let s=await open("lab/speech/index.html");
  await s.p.locator("#file").setInputFiles(audioFixture());await s.p.locator("#run").click();
  await s.p.locator("#state").getByText(/Распознать не удалось/).waitFor();
  assert.ok(hits>0);assert.equal(await s.p.evaluate(()=>!!window.__qaUnexpectedDependency),false);
  assert.equal(workerHits,0);assert.equal(parts.size,0);
  await s.p.locator("#actual").fill("Альфа 24 Бета 10 30");await s.p.locator("#confirm").check();await s.p.locator("#compare").click();
  await s.p.locator("#result").getByText(/слова и порядок совпадают/).waitFor();
  assert.deepEqual(s.errors,[]);await s.c.close();
  console.log("PASS tampered dynamic same-origin speech library blocked; manual comparison still works, no worker/model started");
  for(const asset of ["three.module.js","three.core.js"]){
    altered="lab/room/"+asset;const before=hits;
    const x=await open("lab/room/index.html");
    await x.p.waitForLoadState("networkidle");assert.ok(hits>before);
    assert.equal(await x.p.evaluate(()=>!!window.__qaUnexpectedDependency),false,asset+" changed ESM did not execute");
    assert.ok(await x.p.locator("a[href='../media/panorama/index.html']").isVisible());
    await x.c.close();console.log("PASS direct first-open hashed import-map integrity blocks changed",asset);
  }
  altered=null;const normal=await open("lab/room/index.html");
  await normal.p.locator("#mode").click();await normal.p.locator("#description").waitFor({state:"visible"});
  await normal.p.locator("#next").click();assert.match(await normal.p.locator("#view").innerText(),/2 из 4/);
  await normal.p.locator("#recall").click();await normal.p.locator("#quiz").waitFor({state:"visible"});
  await normal.c.close();console.log("PASS correct dependencies preserve text view, rotation and quiz");
  legacyIgnore=true;const older=await open("lab/room/index.html");
  await older.p.locator("#mode").click();await older.p.locator("#description").waitFor({state:"visible"});
  await older.p.locator("#next").click();assert.match(await older.p.locator("#view").innerText(),/2 из 4/);
  await older.p.locator("#recall").click();await older.p.locator("#quiz").waitFor({state:"visible"});
  await older.c.close();legacyIgnore=false;
  console.log("PASS controlled approximation of ignored import-map metadata preserves existing room route (not an older browser certification)");
  // Real library/model path with synthetic local audio, no clinical data.
  s=await open("lab/speech/index.html");await s.p.locator("#file").setInputFiles(audioFixture());await s.p.locator("#run").click();
  await s.p.waitForFunction(()=>typeof window.Vosk?.Model==="function",null,{timeout:30000});
  await s.p.waitForFunction(()=>document.querySelector("#state").textContent.includes("Распознавание на устройстве") ||
    /Короткая реплика|Черновик готов|Распознать не удалось/.test(document.querySelector("#state").textContent),null,{timeout:240000});
  const state=await s.p.locator("#state").innerText();console.log("REAL library/model progress:",state,"worker",workerHits,"segments",parts.size);
  assert.ok(workerHits>0,"genuine worker requested");assert.equal(parts.size,12,"all 12 signed model segments requested");
  assert.doesNotMatch(state,/Распознать не удалось/);
  await s.p.waitForFunction(()=>!document.querySelector("#run").disabled,null,{timeout:240000});
  const result=await s.p.locator("#state").innerText();console.log("REAL synthetic audio result:",result);
  assert.match(result,/Короткая реплика не распознана|Черновик готов/);
  assert.deepEqual(s.errors,[]);
  await s.c.close();
  console.log("PASS genuine library, worker and full model initialized and processed synthetic silence");
 }finally{if(b)await b.close();if(server.listening)await new Promise(r=>server.close(r))}
})().catch(e=>{console.error(e);process.exitCode=1});
