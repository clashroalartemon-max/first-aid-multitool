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
    console.log('PASS custom assessment: authoring, recovery, inclusive score, expiry once, gradebook and key reload, stale-tab/dedup/invalid input');
  } finally {await browser.close();}
}
run().catch(error=>{console.error(error);process.exitCode=1;});
