const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs/promises");
const base=process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173",K="pp-custom-assessment-journal-v1",results=[];
const backup={kind:"pp-custom-assessment-journal",version:1,entries:[{assignmentId:"a-synthetic",title:"Synthetic gradebook",code:"QA-01",status:"completed",score:1,total:2,percent:50,grade:3}]};
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
try{for(const cfg of [{lang:"ru",next:"en",match:/сохранность/},{lang:"en",next:"zh",match:/may not survive/},{lang:"zh",next:"ru",match:/可能无法/}]){
const c=await b.newContext({serviceWorkers:"block",acceptDownloads:true});await c.addInitScript(lang=>{if(!sessionStorage.getItem("test-seed")){localStorage.setItem("pp-lang",lang);sessionStorage.setItem("test-seed","yes")}},cfg.lang);
const p=await c.newPage();await p.goto(base+"/teachers.html#tp-graded-assessment");await p.waitForFunction(lang=>document.documentElement.lang===lang,cfg.lang);
await p.locator("#ca-restore").setInputFiles({name:"gradebook.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(backup))});await p.locator("#ca-gradebook tbody tr").first().waitFor();assert.equal(await p.locator("#ca-persist").isChecked(),false);
const picker=p.locator("[data-lang-select]");let message="";p.once("dialog",async d=>{message=d.message();await d.dismiss()});await picker.selectOption(cfg.next);
assert.match(message,cfg.match);assert.equal(await picker.inputValue(),cfg.lang);assert.equal(await p.locator("#ca-gradebook tbody tr").count(),1);assert.equal(await picker.evaluate(e=>document.activeElement===e),true);assert.equal(await p.evaluate(k=>localStorage.getItem(k),K),null);
const pending=p.waitForEvent("download");await p.locator("#ca-download-journal").click();assert.deepEqual(JSON.parse(await fs.readFile(await(await pending).path(),"utf8")),backup);results.push(cfg.lang+": volatile journal refusal keeps rows, focus, exact download");console.log("PASS "+results.at(-1));
if(cfg.lang==="ru"){await p.locator("#ca-persist").check();await p.waitForFunction(k=>localStorage.getItem(k)!==null,K);const nav=p.waitForEvent("framenavigated",{predicate:f=>f===p.mainFrame()});await picker.selectOption(cfg.next);await nav;await p.waitForFunction(lang=>document.documentElement.lang===lang,cfg.next);assert.equal(await p.locator("#ca-gradebook tbody tr").count(),1);results.push("durable journal does not interrupt language change and reloads exact rows");console.log("PASS "+results.at(-1))}
else {const nav=p.waitForEvent("framenavigated",{predicate:f=>f===p.mainFrame()});p.once("dialog",d=>d.accept());await picker.selectOption(cfg.next);await nav;await p.waitForFunction(lang=>document.documentElement.lang===lang,cfg.next);assert.equal(await p.locator("#ca-gradebook tbody tr").count(),0);results.push(cfg.lang+": explicit close allowed");console.log("PASS "+results.at(-1))}
await c.close();
}
}finally{await b.close();if(process.env.PP_RESULT_JSON)await fs.writeFile(process.env.PP_RESULT_JSON,JSON.stringify({results},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
