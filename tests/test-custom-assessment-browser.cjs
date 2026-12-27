const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { chromium } = require('playwright');
const base = process.env.SMOKE_BASE_URL || 'http://127.0.0.1:4173';
const payload = (name, data) => ({name, mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent('download'),page.locator(selector).click()]);
  return {name:file.suggestedFilename(),mimeType:'application/json',buffer:await fs.readFile(await file.path())};
}
async function run() {
  const browser = await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH || undefined,args:['--no-sandbox']});
  try {
    const teacher = await (await browser.newContext({serviceWorkers:'block'})).newPage();
    const learner = await (await browser.newContext({serviceWorkers:'block'})).newPage();
    await teacher.goto(base+'/teachers.html#tp-question-bank');
    await teacher.locator('#tp-question-bank details:has(#qb-author-form) > summary').click();
    const title = 'QA custom assessment';
    for (const n of [1,2]) {
      await teacher.locator('#qb-author-question').fill('QA question '+n);
      await teacher.locator('#qb-author-options').fill('QA right '+n+'\nQA wrong '+n);
      await teacher.locator('#qb-author-correct').fill('1');
      await teacher.locator('#qb-author-form button[type=submit]').click();
    }
    for (const [id,value] of Object.entries({title,minutes:'2',pass:'50',good:'75',excellent:'100'}))
      await teacher.locator('#ca-teacher-'+id).fill(value);
    await teacher.locator('#ca-persist').check();
    await teacher.locator('#ca-teacher-form button[type=submit]').click();
    const assignment = await download(teacher,'#ca-download-assignment');
    const key = await download(teacher,'#ca-download-key');
    assert.equal(JSON.parse(assignment.buffer).questions.length,2);
    assert.equal(JSON.parse(key.buffer).assignment.id,JSON.parse(assignment.buffer).id);
    await learner.goto(base+'/learner.html');
    await learner.locator('#cal-file').setInputFiles(assignment);
    await learner.waitForFunction(title=>document.querySelector('#cal-preview')?.textContent.includes(title),title);
    await learner.locator('#cal-code').fill('QA-01');
    await learner.locator('#cal-start').click();
    await learner.locator('#cal-clock').waitFor();
    await learner.locator('#cal-choices label').filter({hasText:'QA right 1'}).locator('input').check();
    await learner.reload();
    await learner.locator('#cal-choices label').filter({hasText:'QA right 1'}).locator('input').waitFor();
    assert.equal(await learner.locator('#cal-choices label').filter({hasText:'QA right 1'}).locator('input').isChecked(),true);
    await learner.locator('#cal-next').click();
    await learner.locator('#cal-choices label').filter({hasText:'QA wrong 2'}).locator('input').check();
    learner.once('dialog',d=>d.accept());
    await learner.locator('#cal-finish').click();
    const report = await download(learner,'#cal-download');
    await learner.reload();
    assert.deepEqual((await download(learner,'#cal-download')).buffer,report.buffer);
    const rows = teacher.locator('#ca-gradebook tbody tr');
    const input = teacher.locator('#ca-report-file');
    await input.setInputFiles(report);
    await rows.filter({hasText:'QA-01'}).waitFor();
    assert.equal(await rows.count(),1);
    const cells = await rows.locator('td').allTextContents();
    assert(cells.some(x=>/50\s*%/.test(x)),'50% boundary: '+cells.join('|'));
    assert(cells.some(x=>x.trim()==='3'),'inclusive grade 3 boundary: '+cells.join('|'));
    const unrelated = {...JSON.parse(report.buffer), assignmentId:'another-assessment'};
    for (const [file, message] of [
      [report, /запись уже есть/],
      [payload('wrong-assignment.json',unrelated), /не соответствует/],
      [payload('malformed.json',{unrelated:true}), /не соответствует/]
    ]) {
      await input.setInputFiles(file);
      await teacher.waitForFunction(text=>document.querySelector('#ca-journal-status')?.textContent.includes(text),
        message.source);
      assert.equal(await rows.count(),1);
    }
    await teacher.reload();
    await rows.filter({hasText:'QA-01'}).waitFor();
    assert.equal(await rows.count(),1);
    await teacher.locator('#ca-key-file').setInputFiles(key);
    await teacher.waitForFunction(()=>!document.querySelector('#ca-report-file').disabled);


    const stale = await teacher.context().newPage();
    await stale.goto(base+'/teachers.html#tp-graded-assessment');
    await stale.locator('#ca-gradebook tbody tr').filter({hasText:'QA-01'}).waitFor();
    await stale.locator('#ca-key-file').setInputFiles(key);
    await stale.waitForFunction(()=>!document.querySelector('#ca-report-file').disabled);

    const otherContext = await browser.newContext({serviceWorkers:'block'});
    const expiredPage = await otherContext.newPage();
    await expiredPage.clock.install({time:new Date('2026-04-04T15:00:00Z')});
    await expiredPage.goto(base+'/learner.html');
    await expiredPage.locator('#cal-file').setInputFiles(assignment);
    await expiredPage.waitForFunction(title=>document.querySelector('#cal-preview')?.textContent.includes(title),title);
    await expiredPage.locator('#cal-code').fill('QA-02');
    await expiredPage.locator('#cal-start').click();
    await expiredPage.locator('#cal-clock').waitFor();
    await expiredPage.clock.fastForward(121_000);
    const expired = await download(expiredPage,'#cal-download');
    const data = JSON.parse(expired.buffer);
    assert.equal(data.status,'expired');
    assert.equal(data.finishedAt-data.startedAt,120_000);
    assert.deepEqual(data.answers,{});
    await expiredPage.clock.fastForward(60_000);
    assert.deepEqual(JSON.parse((await download(expiredPage,'#cal-download')).buffer),data,
      'time expiry must finalize once at the deadline');
    await input.setInputFiles(expired);
    const expiredRow = rows.filter({hasText:'QA-02'});
    await expiredRow.waitFor();
    assert.deepEqual((await expiredRow.locator('td').allTextContents()).slice(2,5),['0/2','0%','2']);
    const anotherLegitimateFixture={...data,code:'QA-03'};
    await stale.locator('#ca-report-file').setInputFiles(payload('fixture-03.json',anotherLegitimateFixture));
    await stale.waitForFunction(()=>document.querySelector('#ca-journal-status').textContent.includes('изменён в другой'));
    await stale.reload();
    await stale.locator('#ca-gradebook tbody tr').filter({hasText:'QA-02'}).waitFor();
    assert.equal(await stale.locator('#ca-gradebook tbody tr').count(),2);
    const backup = await download(teacher, '#ca-download-journal');
    const original = JSON.parse(backup.buffer);
    assert.equal(original.entries.length, 2);
    assert.match(await teacher.locator('#ca-gradebook-count').innerText(), /2,5/);
    const copy = await (await browser.newContext({serviceWorkers:'block', viewport:{width:320,height:740}})).newPage();
    copy.setDefaultTimeout(7500);
    await copy.addInitScript(() => localStorage.setItem('pp-lang', 'en'));
    await copy.goto(base+'/teachers.html#tp-graded-assessment');
    const restored = copy.locator('#ca-gradebook tbody tr');
    const upload = copy.locator('#ca-restore');
    const notice = copy.locator('#ca-journal-status');
    assert.equal(await restored.count(),0);
    await copy.locator('#ca-persist').check();
    await upload.setInputFiles(backup);
    await restored.nth(1).waitFor();
    await copy.reload();
    await restored.nth(1).waitFor();
    assert.deepEqual(JSON.parse((await download(copy,'#ca-download-journal')).buffer),original);
    assert.match(await copy.locator('#ca-gradebook-count').innerText(), /Mean grade: 2.5/);
    await upload.setInputFiles(backup);
    await notice.filter({hasText:'No new entries'}).waitFor();
    const conflict = payload('conflict.json',{...original,entries:[
      {...original.entries[0],code:'QA-44'},
      {...original.entries[0],grade:original.entries[0].grade === 5 ? 2 : 5}
    ]});
    await upload.setInputFiles(conflict);
    await notice.filter({hasText:'No changes'}).waitFor();
    assert.deepEqual(JSON.parse((await download(copy,'#ca-download-journal')).buffer),original);
    const staleRestore = await copy.context().newPage();
    await staleRestore.goto(base+'/teachers.html#tp-graded-assessment');
    await staleRestore.locator('#ca-gradebook tbody tr').nth(1).waitFor();
    const damaged = {...original,entries:[...original.entries,{...original.entries[0],code:"QA-03",percent:101}]};
    for (const bad of [payload('new.json',{...original,version:2}),payload('bad.json',damaged),
      {...backup,buffer:Buffer.from('{"entries":')},{...backup,buffer:Buffer.alloc(262145)}]) {
      await notice.evaluate(n=>n.textContent='');
      await upload.setInputFiles(bad);
      await notice.filter({hasText:'No changes'}).waitFor();
      assert.equal(await restored.count(),2);
    }
    const literal = '<b data-demo>Title</b>';
    await upload.setInputFiles(payload('literal.json',{...original, entries:[
      {...original.entries[0],assignmentId:"a-2",title:literal}
    ]}));
    await restored.filter({hasText:literal}).waitFor();
    assert.equal(await restored.locator('b').count(),0);
    assert.ok(await copy.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1));
    await staleRestore.locator('#ca-restore').setInputFiles(payload('stale.json',{...original,entries:[{...original.entries[0],code:'QA-88'}]}));
    await staleRestore.locator('#ca-journal-status').filter({hasText:'Another tab changed'}).waitFor();
    assert.equal(await staleRestore.locator('#ca-gradebook tbody tr').count(),2);
    assert.equal(JSON.parse((await download(copy,'#ca-download-journal')).buffer).entries.length,3);
    await copy.evaluate(()=>{
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k,v) {
        if (k === 'pp-custom-assessment-journal-v1') throw new DOMException('Full','QuotaExceededError');
        return write.call(this,k,v);
      };
    });
    await upload.setInputFiles(payload('quota.json',{...original, entries:[{...original.entries[0],code:"QA-99"}]}));
    await notice.filter({hasText:'Nothing was saved'}).waitFor();
    assert.equal(await restored.count(),3);
    await copy.reload();
    await restored.nth(2).waitFor();
    assert.equal(await restored.count(),3);
    await copy.evaluate(() => {
      const fileText = File.prototype.text;
      File.prototype.text = function() {
        if (this.name !== 'slow.json') return fileText.call(this);
        return new Promise(resolve => {
          window.finishLateGradebookRead = async () => resolve(await fileText.call(this));
        });
      };
    });
    await upload.setInputFiles({...backup,name:'slow.json'});
    await copy.waitForFunction(()=>typeof window.finishLateGradebookRead === 'function');
    copy.once('dialog', d=>d.accept());
    await copy.locator('#ca-clear-journal').click();
    await notice.filter({hasText:'was cleared'}).waitFor();
    await copy.evaluate(async () => {
      await window.finishLateGradebookRead();
      if (navigator.locks) await navigator.locks.request('pp-custom-assessment-journal-v1',()=>{});
    });
    assert.equal(await restored.count(),0,'a late backup must not undo the clear');
    await copy.reload();
    assert.equal(await restored.count(),0);
    // Local hydration uses the same strict schema as a downloaded gradebook.
    // Malformed entries must not appear as valid grades or be mutated on boot.
    const hydrationContext = await browser.newContext({serviceWorkers:'block'});
    const hydration = await hydrationContext.newPage();
    await hydration.addInitScript(()=>localStorage.setItem('pp-lang','en'));
    await hydration.goto(base+'/teachers.html#tp-graded-assessment');
    const storageKey='pp-custom-assessment-journal-v1';
    const originalRow=original.entries.find(row=>row.code==='QA-01');
    const malformedLocal=[
      [{...originalRow,percent:99}],
      [originalRow,{...originalRow,code:originalRow.code.toLowerCase()}],
      [{...originalRow,assignmentId:'a'.repeat(65)}],
      [{...originalRow,extra:'unknown'}]
    ];
    for (const data of malformedLocal) {
      const raw=JSON.stringify(data);
      await hydration.evaluate(({storageKey,raw})=>localStorage.setItem(storageKey,raw),{storageKey,raw});
      await hydration.reload();
      await hydration.locator('#ca-journal-status').filter({hasText:'saved journal could not be read'}).waitFor();
      assert.equal(await hydration.locator('#ca-gradebook tbody tr').count(),0);
      assert.equal(await hydration.locator('#ca-persist').isDisabled(),true);
      assert.equal(await hydration.locator('#ca-restore').isDisabled(),true);
      assert.equal(await hydration.evaluate(k=>localStorage.getItem(k),storageKey),raw);
    }
    await hydration.evaluate(k=>localStorage.removeItem(k),storageKey);
    await hydration.reload();
    await hydration.locator('#ca-persist').check();
    await hydration.locator('#ca-key-file').setInputFiles(key);
    await hydration.waitForFunction(()=>!document.querySelector('#ca-report-file').disabled);
    // Hold the journal lock to queue a backup and a matching report. A
    // duplicate check made before acquiring the lock will miss the backup.
    await hydration.evaluate(async storageKey=>{
      if(!navigator.locks) throw new Error('Chromium Web Locks unavailable');
      await new Promise(resolve=>navigator.locks.request(storageKey,()=>new Promise(release=>{
        window.releaseTestJournalLock=release; resolve();
      })));
    },storageKey);
    await hydration.locator('#ca-restore').setInputFiles(payload('queued-backup.json',{...original,entries:[originalRow]}));
    await hydration.waitForFunction(async key=>(await navigator.locks.query()).pending.filter(lock=>lock.name===key).length===1,storageKey);
    await hydration.locator('#ca-report-file').setInputFiles(report);
    await hydration.waitForFunction(async key=>(await navigator.locks.query()).pending.filter(lock=>lock.name===key).length===2,storageKey);
    await hydration.evaluate(async storageKey=>{
      window.releaseTestJournalLock();
      await navigator.locks.request(storageKey,()=>{});
    },storageKey);
    await hydration.locator('#ca-journal-status').filter({hasText:'entry already exists'}).waitFor();
    assert.equal(await hydration.locator('#ca-gradebook tbody tr').count(),1);
    assert.deepEqual(JSON.parse(await hydration.evaluate(k=>localStorage.getItem(k),storageKey)),[originalRow]);
    await hydration.reload();
    await hydration.locator('#ca-gradebook tbody tr').first().waitFor();
    assert.equal(await hydration.locator('#ca-gradebook tbody tr').count(),1);
    await hydrationContext.close();
    console.log('PASS strict saved-journal hydration and concurrent backup/report duplicate protection');
    // Real browser bank persistence: competing tabs, failed writes and raw recovery.
    const bankContext=await browser.newContext({serviceWorkers:'block'});
    await bankContext.addInitScript(()=>localStorage.setItem('pp-lang','en'));
    const bankA=await bankContext.newPage(),bankB=await bankContext.newPage();
    await Promise.all([bankA.goto(base+'/teachers.html#tp-question-bank'),bankB.goto(base+'/teachers.html#tp-question-bank')]);
    for (const page of [bankA,bankB]) {
      await page.locator('#qb-list input[type=checkbox]').first().check();
    }
    const packKey='pp-teacher-question-packs-v1';
    await bankA.locator('#qb-title').fill('Browser pack one');
    await bankA.locator('#qb-save').click();
    await bankA.locator('#qb-saved').filter({hasText:'Browser pack one'}).waitFor();
    await bankB.locator('#qb-status').filter({hasText:'Another tab changed'}).waitFor();
    assert.equal(await bankB.locator('#qb-save').isDisabled(),true);
    assert.equal(await bankB.locator('#qb-export').isDisabled(),false);
    await bankA.evaluate(key=>{
      const write=Storage.prototype.setItem;
      window.restorePackWrite=()=>{Storage.prototype.setItem=write};
      Storage.prototype.setItem=function(k,v){
        if(k===key) throw new DOMException('Full','QuotaExceededError');
        return write.call(this,k,v);
      };
    },packKey);
    await bankA.locator('#qb-title').fill('Rejected pack');
    await bankA.locator('#qb-save').click();
    await bankA.locator('#qb-status').filter({hasText:'Could not save question packs'}).waitFor();
    await bankA.evaluate(()=>window.restorePackWrite());
    await bankA.locator('#qb-title').fill('Browser pack two');
    await bankA.locator('#qb-save').click();
    await bankA.locator('#qb-saved').filter({hasText:'Browser pack two'}).waitFor();
    assert.deepEqual(JSON.parse(await bankA.evaluate(k=>localStorage.getItem(k),packKey)).map(x=>x.title),
      ['Browser pack two','Browser pack one']);
    const brokenPack='{"broken":';
    await bankA.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:packKey,raw:brokenPack});
    await bankA.reload();
    await bankA.locator('#qb-status').filter({hasText:'Saved question packs are damaged'}).waitFor();
    const damagedCopy=await download(bankA,'[data-qb-recover]');
    assert.equal(damagedCopy.buffer.toString(),brokenPack);
    assert.equal(await bankA.evaluate(k=>localStorage.getItem(k),packKey),brokenPack);
    await bankA.locator('#qb-list input[type=checkbox]').first().check();
    assert.equal(await bankA.locator('#qb-save').isDisabled(),true);
    assert.equal(await bankA.locator('#qb-export').isDisabled(),false);
    await bankContext.close();
    console.log('PASS question pack storage in two real browser tabs, quota rollback and exact damaged copy download');

    console.log('PASS gradebook backup, merge, duplicate, malformed and oversized files, inert text, and storage rollback');
    console.log('PASS custom assessment: authoring, recovery, inclusive score, expiry once, gradebook and key reload, stale-tab/dedup/invalid input');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
