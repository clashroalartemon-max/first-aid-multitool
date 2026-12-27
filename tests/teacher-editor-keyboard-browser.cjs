const {chromium}=require("playwright");const assert=require("node:assert/strict");const fs=require("node:fs/promises");
const base=process.env.SMOKE_BASE_URL||"http://127.0.0.1:4173",results=[];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined,args:["--no-sandbox"]});
try{for(const width of [320,390,1280]){
 const c=await b.newContext({serviceWorkers:"block",viewport:{width,height:700}}),p=await c.newPage();await p.goto(base+"/teachers.html#tp-lesson-builder");
 await p.waitForFunction(()=>document.querySelector("#tl-test").options.length>1);await p.locator("#tl-generate").click();
 const focus=async(sel)=>assert.equal(await p.locator(sel).evaluate(e=>e===document.activeElement),true,sel);
 const enter=async(sel)=>{await p.locator(sel).focus();await p.keyboard.press("Enter")};
 const moved=await p.locator('[data-stage="1"] input[data-field="title"]').inputValue();
 await enter('[data-stage="1"] [data-action="up"]');await focus('[data-stage="0"] [data-action="up"]');assert.equal(await p.locator('[data-stage="0"] input[data-field="title"]').inputValue(),moved);
 await p.keyboard.press("Enter");await focus('[data-stage="0"] [data-action="up"]'); // no-op boundary
 await enter('[data-stage="0"] [data-action="down"]');await focus('[data-stage="1"] [data-action="down"]');assert.equal(await p.locator('[data-stage="1"] input[data-field="title"]').inputValue(),moved);
 await enter('[data-stage="1"] [data-action="remove"]');await focus('[data-stage="1"] [data-action="remove"]');
 for(let i=4;i>=0;i--)await enter('[data-stage="'+i+'"] [data-action="remove"]');await focus("#tl-add-stage");
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);results.push(width+": stage reorder, boundary, deletion, empty fallback");console.log("PASS "+results.at(-1));
 await p.selectOption("#pc-jump","tp-incident-builder");await p.locator("#ib-save:enabled").waitFor();await p.locator("#ib-add-casualty").click();await p.locator("#ib-add-casualty").click();
 await enter('[data-remove-casualty="2"]');await focus('[data-remove-casualty="2"]');await p.keyboard.press("Enter");await focus("#ib-add-casualty");
 await p.locator("#ib-add-event").click();await p.locator("#ib-add-event").click();await enter('[data-remove-event="0"]');await focus('[data-remove-event="0"]');await p.keyboard.press("Enter");await focus("#ib-add-event");
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);results.push(width+": casualty/event removal and empty fallback");console.log("PASS "+results.at(-1));await c.close();
}}finally{await b.close();if(process.env.PP_RESULT_JSON)await fs.writeFile(process.env.PP_RESULT_JSON,JSON.stringify({results},null,2))}
})().catch(e=>{console.error(e);process.exitCode=1});
