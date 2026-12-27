const {chromium}=require("playwright");const assert=require("node:assert/strict");const fs=require("node:fs/promises");
const base=process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173";const results=[];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
try{for(const cfg of [{lang:"ru",next:"en",match:/несохранённые изменения/},{lang:"en",next:"zh",match:/unsaved changes/},{lang:"zh",next:"ru",match:/未保存的更改/}]){
 const c=await b.newContext({serviceWorkers:"block"});await c.addInitScript(lang=>{if(!sessionStorage.getItem("test-seeded")){localStorage.setItem("pp-lang",lang);sessionStorage.setItem("test-seeded","yes")}},cfg.lang);
 const p=await c.newPage();await p.goto(base+"/teachers.html#tp-lesson-builder");
 await p.waitForFunction(lang=>document.documentElement.lang===lang&&document.querySelector("#tl-test").options.length>1,cfg.lang);
 await p.locator("#tl-title").fill("Synthetic lesson draft");await p.locator("#tl-generate").click();
 await p.selectOption("#pc-jump","tp-incident-builder");await p.locator("#ib-save:enabled").waitFor();
 await p.locator("#ib-title").fill("Synthetic incident draft");const picker=p.locator("[data-lang-select]");
 let message="";p.once("dialog",async d=>{message=d.message();await d.dismiss()});await picker.selectOption(cfg.next);
 assert.match(message,cfg.match);assert.equal(await picker.inputValue(),cfg.lang);assert.equal(await p.locator("#ib-title").inputValue(),"Synthetic incident draft");assert.equal(await p.locator("#tl-title").inputValue(),"Synthetic lesson draft");
 assert.equal(await picker.evaluate(e=>document.activeElement===e),true);assert.equal(await p.evaluate(()=>localStorage.getItem("pp-lang")),cfg.lang);
 results.push(cfg.lang+": cancel protects both drafts and focus");console.log("PASS "+results.at(-1));
 const nav=p.waitForEvent("framenavigated",{predicate:f=>f===p.mainFrame()});p.once("dialog",d=>d.accept());await picker.selectOption(cfg.next);await nav;await p.waitForFunction(lang=>document.documentElement.lang===lang,cfg.next);
 assert.notEqual(await p.locator("#tl-title").inputValue(),"Synthetic lesson draft");results.push(cfg.lang+": explicit change reloads");console.log("PASS "+results.at(-1));await c.close();
}
const c=await b.newContext({serviceWorkers:"block"}),p=await c.newPage();await p.goto(base+"/teachers.html");await p.waitForFunction(()=>window.PP_CLASSROOM_APP);const nav=p.waitForEvent("framenavigated",{predicate:f=>f===p.mainFrame()});await p.locator("[data-lang-select]").selectOption("en");await nav;await p.waitForFunction(()=>document.documentElement.lang==="en");results.push("untouched editors do not interrupt ordinary language choice");console.log("PASS "+results.at(-1));await c.close();
}finally{await b.close();if(process.env.PP_RESULT_JSON)await fs.writeFile(process.env.PP_RESULT_JSON,JSON.stringify({results},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
