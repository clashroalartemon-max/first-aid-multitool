/* Integrated private candidate: common journal/consent transaction helper.
 * All cooperating journal/consent writers would need to call this API.
 * It cannot protect against older non-cooperating localStorage writers.
 */
(function(root){
 "use strict";
 var KEY="pp-classroom-v1",CONSENT="pp-classroom-consent",LOCK="pp-classroom-journal-mutation-v2",REV="_ppMutationRevision";
 function stable(v){
  if(v===null||typeof v!=="object")return JSON.stringify(v);
  if(Array.isArray(v))return "["+v.map(stable).join(",")+"]";
  return "{"+Object.keys(v).sort().map(function(k){return JSON.stringify(k)+":"+stable(v[k]);}).join(",")+"}";
 }
 function clone(x){return JSON.parse(JSON.stringify(x));}
 function fail(reason,extra){return Object.assign({ok:false,durable:false,changed:false,reason:reason},extra||{});}
 function create(deps){
  var storage=deps.storage,locks=deps.locks,core=deps.core,random=deps.randomRevision;
  function bytes(){
   try{return {ok:true,raw:storage.getItem(KEY),consent:storage.getItem(CONSENT)};}
   catch(e){return fail("read-denied");}
  }
  function inspect(){
   var observed=bytes();
   if(!observed.ok)return observed;
   var raw=observed.raw,consent=observed.consent,state,revision=null,legacy=false;
   if(consent!==null&&consent!=="1")return fail("invalid-consent",observedFields(observed));
   if(consent===null&&raw!==null)return fail("orphaned-after-revocation",observedFields(observed));
   if(raw===null)return {ok:true,raw:raw,consent:consent,revision:null,legacy:true,state:core.blank()};
   try{
    var wire=core.parseStoredJson(raw);
    if(!wire||typeof wire!=="object"||Array.isArray(wire)||Object.keys(wire).some(function(k){return k!=="version"&&k!=="sessions"&&k!==REV;}))throw Error("unknown shape");
    if(Object.hasOwn(wire,REV)){
     if(typeof wire[REV]!=="string"||!/^tx-[a-f0-9]{32}$/.test(wire[REV]))throw Error("revision");
     revision=wire[REV];delete wire[REV];
    }else legacy=true;
    state=core.normalizeState(wire);
    if(stable(wire)!==stable(state))return fail("migration-required",Object.assign(observedFields(observed),{revision:revision}));
   }catch(e){return fail("corrupt-or-unknown-journal",observedFields(observed));}
   return {ok:true,raw:raw,consent:consent,revision:revision,legacy:legacy,state:clone(state)};
  }
  function observedFields(x){return {raw:x.raw,consent:x.consent};}
  function same(a,b){return !!a&&!!b&&Object.hasOwn(a,"raw")&&Object.hasOwn(a,"consent")&&a.raw===b.raw&&a.consent===b.consent;}
  function currentCheck(opts){try{return !opts.contextCheck||opts.contextCheck()===true;}catch(e){return false;}}
  function lock(fn){
   if(!locks||typeof locks.request!=="function")return Promise.resolve(fail("lock-unavailable"));
   try{return Promise.resolve(locks.request(LOCK,{mode:"exclusive"},fn)).catch(function(){return fail("lock-denied");});}
   catch(e){return Promise.resolve(fail("lock-denied"));}
  }
  function check(opts,allowInvalid){
   if(!opts||!opts.expected||!currentCheck(opts))return fail("stale-context");
   var now=inspect();
   if(!Object.hasOwn(now,"raw"))return now;
   if(!same(opts.expected,now))return fail("stale-bytes");
   if(opts.expected.revision!==undefined&&now.revision!==undefined&&opts.expected.revision!==now.revision)return fail("stale-revision");
   if(!allowInvalid&&!now.ok)return now;
   return {ok:true,now:now};
  }
  function select(draft,opts){
   var session=null,student=null;
   if(opts.sessionId!=null){
    session=draft.sessions.find(function(s){return s.id===opts.sessionId;});
    if(!session)throw Error("stale-session");
   }
   if(opts.studentCode!=null){
    if(!session)throw Error("stale-student");
    student=session.students.find(function(s){return s.code.toLocaleLowerCase()===String(opts.studentCode).toLocaleLowerCase();});
    if(!student)throw Error("stale-student");
   }
   if(opts.stage!=null&&["pre","post","practice"].indexOf(opts.stage)===-1)throw Error("invalid-stage");
   return {session:session,student:student,stage:opts.stage||null};
  }
  function encode(state){
   var token=random();
   if(typeof token!=="string"||!/^tx-[a-f0-9]{32}$/.test(token))throw Error("invalid revision token");
   return {revision:token,raw:JSON.stringify(Object.assign({},state,{[REV]:token}))};
  }
  function verifiedCommit(raw,consent,metadata){
   var read=bytes();
   if(!read.ok)return fail("verification-unavailable",{mayHaveCommitted:true});
   if(read.raw!==raw||read.consent!==consent)return fail("changed-by-noncooperating-writer",{mayHaveCommitted:true});
   var snap=inspect();
   if(!snap.ok||!same(read,snap))return fail("verification-unavailable",{mayHaveCommitted:true});
   return {ok:true,durable:true,changed:true,reason:"committed",snapshot:snap,metadata:metadata};
  }
  function mutate(opts,mutator){
   if(typeof mutator!=="function")return Promise.resolve(fail("invalid-mutator"));
   return lock(function(){
    var checked=check(opts,false);if(!checked.ok)return checked;
    var now=checked.now;if(now.consent!=="1")return fail("consent-required");
    var draft=clone(now.state),ctx,metadata,next,wire;
    try{ctx=select(draft,opts);}catch(e){return fail(e.message);}
    try{
     metadata=mutator(draft,ctx);
     // Do not await prompts, file I/O or user interaction while holding lock.
     if(metadata&&typeof metadata.then==="function"){Promise.resolve(metadata).catch(function(){});return fail("async-mutator-not-supported");}
     next=core.normalizeState(draft);
     if(stable(draft)!==stable(next))return fail("normalization-would-change-draft");
    }catch(e){return fail("invalid-candidate");}
    if(!currentCheck(opts))return fail("stale-context");
    var before=bytes();if(!before.ok)return before;
    if(!same(now,before))return fail("stale-before-write");
    if(stable(now.state)===stable(next))return {ok:true,durable:true,changed:false,reason:"no-op",snapshot:now,metadata:metadata};
    try{wire=encode(next);if(wire.revision===now.revision)return fail("revision-collision");storage.setItem(KEY,wire.raw);}
    catch(e){return fail("durable-write-failed",opts.allowTemporary?{temporaryCandidate:clone(next),temporaryBaseline:now,metadata:metadata}:null);}
    return verifiedCommit(wire.raw,"1",metadata);
   });
  }
  function enable(opts){
   return lock(function(){
    var checked=check(opts,true);if(!checked.ok)return checked;
    var now=checked.now;
    if(opts.confirmed!==true)return fail("confirmation-required");
    // A residual after revoked/failed consent is never silently revived.
    // A new, explicit consent confirmation may restore exactly valid bytes.
    if(now.raw!==null&&now.consent===null&&opts.restoreOrphan===true&&now.reason==="orphaned-after-revocation"){
     var restored;
     try{
      var source=core.parseStoredJson(now.raw);
      if(!source||typeof source!=="object"||Array.isArray(source)||Object.keys(source).some(function(k){return k!=="version"&&k!=="sessions"&&k!==REV;}))throw Error("shape");
      if(Object.hasOwn(source,REV)){if(typeof source[REV]!=="string"||!/^tx-[a-f0-9]{32}$/.test(source[REV]))throw Error("revision");delete source[REV];}
      restored=core.normalizeState(source);if(stable(source)!==stable(restored))return fail("migration-required");
     }catch(e){return fail("corrupt-or-unknown-journal");}
     if(!currentCheck(opts))return fail("stale-context");
     var observed=bytes();if(!observed.ok)return observed;if(!same(now,observed))return fail("stale-before-write");
     try{storage.setItem(CONSENT,"1");}catch(e){return fail("consent-write-failed",opts.allowTemporary?{temporaryCandidate:clone(restored),temporaryBaseline:now}:null);}
     return verifiedCommit(now.raw,"1",{enabled:true,recovered:true});
    }
    if(!now.ok)return now;
    if(now.raw!==null||now.consent!==null)return fail("already-enabled-or-residual");
    var wire,initial;try{initial=core.normalizeState(opts.initialState||core.blank());wire=encode(initial);}catch(e){return fail("invalid-revision");}
    if(!currentCheck(opts))return fail("stale-context");
    var before=bytes();if(!before.ok)return before;if(!same(now,before))return fail("stale-before-write");
    try{storage.setItem(CONSENT,"1");}catch(e){return fail("consent-write-failed",opts.allowTemporary?{temporaryCandidate:clone(initial),temporaryBaseline:now}:null);}
    try{storage.setItem(KEY,wire.raw);}
    catch(e){
     // User chose to enable, but journal was not saved. Compensate only
     // when exact newly written marker and absent journal remain observed.
     var observed=bytes();
     if(opts.allowTemporary&&observed.ok&&observed.raw===null&&observed.consent==="1")return fail("enable-journal-write-failed",{temporaryCandidate:clone(initial),temporaryBaseline:inspect(),partial:false});
     if(observed.ok&&observed.raw===null&&observed.consent==="1"){
      try{storage.removeItem(CONSENT);}catch(err){}
     }
     var final=bytes();
     return fail("enable-journal-write-failed",{partial:!final.ok||final.consent!==null||final.raw!==null});
    }
    return verifiedCommit(wire.raw,"1",{enabled:true});
   });
  }
  function temporaryMutate(opts,mutator){
   return lock(function(){
    if(!opts||!opts.expected||!currentCheck(opts))return fail("stale-context");
    var now=bytes();if(!now.ok)return now;
    if(!same(opts.expected,now))return fail("stale-bytes");
    var draft,ctx,metadata,next;
    try{
     draft=clone(opts.expected.state);ctx=select(draft,opts);metadata=mutator(draft,ctx);
     if(metadata&&typeof metadata.then==="function")return fail("async-mutator-not-supported");
     next=core.normalizeState(draft);if(stable(draft)!==stable(next))return fail("normalization-would-change-draft");
    }catch(e){return fail("invalid-candidate");}
    if(!currentCheck(opts))return fail("stale-context");
    var after=bytes();if(!after.ok)return after;if(!same(now,after))return fail("stale-before-write");
    function temporary(baseline){return {ok:true,durable:false,temporary:true,changed:stable(opts.expected.state)!==stable(next),reason:"temporary",state:next,temporaryBaseline:baseline,metadata:metadata};}
    // Ordinary user-initiated edits may retry the previously confirmed
    // temporary draft on the same observed baseline. Batch never uses this.
    if(opts.allowTemporary!==true)return temporary(now);
    var wire;try{wire=encode(next);if(wire.revision===opts.expected.revision)return fail("revision-collision");}catch(e){return fail("invalid-revision");}
    if(now.consent===null){try{storage.setItem(CONSENT,"1");}catch(e){return temporary(now);}}
    else if(now.consent!=="1")return fail("consent-required");
    var baseline=bytes();if(!baseline.ok)return fail("verification-unavailable",{mayHaveCommitted:true});
    if(baseline.raw!==now.raw||baseline.consent!=="1")return fail("stale-before-write");
    try{storage.setItem(KEY,wire.raw);}catch(e){var observed=bytes();if(observed.ok&&same(observed,baseline))return temporary(baseline);return fail("verification-unavailable",{mayHaveCommitted:true});}
    return verifiedCommit(wire.raw,"1",metadata);
   });
  }
  function revoke(opts){
   return lock(function(){
    // Explicit revocation may remove corrupt or orphaned bytes; never parse
    // them into usable state. Confirmation and captured bytes are required.
    var checked=check(opts,true);if(!checked.ok)return checked;
    var now=checked.now;
    if(opts.confirmed!==true)return fail("confirmation-required");
    if(!currentCheck(opts))return fail("stale-context");
    var before=bytes();if(!before.ok)return before;if(!same(now,before))return fail("stale-before-write");
    try{if(now.consent!==null)storage.removeItem(CONSENT);}catch(e){return fail("consent-removal-failed");}
    var marker=bytes();
    if(!marker.ok||marker.consent!==null)return fail("consent-removal-unverified",{mayHaveCommitted:true});
    // A noncooperating old tab might have changed the journal independently.
    if(marker.raw!==now.raw)return fail("revoked-journal-changed",{revoked:true,residual:marker.raw!==null});
    try{if(marker.raw!==null)storage.removeItem(KEY);}catch(e){return fail("revoked-journal-removal-failed",{revoked:true,residual:true});}
    var after=bytes();
    if(!after.ok||after.consent!==null||after.raw!==null)return fail("revocation-unverified",{revoked:true,residual:!after.ok||after.raw!==null});
    return {ok:true,durable:true,changed:now.raw!==null||now.consent!==null,reason:"revoked",revoked:true,residual:false};
   });
  }
  return {snapshot:inspect,mutate:mutate,temporaryMutate:temporaryMutate,enable:enable,revoke:revoke,lockName:LOCK,journalKey:KEY,consentKey:CONSENT,revisionKey:REV};
 }
 root.PP_JOURNAL_TX_PROTOTYPE={create:create};
})(typeof window!=="undefined"?window:globalThis);

/* Local-only classroom register. No names, accounts, network requests or server storage. */
(function () {
  "use strict";
  var core = window.PP_CLASSROOM_CORE, root = document.getElementById("pp-classroom");
  if (!root) return;
  if (!core) {
    var missingStatus = document.getElementById("pc-status");
    if (missingStatus) missingStatus.textContent = "Журнал не запущен: не загрузился модуль данных. Обновите страницу без кэша и попробуйте снова.";
    return;
  }
  var KEY = "pp-classroom-v1", CONSENT = "pp-classroom-consent", state = core.blank(), activeId = "", enabled = false;
  var memoryStore = Object.create(null), pendingScenarioImport = null, readBlock = "";
  var durableJournal = null, durableConsent = null, acceptedJournal = JSON.stringify(state), conflict = "";
  var stateEpoch=0,selectionEpoch=0,scenarioRequestEpoch=0,restoreRequestEpoch=0,pendingMutations=0,sessionCreatePending=false;
  root.dataset.journalPending="false";
  function pendingDelta(delta){pendingMutations+=delta;root.dataset.journalPending=String(pendingMutations>0);root.setAttribute("aria-busy",String(pendingMutations>0));syncAuthoringAvailability();}
  var txLocks;try{txLocks=navigator.locks;}catch(e){}
  var tx=window.PP_JOURNAL_TX_PROTOTYPE.create({
    storage:{getItem:function(k){return localStorage.getItem(k);},setItem:function(k,v){localStorage.setItem(k,v);},removeItem:function(k){localStorage.removeItem(k);}},
    locks:txLocks,core:core,randomRevision:function(){return "tx-"+Array.from(crypto.getRandomValues(new Uint8Array(16)),function(b){return b.toString(16).padStart(2,"0");}).join("");}
  });
  var conflictNotice = document.createElement("p"), revokedFromFocus = null, removalFailed = false;
  conflictNotice.id = "pc-conflict-status";
  conflictNotice.hidden = true;
  conflictNotice.tabIndex = -1;
  conflictNotice.setAttribute("role", "alert");
  var status = root.querySelector("#pc-status"), consent = root.querySelector("#pc-consent"), sessionForm = root.querySelector("#pc-session-form"), studentForm = root.querySelector("#pc-student-form"), sessionSelect = root.querySelector("#pc-session"), roster = root.querySelector("#pc-roster"), rosterSearch = root.querySelector("#pc-roster-search"), rosterCount = root.querySelector("#pc-roster-count"), printArea = root.querySelector("#pc-print-area"), fileInput = root.querySelector("#pc-import-file"), scenarioStudentSelect = root.querySelector("#pc-scenario-student"), scenarioStageSelect = root.querySelector("#pc-scenario-stage"), scenarioImportButton = root.querySelector("#pc-scenario-import"), scenarioFileInput = root.querySelector("#pc-scenario-file");
  // The live pending indication is outside the aria-busy journal so that
  // assistive technology can announce progress before the durable result.
  var authoringStatus=document.createElement("p"),participantNote=document.createElement("p");
  authoringStatus.id="pc-authoring-status";authoringStatus.className="pc-note";
  authoringStatus.setAttribute("role","status");authoringStatus.setAttribute("aria-live","polite");authoringStatus.setAttribute("aria-atomic","true");
  authoringStatus.style.margin="0";
  root.insertAdjacentElement("beforebegin",authoringStatus);
  participantNote.id="pc-participant-prerequisite";participantNote.className="pc-note";participantNote.hidden=true;
  studentForm.insertAdjacentElement("beforebegin",participantNote);
  var createButton=sessionForm.querySelector("button[type=submit]");
  function authoringMessage(){
    if(sessionCreatePending)return localJournalMessage({ru:"Создание занятия ещё не завершено. Дождитесь подтверждения перед добавлением кодов.",en:"The session is still being created. Wait for confirmation before adding codes.",zh:"课程仍在创建中。请等待确认后再添加代码。"});
    if(pendingMutations)return localJournalMessage({ru:"Операция с журналом ещё выполняется. Дождитесь подтверждения сохранения.",en:"A journal operation is still in progress. Wait for confirmation before proceeding.",zh:"日志操作仍在进行中。请等待保存确认。"});
    return "";
  }
  function syncAuthoringAvailability(){
    var ready=enabled&&!readBlock&&!conflict&&!!active()&&!sessionCreatePending;
    [root.querySelector("#pc-student-code"),studentForm.querySelector("button[type=submit]"),root.querySelector("#pc-student-codes-bulk"),root.querySelector("#pc-student-bulk-add")].forEach(function(el){if(el)el.disabled=!ready;});
    if(createButton)createButton.disabled=!!sessionCreatePending;
    if(participantNote){
      participantNote.hidden=ready||!enabled||!!readBlock||!!conflict;
      if(!participantNote.hidden)participantNote.textContent=sessionCreatePending?authoringMessage():localJournalMessage({ru:"Сначала создайте и выберите занятие, затем добавьте коды участников.",en:"Create and select a session before adding participant codes.",zh:"请先创建并选择课程，再添加参与者代码。"});
      else participantNote.textContent="";
    }
    if(authoringStatus){var message=authoringMessage();if(authoringStatus.textContent!==message)authoringStatus.textContent=message;}
  }
  status.insertAdjacentElement("afterend", conflictNotice);
  var lastSession = "", noticeTimer;
  var jump = document.getElementById("pc-jump");
  var notice = document.createElement("div");
  notice.className = "workspace-notice";
  notice.hidden = true;
  document.body.appendChild(notice);
  function showNotice(message, error) {
    notice.textContent = message;
    notice.dataset.state = error ? "error" : "ok";
    notice.hidden = false;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () { notice.hidden = true; }, error ? 8000 : 4000);
  }
  function journalIsTemporary() {
    return Object.hasOwn(memoryStore, KEY) || Object.hasOwn(memoryStore, CONSENT);
  }
  function say(message, error) { if (!status) return; var warning = "ВНИМАНИЕ: временное хранение — данные находятся только в памяти этой вкладки и будут потеряны при её закрытии. Скачайте резервную копию JSON."; var temporary = enabled && journalIsTemporary(); if (temporary && message.indexOf(warning) === -1) message += " " + warning; status.textContent = message; status.setAttribute("data-state", error ? "error" : (temporary ? "warning" : "ok"));
    if (root.querySelector("#pc-analytics").contains(document.activeElement) || pendingScenarioImport) {
      root.querySelector("#pc-import-status").textContent = message;
    }
    if (status.getBoundingClientRect().top < 80 || status.getBoundingClientRect().top > window.innerHeight) showNotice(message, error);
  }
  function esc(value) { return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function localDate() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  var readDeniedMessages = {
    ru: "Браузер не разрешил чтение данных журнала. Журнал и пульт заблокированы; сохранённые данные не изменены. Восстановите доступ к хранилищу и перезагрузите страницу.",
    en: "The browser did not allow the journal data to be read. The journal and control board are locked; saved data has not changed. Restore storage access and reload this page.",
    zh: "浏览器未允许读取日志数据。日志和管理台已锁定；已保存的数据未更改。请恢复存储访问权限并重新加载此页面。"
  };
  function blockJournalRead() { readBlock = "denied"; enabled = false; }
  var conflictMessages = {
    ru: ["Журнал изменён в другой вкладке.", "Не удалось проверить сохранённые данные журнала.", "Изменение не сохранено. Обновите страницу и повторите действие. Если есть временные записи, сначала скачайте копию этой вкладки: она может быть старее текущего журнала."],
    en: ["The journal changed in another tab.", "The saved journal could not be checked.", "The change was not saved. Reload the page and try again. If you have temporary records, download this tab’s copy first: it may be older than the current journal."],
    zh: ["日志已在其他标签页中更改。", "无法检查已保存的日志。", "更改未保存。请重新加载页面后重试。如有临时记录，请先下载此标签页的副本；它可能不是最新的日志。"]
  };
  var unreadableMessages = {
    ru: "Не удалось проверить сохранённый журнал. Изменение не сохранено. Восстановите доступ к хранилищу. Если есть временные записи, сначала скачайте копию JSON из этой вкладки, затем обновите страницу.",
    en: "The saved journal could not be checked. The change was not saved. Restore storage access. If you have temporary records, download this tab’s JSON backup before reloading.",
    zh: "无法检查已保存的日志，更改未保存。请恢复存储访问权限。如有临时记录，请先下载此标签页的 JSON 备份，再重新加载。"
  };
  var consentRemovalErrors = {
    ru: "Браузер не разрешил отключить сохранение. Журнал не удалён.",
    en: "The browser would not let you turn off storage. The journal was not deleted.",
    zh: "浏览器不允许关闭存储。日志未被删除。"
  };
  var journalRemovalErrors = {
    ru: "Сохранение отключено, но журнал остался в хранилище браузера. Чтобы удалить его, восстановите доступ к хранилищу, обновите страницу и нажмите «Удалить остаток журнала». Само обновление ничего не удаляет.",
    en: "Storage was turned off, but the journal is still in the browser. To delete it, restore storage access, reload and choose Delete residual journal. Reloading alone does not delete anything.",
    zh: "存储已关闭，但日志仍在浏览器中。要删除日志，请恢复存储访问权限，重新加载并选择删除残留日志。仅重新加载不会删除任何数据。"
  };
  function localJournalMessage(messages) {
    var lang = window.PP && typeof window.PP.getLang === "function" ? window.PP.getLang() : document.documentElement.lang;
    return messages[lang] || messages.ru;
  }
  var revokedMessages = {
    ru: "Сохранение журнала отключено. Эта вкладка больше не показывает и не выгружает прежние данные. Обновите страницу для продолжения.",
    en: "Journal storage was turned off. This tab no longer displays or exports the old data. Reload the page to continue.",
    zh: "日志存储已关闭。此标签页不再显示或导出旧数据。请重新加载页面后继续。"
  };
  function hideJournalAfterRevocation() {
    // Set the guard before notifying linked modules: the board takes its
    // read-blocked render path, which must not delete or prune its storage.
    var workspace = root.querySelector("#pc-workspace"), liveWorkspace = document.getElementById("pc-live-workspace");
    var previousFocus = document.activeElement;
    if (previousFocus && (workspace.contains(previousFocus) || (liveWorkspace && liveWorkspace.contains(previousFocus)))) revokedFromFocus = previousFocus;
    conflict = "revoked"; enabled = false; activeId = "";
    delete memoryStore[KEY]; delete memoryStore[CONSENT];
    state = core.blank(); acceptedJournal = JSON.stringify(state);stateEpoch++;selectionEpoch++;
    consent.checked = false; consent.disabled = true;
    workspace.hidden = true;
    root.dispatchEvent(new CustomEvent("pp:journal-change"));
  }
  function journalCurrent(quiet) {
    if (readBlock) return false;
    // Compare the actual durable bytes before a change, not the in-memory
    // quota fallback. This is not an atomic compare-and-set.
    if (conflict !== "revoked") {
      try {
        var currentConsent = localStorage.getItem(CONSENT);
        if (durableConsent === "1" && currentConsent !== "1") hideJournalAfterRevocation();
        else if (!conflict && (localStorage.getItem(KEY) !== durableJournal || currentConsent !== durableConsent)) conflict = "stale";
      } catch (error) { if (conflict !== "revoked") conflict = "unreadable"; }
    }
    if (!conflict) return true;
    var messages = localJournalMessage(conflictMessages);
    var message = conflict === "revoked" ? localJournalMessage(removalFailed ? journalRemovalErrors : revokedMessages)
      : (conflict === "stale" ? messages[0] + " " + messages[2] : localJournalMessage(unreadableMessages));
    if (conflictNotice.textContent !== message) {
      conflictNotice.textContent = message;
      conflictNotice.hidden = false;
    }
    var refocus = revokedFromFocus && (document.activeElement === revokedFromFocus || document.activeElement === document.body);
    revokedFromFocus = null;
    if (refocus) conflictNotice.focus();
    else if (!quiet) say(message, true);
    return false;
  }
  function journalCanExport(backup) {
    if(journalCurrent()){
      if(!enabled)return false;
      if(pendingMutations&&backup!==true){say(localJournalMessage({ru:"Дождитесь завершения операции с журналом перед экспортом или печатью.",en:"Wait for the journal operation to finish before exporting or printing.",zh:"请等待日志操作完成后再导出或打印。"}),true);return false;}
      return true;
    }
    if (backup !== true || !enabled || (conflict !== "stale" && conflict !== "unreadable")) return false;
    // Keep writes frozen, but let the user salvage accepted temporary records
    // once durable consent and journal reads are available again.
    try {
      var marker = localStorage.getItem(CONSENT);
      var temporaryConsent = durableConsent === null && marker === null && memoryStore[CONSENT] === "1";
      if (marker !== "1" && !temporaryConsent) { journalCurrent(); return false; }
      localStorage.getItem(KEY);
      if (localStorage.getItem(CONSENT) !== marker) { journalCurrent(); return false; }
      return true;
    } catch (error) { say(localJournalMessage(unreadableMessages), true); return false; }
  }
  function rawGet(key) {
    return Object.hasOwn(memoryStore, key) ? memoryStore[key] : localStorage.getItem(key);
  }
  function safeGet(key) {
    try { return rawGet(key); }
    catch (e) { return null; }
  }
  // Only the independent active-selection preference uses synchronous
  // storage. Journal and consent writes are owned by the common lock API.
  function safeSet(key,value){if(key===KEY||key===CONSENT)return false;try{localStorage.setItem(key,value);delete memoryStore[key];return true;}catch(e){memoryStore[key]=String(value);return true;}}
  function safeRemove(key){if(key===KEY||key===CONSENT)return;try{localStorage.removeItem(key);}catch(e){}delete memoryStore[key];}
  function copyState(x){return JSON.parse(JSON.stringify(x));}
  // Page-local guard before the shared settings picker reloads. Do not
  // promise that OS/browser can always prevent closing an in-flight page.
  document.addEventListener("change",function(event){
    var picker=event.target;
    if(!pendingMutations||!picker||!picker.matches||!picker.matches("[data-lang-select]"))return;
    var current=document.documentElement.lang;
    if(picker.value===current)return;
    event.preventDefault();event.stopImmediatePropagation();picker.value=current;
    say(localJournalMessage({ru:"Язык не изменён. Дождитесь завершения операции журнала или проверки пульта.",en:"Language unchanged. Wait for the journal operation or control-board verification to finish.",zh:"语言未切换。请等待日志操作或课堂控制台核验完成。"}),true);
  },true);
  window.addEventListener("beforeunload",function(event){if(pendingMutations>0){event.preventDefault();event.returnValue="";}});
  document.addEventListener("pp:teacher-draft-check",function(event){
    var detail=event.detail;
    if(!detail||!enabled)return;
    // Existing journal guards own language changes while a mutation is
    // pending or temporary journal records exist. Do not add a redundant
    // journal-only prompt before those guards. Manual reload still protects
    // unsent fields independently.
    if(detail.reason==="language"&&(pendingMutations>0||(journalIsTemporary()&&state.sessions.length)))return;
    var fields=[root.querySelector("#pc-group"),root.querySelector("#pc-title"),root.querySelector("#pc-date")];
    var dirty=hasUnsubmittedCodes()||fields.some(function(field){return field.value!==field.defaultValue;});
    if(dirty){detail.dirty=true;detail.journal=true;}
  });
  async function markPultAfterJournal(live,lessonId,assignmentId,studentCode,reportId){
    pendingDelta(1);
    try{return await live.markAssignmentReportDurable(lessonId,assignmentId,studentCode,reportId);}
    catch(e){return false;}finally{pendingDelta(-1);}
  }
  function observedSame(snapshot){
    try{return snapshot&&localStorage.getItem(KEY)===snapshot.raw&&localStorage.getItem(CONSENT)===snapshot.consent;}catch(e){return false;}
  }
  function txFail(reason,extra){return Object.assign({ok:false,durable:false,changed:false,reason:reason},extra||{});}
  function capture(){
    if(!enabled||!journalCurrent())return txFail("stale-context");
    var snap=tx.snapshot(),temporary=journalIsTemporary();
    if(temporary){
      var expected={raw:durableJournal,consent:durableConsent};
      if(!observedSame(expected))return txFail("stale-bytes");
      return {ok:true,raw:durableJournal,consent:durableConsent,revision:snap.revision||null,state:copyState(state),temporary:true,epoch:stateEpoch,selectionEpoch:selectionEpoch};
    }
    if(!snap.ok||snap.raw!==durableJournal||snap.consent!==durableConsent)return txFail(snap.reason||"stale-bytes");
    return Object.assign({},snap,{state:copyState(state),temporary:false,epoch:stateEpoch,selectionEpoch:selectionEpoch});
  }
  function adoptDurable(outcome){
    var wasTemporary=journalIsTemporary(),now=tx.snapshot();
    if(!now.ok||!outcome.snapshot||now.raw!==outcome.snapshot.raw||now.consent!==outcome.snapshot.consent||now.revision!==outcome.snapshot.revision){
      journalCurrent();return txFail("committed-but-newer-data",{mayHaveCommitted:true});
    }
    state=copyState(now.state);durableJournal=now.raw;durableConsent=now.consent;acceptedJournal=JSON.stringify(state);
    delete memoryStore[KEY];delete memoryStore[CONSENT];enabled=now.consent==="1";stateEpoch++;
    if(wasTemporary!==journalIsTemporary())root.dispatchEvent(new CustomEvent("pp:journal-change"));
    return outcome;
  }
  function adoptTemporary(candidate,baseline,metadata){
    var wasTemporary=journalIsTemporary();
    if(!candidate||!observedSame(baseline))return txFail("stale-bytes");
    state=copyState(candidate);durableJournal=baseline.raw;durableConsent=baseline.consent;
    memoryStore[KEY]=JSON.stringify(state);if(baseline.consent===null)memoryStore[CONSENT]="1";else delete memoryStore[CONSENT];
    acceptedJournal=JSON.stringify(state);enabled=true;stateEpoch++;
    if(wasTemporary!==journalIsTemporary())root.dispatchEvent(new CustomEvent("pp:journal-change"));
    return {ok:true,durable:false,temporary:true,changed:true,reason:"temporary",metadata:metadata};
  }
  function mutationNotice(result){
    if(result.ok){if(result.temporary)say("Изменение принято во временной копии.",false);return;}
    if(result.mayHaveCommitted){conflict="stale";say("Не удалось подтвердить текущее сохранение. Возможно, запись уже была сохранена. Обновите страницу перед повторной попыткой.",true);return;}
    if(/^stale|changed-by/.test(result.reason)){journalCurrent();say("Занятие, этап или данные изменились. Действие не сохранено; повторите его после проверки журнала.",true);return;}
    if(result.reason==="lock-unavailable"||result.reason==="lock-denied"){say("Безопасная блокировка журнала недоступна. Изменение не записано.",true);return;}
    if(result.reason==="migration-required"||result.reason==="corrupt-or-unknown-journal"){say("Формат сохранённой копии требует восстановления. Данные не перезаписаны.",true);return;}
    say("Не удалось сохранить изменение журнала. Исходные данные не заменены.",true);
  }
  async function mutate(options,callback){
    var expected=options&&options.expected;
    function notify(result){
      // A superseded file operation that provably did not commit must not
      // overwrite the status of the newer selected file. Storage conflicts
      // and potentially committed outcomes remain visible.
      if(result.reason==="stale-context"&&!result.mayHaveCommitted&&options&&options.noticeCurrent&&options.noticeCurrent()===false){journalCurrent(true);return;}
      mutationNotice(result);
    }
    if(!expected||!expected.ok||!enabled||!journalCurrent()){var bad=txFail("stale-context");notify(bad);return bad;}
    var ownCheck=options.contextCheck,target=options.sessionId;
    function current(){return enabled&&!conflict&&!readBlock&&expected.epoch===stateEpoch&&expected.selectionEpoch===selectionEpoch&&
      (!target||activeId===target)&&(!ownCheck||ownCheck()===true);}
    var opts=Object.assign({},options,{contextCheck:current});
    if(!current()){var stale=txFail("stale-context");notify(stale);return stale;}
    var outcome;pendingDelta(1);try{
    if(expected.temporary){
      if(!options.allowTemporary){outcome=txFail("temporary-not-allowed");notify(outcome);return outcome;}
      outcome=await tx.temporaryMutate(opts,callback);
      if(outcome.ok&&outcome.durable)outcome=adoptDurable(outcome);
      else if(outcome.ok&&current())outcome=adoptTemporary(outcome.state,outcome.temporaryBaseline,outcome.metadata);
      else if(outcome.ok)outcome=txFail("stale-context");
    }else{
      outcome=await tx.mutate(opts,callback);
      if(outcome.ok){outcome=adoptDurable(outcome);}
      else if(options.allowTemporary&&outcome.temporaryCandidate&&current())outcome=adoptTemporary(outcome.temporaryCandidate,outcome.temporaryBaseline,outcome.metadata);
    }
    notify(outcome);return outcome;
    }finally{pendingDelta(-1);}
  }
  async function changeJournal(callback,options){
    var opts=Object.assign({expected:capture(),allowTemporary:true},options||{});
    return (await mutate(opts,callback)).ok;
  }
  async function enableJournal(initialState,restoreOrphan){
    var snapshot=tx.snapshot(),epoch=selectionEpoch;pendingDelta(1);try{
    var outcome=await tx.enable({expected:snapshot,confirmed:true,initialState:initialState,restoreOrphan:restoreOrphan===true,allowTemporary:true,contextCheck:function(){return !enabled&&epoch===selectionEpoch;}});
    if(outcome.ok)outcome=adoptDurable(outcome);
    else if(outcome.temporaryCandidate&&epoch===selectionEpoch&&!enabled)outcome=adoptTemporary(outcome.temporaryCandidate,outcome.temporaryBaseline);
    mutationNotice(outcome);return outcome.ok;
    }finally{pendingDelta(-1);}
  }
  // Explicit fail closed for any old synchronous caller that was not migrated.
  function save(){state=JSON.parse(acceptedJournal);say("Синхронная запись отключена. Повторите действие через защищённый журнал.",true);return false;}
  function active() { return state.sessions.find(function (s) { return s.id === activeId; }) || null; }
  function createId() { return "lesson-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8); }
  function renderSessions() {
    sessionSelect.innerHTML = state.sessions.length ? state.sessions.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.date + " · " + (s.group || "Группа") + " · " + (s.title || "Занятие")) + "</option>"; }).join("") : '<option value="">Сначала создайте занятие</option>';
    if (activeId && state.sessions.some(function (s) { return s.id === activeId; })) sessionSelect.value = activeId;
    else { activeId = state.sessions.length ? state.sessions[0].id : ""; sessionSelect.value = activeId; }
  }
  function renderRoster() {
    var session = active();
    if (!session) { rosterCount.textContent = ""; roster.innerHTML = '<p class="pc-empty">Пока нет занятия. Создайте занятие, чтобы добавить анонимные коды обучающихся.</p>'; root.querySelector("#pc-session-summary").textContent = "Нет выбранного занятия"; return; }
    var summary = core.stats(session);
    var query = rosterSearch ? rosterSearch.value.trim().toLocaleLowerCase() : "";
    var visibleStudents = session.students.map(function (student, index) { return { student: student, index: index }; }).filter(function (item) { return !query || item.student.code.toLocaleLowerCase().indexOf(query) !== -1; });
    if (rosterCount) rosterCount.textContent = query ? "Показано " + visibleStudents.length + " из " + session.students.length + " участников" : "Участников: " + session.students.length;
    root.querySelector("#pc-session-summary").textContent = session.students.length + " участников · оценено " + summary.assessed + " из " + summary.possible + " критериев" + (summary.percent == null ? "" : " · средний результат по оценённым критериям: " + summary.percent + "%");
    var html = '<div class="pc-table-wrap" role="region" tabindex="0" aria-label="Таблица оценок участников; прокручиваемая область"><table class="pc-table" aria-labelledby="pc-grades"><thead><tr><th scope="col">Код</th>';
    core.rubric.forEach(function (criterion) { html += '<th scope="col">' + esc(criterion.label) + "</th>"; });
    html += '<th scope="col">Баллы</th><th scope="col">Действие</th></tr></thead><tbody>';
    visibleStudents.forEach(function (entry) {
      var student = entry.student, i = entry.index;
      var scored = student.scores.filter(function (x) { return x === 0 || x === 1 || x === 2; }), sum = scored.reduce(function (a, b) { return a + b; }, 0);
      html += '<tr><th scope="row"><button type="button" class="pc-open-card" data-card="' + i +
        '" aria-label="Открыть карточку ' + esc(student.code) + '">' + esc(student.code) + '</button></th>';
      student.scores.forEach(function (score, k) {
        html += '<td><label class="pc-score-label" for="pc-score-' + i + "-" + k + '"><span class="pc-sr-only">' + esc(core.rubric[k].label) + '</span><select id="pc-score-' + i + "-" + k + '" data-student="' + i + '" data-criterion="' + k + '" aria-label="' + esc(student.code + ": " + core.rubric[k].label) + '"><option value=""' + (score == null ? " selected" : "") + '>—</option><option value="0"' + (score === 0 ? " selected" : "") + '>0</option><option value="1"' + (score === 1 ? " selected" : "") + '>1</option><option value="2"' + (score === 2 ? " selected" : "") + '>2</option></select></label></td>';
      });
      html += "<td>" + sum + " / " + (scored.length * 2) + '</td><td><button class="btn ghost pc-remove" type="button" data-remove="' + i + '" aria-label="Удалить код ' + esc(student.code) + '">Удалить</button></td></tr>';
    });
    html += "</tbody></table></div>";
    if (!session.students.length) html += '<p class="pc-empty">Добавьте коды участников. Не вводите ФИО, телефоны, табельные номера и другие персональные данные.</p>';
    else if (!visibleStudents.length) html += '<p class="pc-empty">По этому коду участники не найдены. Проверьте запрос или очистите поиск.</p>';
    roster.innerHTML = html;
  }
  // Roster rows are replaced after durable operations. Remember the currently
  // focused control by stable participant code (not a row index that may move
  // after deletion). Never move focus away from an unrelated field.
  function rememberRosterFocus(session){
    var el=document.activeElement;if(!session||!el||!roster.contains(el))return null;
    if(el.matches(".pc-table-wrap"))return {kind:"region"};
    var kind=el.matches("select[data-student]")?"score":el.matches("[data-card]")?"card":el.matches("[data-remove]")?"remove":"";
    if(!kind)return null;
    var index=Number(el.dataset[kind==="score"?"student":kind]),student=session.students[index];
    return student?{kind:kind,code:student.code,criterion:el.dataset.criterion}:null;
  }
  function restoreRosterFocus(view){
    if(!view)return;
    var session=active(),index=session?session.students.findIndex(function(s){return s.code===view.code;}):-1,target;
    if(view.kind==="region")target=roster.querySelector(".pc-table-wrap");
    else if(index>=0){
      if(view.kind==="score")target=document.getElementById("pc-score-"+index+"-"+view.criterion);
      else target=roster.querySelector("[data-"+view.kind+'="'+index+'"]');
    }
    (target||rosterSearch).focus({preventScroll:true});
  }
  function renderScenarioImporter() {
    if (!scenarioStudentSelect) return;
    var session = active(), previous = scenarioStudentSelect.value;
    scenarioStudentSelect.innerHTML = session && session.students.length ? session.students.map(function (student) {
      return '<option value="' + esc(student.code) + '">' + esc(student.code) + '</option>';
    }).join("") : '<option value="">Сначала добавьте участника</option>';
    if (session && session.students.some(function (student) { return student.code === previous; })) scenarioStudentSelect.value = previous;
  }
  function render() {
    renderSessions();
    if (lastSession !== activeId) {
      rosterSearch.value = "";
      root.querySelector("#pc-import-status").textContent = "";
      root.querySelector("#pc-student-codes-bulk").value = "";
      studentForm.reset();
      lastSession = activeId;
    }
    if (enabled && !conflict) safeSet("pp-classroom-active", activeId);
    else if (!enabled && !readBlock && !conflict) safeRemove("pp-classroom-active");
    renderRoster(); renderScenarioImporter(); consent.checked = enabled;
    root.querySelectorAll("[data-requires-consent]").forEach(function (el) { el.disabled = !enabled; });
    root.querySelector("#pc-workspace").hidden = !enabled;
    root.querySelector("#pc-disabled").hidden = enabled || !!readBlock;
    consent.disabled = root.querySelector("#pc-demo-load").disabled = !!readBlock;
    if (readBlock === "denied") {
      var lang = window.PP && typeof window.PP.getLang === "function" ? window.PP.getLang() : document.documentElement.lang;
      var message = readDeniedMessages[lang] || readDeniedMessages.ru;
      if (status.textContent !== message) say(message, true);
    }
    var session = active(), count = session ? session.students.length : 0;
    var go = document.getElementById("pc-go");
    var reports = session ? session.students.filter(function (student) {
      return (student.scenarioResults || []).some(function (result) { return result.reportId; });
    }).length : 0;
    document.getElementById("pc-current").textContent = session ? session.group + " · " + session.title : "Начало работы";
    document.getElementById("pc-next").hidden = !!readBlock;
    go.hidden = !!readBlock;
    document.getElementById("pc-next").textContent = !enabled ? "Включите журнал или откройте пример занятия."
      : !session ? "Укажите дату, группу и тему первого занятия." : !count ? "Добавьте условные коды курсантов по одному или списком."
      : session.date.split("-").reverse().join(".") + " · Участников " + count + " · Сдали общий отчёт " + reports + " из " + count;
    go.href = !enabled ? "#pp-classroom" : !session ? "#pc-session-form" : !count ? "#pc-student-form" : "#pc-live-control";
    go.textContent = !enabled ? "К журналу" : !session ? "Создать занятие" : !count ? "Добавить курсантов" : "Открыть пульт";
    root.querySelector("#pc-shortcuts").hidden = !count;
    root.querySelectorAll("#pc-analytics button[data-requires-consent]").forEach(function (button) { button.disabled = !count; });
    root.querySelector("#pc-demo-clear").hidden = !state.sessions.some(isDemo);
    syncAuthoringAvailability();
    if (!conflict && (!enabled || journalCurrent(true))) root.dispatchEvent(new CustomEvent("pp:journal-change"));
  }
  // Hide only on screen. Print styles can still address each section directly.
  var panels = ["tp-lesson-builder", "tp-question-bank", "tp-incident-builder", "pc-howto", "teacher-materials", "tp-protocol"];
  function toggleTool(panel, open) {
    panel.classList.toggle("tool-folded", !open);
    panel.previousElementSibling.setAttribute("aria-expanded", String(open));
  }
  panels.forEach(function (id) {
    var panel = document.getElementById(id);
    var trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "tool-toggle";
    trigger.setAttribute("aria-controls", id);
    trigger.textContent = id === "teacher-materials" ? "Готовые планы, критерии и печать тестов" : panel.querySelector("h2").textContent;
    panel.before(trigger);
    toggleTool(panel, false);
    trigger.addEventListener("click", function () { toggleTool(panel, panel.classList.contains("tool-folded")); });
  });
  function jumpTo(id) {
    var target = document.getElementById(id);
    if (!target && id === "pc-card-code") target = studentForm;
    if (!target) return;
    var panel = target.closest(".tool-folded");
    if (panel) toggleTool(panel, true);
    if (target.closest("#pc-workspace") && !enabled) target = readBlock ? status : consent;
    else if (!active() && ["pc-student-form", "pc-grades", "pc-analytics", "pc-analytics-content", "pc-card-code"].includes(id)) target = sessionForm;
    if (!target.hasAttribute("tabindex") && !target.matches("input,button,select")) target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  }
  jump.addEventListener("change", function () { jumpTo(jump.value); jump.value = ""; });
  document.querySelectorAll('.workspace-nav a, #pc-go, .workspace-links a[href^="#"]').forEach(function (link) {
    link.addEventListener("click", function (event) { event.preventDefault(); jumpTo(link.hash.slice(1)); });
  });
  function download(name, type, content) {
    var url = URL.createObjectURL(new Blob([content], { type: type })), a = document.createElement("a");
    a.href = url; a.download = name; a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function printCurrent() {
    if (!journalCanExport()) return;
    var session = active(); if (!session) { say("Сначала выберите занятие.", true); return; }
    var html = '<h1>Лист оценивания практических навыков</h1><p>' + esc(session.date) + " · " + esc(session.group) + " · " + esc(session.title) + "</p><table><thead><tr><th>Код</th>" + core.rubric.map(function (r) { return "<th>" + esc(r.label) + "</th>"; }).join("") + "<th>Баллы</th></tr></thead><tbody>";
    session.students.forEach(function (student) {
      var vals = student.scores.map(function (x) { return x == null ? "—" : String(x); }), scored = student.scores.filter(function (x) { return x === 0 || x === 1 || x === 2; }), sum = scored.reduce(function (a, b) { return a + b; }, 0);
      html += "<tr><th>" + esc(student.code) + "</th>" + vals.map(function (v) { return "<td>" + v + "</td>"; }).join("") + "<td>" + sum + " / " + (scored.length * 2) + "</td></tr>";
    });
    printArea.innerHTML = html + "</tbody></table><p>Учебная форма. Не является документом о квалификации или медицинской аттестации.</p>";
    document.body.classList.add("print-classroom"); window.print();
  }
  function pultDeletionConfirmed(sessionId,all){
    try{
      var raw=localStorage.getItem("pp-live-classroom-v1");if(raw===null)return true;
      // Ambiguous or unrecognized stored boards cannot prove deletion.
      // Keep their bytes for the existing recovery control, not a rewrite.
      var board=core.parseStoredJson(raw);
      if(!board||board.version!==1||!Array.isArray(board.runs)||!board.runs.every(function(run){return run&&typeof run.id==="string"&&typeof run.sessionId==="string"&&Array.isArray(run.participants)&&Array.isArray(run.stages)&&Array.isArray(run.events);}))return false;
      return all?board.runs.length===0:!board.runs.some(function(run){return run.sessionId===sessionId;});
    }catch(e){return false;}
  }
  function deletionNotice(message,sessionId,all,localized){
    var confirmed=pultDeletionConfirmed(sessionId,all);
    var warning=localized?localJournalMessage({ru:" Удаление связанных данных пульта не подтверждено. Проверьте хранилище.",en:" Related control-board data removal is unconfirmed. Check storage.",zh:" 相关控制台数据尚未确认已删除。请检查存储。"}):" Удаление связанных данных пульта не подтверждено. Проверьте хранилище.";
    say(message+(confirmed?"":warning),!confirmed);
  }
  consent.addEventListener("change",async function(){
    if(readBlock||!journalCurrent()){consent.checked=enabled;return;}
    selectionEpoch++;
    if(consent.checked){
      var recover=durableConsent===null&&durableJournal!==null;
      if(recover&&!window.confirm(localJournalMessage({ru:"В браузере остался ранее отключённый журнал. Снова предоставить согласие на доступ к этим сохранённым данным?",en:"A previously disabled journal remains in this browser. Grant consent again to access those saved records?",zh:"此浏览器仍保存先前关闭的日志。是否重新授权访问这些已保存的记录？"}))){consent.checked=false;return;}
      if(!await enableJournal(null,recover)){consent.checked=enabled;return;}
      var residual=root.querySelector("#pc-delete-residual");if(residual)residual.remove();
      render();say(journalIsTemporary()?"Журнал включён во временном режиме: браузер запретил постоянное сохранение. Скачивайте резервную копию перед закрытием вкладки.":"Локальный журнал включён. Данные остаются в этом браузере.");
      return;
    }
    var expected=tx.snapshot(),epoch=selectionEpoch;
    if(state.sessions.length&&!window.confirm("Отключение удалит журнал со всеми занятиями. Скачайте резервную копию перед удалением. Удалить журнал?")){consent.checked=true;return;}
    if(!journalCurrent()){consent.checked=enabled;return;}
    var outcome;pendingDelta(1);try{outcome=await tx.revoke({expected:expected,confirmed:true,contextCheck:function(){return enabled&&epoch===selectionEpoch;}});}finally{pendingDelta(-1);}
    if(!outcome.ok){
      if(outcome.revoked){removalFailed=!!outcome.residual;durableConsent=null;hideJournalAfterRevocation();journalCurrent();return;}
      consent.checked=enabled;say(outcome.reason==="consent-removal-failed"?localJournalMessage(consentRemovalErrors):"Не удалось безопасно отключить журнал; данные не подтверждены как удалённые.",true);return;
    }
    delete memoryStore[KEY];delete memoryStore[CONSENT];durableConsent=null;durableJournal=null;
    enabled=false;state=core.blank();acceptedJournal=JSON.stringify(state);stateEpoch++;activeId="";render();deletionNotice("Сохранение выключено; локальный журнал удалён с этого устройства.",null,true);
  });
  sessionForm.addEventListener("submit", async function (event) {
    event.preventDefault(); if (!enabled || !journalCurrent()) return;
    if(sessionCreatePending){say(authoringMessage(),true);return;}
    if(!noUnsubmittedCodes()||!noUnsubmittedPultDraft())return;
    if (state.sessions.length >= core.limits.sessions) { say("Достигнут лимит в 100 занятий. Экспортируйте архив.", true); return; }
    var dateField=root.querySelector("#pc-date"),groupField=root.querySelector("#pc-group"),titleField=root.querySelector("#pc-title");
    var submitted=[dateField.value,groupField.value,titleField.value];
    var date=submitted[0],group=submitted[1].trim(),title=submitted[2].trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !group || !title) { say("Заполните дату, условное обозначение группы и тему занятия.", true); return; }
    var item = { id: createId(), date: date, group: group, title: title, createdAt: Date.now(), students: [] };
    var expected=capture(),restoreFocus=document.activeElement===createButton,movedFocus=false;
    function trackFocus(event){if(event.target!==createButton&&event.target!==document.body)movedFocus=true;}
    if(restoreFocus)document.addEventListener("focusin",trackFocus);
    sessionCreatePending=true;syncAuthoringAvailability();
    try{
      var pultDraftBlocked=false;
      if(!await changeJournal(function(draft){draft.sessions.unshift(item);},{expected:expected,contextCheck:function(){
        if(hasUnsubmittedCodes())return false;
        if(!noUnsubmittedPultDraft()){pultDraftBlocked=true;return false;}
        return true;
      }})){if(pultDraftBlocked)noUnsubmittedPultDraft();return;}
      if(expected.selectionEpoch===selectionEpoch)activeId = item.id;
      // A delayed durable save must not erase a new session draft typed while waiting.
      if([dateField.value,groupField.value,titleField.value].every(function(value,i){return value===submitted[i];})){sessionForm.reset();dateField.defaultValue=localDate();dateField.value=dateField.defaultValue;}
      render(); say("Занятие создано.");
    }finally{
      sessionCreatePending=false;syncAuthoringAvailability();
      if(restoreFocus){document.removeEventListener("focusin",trackFocus);if(!movedFocus&&document.activeElement===document.body)createButton.focus({preventScroll:true});}
    }
  });
  studentForm.addEventListener("submit", async function (event) {
    event.preventDefault(); if(sessionCreatePending){say(authoringMessage(),true);return;} var session = active(); if (!enabled || !session) { say("Сначала включите журнал и создайте занятие.", true); return; }
    if (!journalCurrent()) return;
    if (session.students.length >= core.limits.students) { say("В одном занятии допускается не более 60 кодов.", true); return; }
    var input = root.querySelector("#pc-student-code"), submitted=input.value, code=submitted.trim(), searchBefore=rosterSearch.value;
    try { core.normalizeState({ version: 1, sessions: [{ id: "check", date: localDate(), group: "", title: "", students: [{ code: code, scores: [null, null, null, null, null] }] }] }); }
    catch (e) { say(e.message, true); return; }
    if (session.students.some(function (s) { return s.code.toLocaleLowerCase() === code.toLocaleLowerCase(); })) { say("Такой код уже есть в занятии.", true); return; }
    if(!await changeJournal(function(draft,ctx){ctx.session.students.push({code:code,scores:[null,null,null,null,null],preTest:null,postTest:null,topicScores:{},quizResults:[],scenarioResults:[]});},{sessionId:session.id}))return;
    var focusOwned=studentForm.contains(document.activeElement);
    if(input.value===submitted)input.value="";
    if(rosterSearch.value===searchBefore)rosterSearch.value="";
    render();if(focusOwned)input.focus({preventScroll:true});say("Код участника добавлен.");
  });
  var bulkAddButton = root.querySelector("#pc-student-bulk-add");
  if (bulkAddButton) bulkAddButton.addEventListener("click", async function () {
    if(sessionCreatePending){say(authoringMessage(),true);return;}
    var session = active(), field = root.querySelector("#pc-student-codes-bulk");
    if (!enabled || !session) { say("Сначала включите журнал и создайте занятие.", true); return; }
    if (!journalCurrent()) return;
    var raw = field ? field.value : "", searchBefore=rosterSearch.value;
    var codes = raw.split(/[\n,;]+/).map(function (value) { return value.trim(); }).filter(Boolean);
    if (!codes.length) { say("Вставьте хотя бы один условный код.", true); return; }
    var existing = Object.create(null), batch = Object.create(null), additions = [];
    session.students.forEach(function (student) { existing[student.code.toLocaleLowerCase()] = true; });
    for (var i = 0; i < codes.length; i++) {
      var code = codes[i], key = code.toLocaleLowerCase();
      try { core.normalizeState({ version: 1, sessions: [{ id: "check", date: localDate(), group: "", title: "", students: [{ code: code, scores: [null, null, null, null, null] }] }] }); }
      catch (error) { say("Код «" + code + "» не принят: " + error.message + " Список не изменён.", true); return; }
      if (!existing[key] && !batch[key]) { batch[key] = true; additions.push(code); }
    }
    if (!additions.length) { say("Новых кодов нет: все уже присутствуют в журнале или повторяются в списке."); return; }
    if (session.students.length + additions.length > core.limits.students) { say("Можно добавить " + (core.limits.students - session.students.length) + " кодов; сократите список. Журнал не изменён.", true); return; }
    if(!await changeJournal(function(draft,ctx){additions.forEach(function(code){ctx.session.students.push({code:code,scores:[null,null,null,null,null],preTest:null,postTest:null,topicScores:{},quizResults:[],scenarioResults:[]});});},{sessionId:session.id}))return;
    if(field&&field.value===raw)field.value="";
    if(rosterSearch.value===searchBefore)rosterSearch.value="";
    render(); say("Добавлено кодов: " + additions.length + ". Повторы и уже существующие коды пропущены.");
  });
  function changeActiveSession(id){
    if(!state.sessions.some(function(s){return s.id===id;}))return false;
    if(activeId===id)return true;
    if(sessionCreatePending){say(authoringMessage(),true);return false;}
    if(!journalCurrent()||!noUnsubmittedCodes())return false;
    if(!noUnsubmittedPultDraft())return false;
    selectionEpoch++;scenarioRequestEpoch++;restoreRequestEpoch++;activeId=id;render();return true;
  }
  sessionSelect.addEventListener("change", function () { if(!changeActiveSession(sessionSelect.value))sessionSelect.value=activeId; });
  scenarioStageSelect.addEventListener("change",function(){selectionEpoch++;scenarioRequestEpoch++;});
  scenarioStudentSelect.addEventListener("change",function(){scenarioRequestEpoch++;});
  if (rosterSearch) rosterSearch.addEventListener("input", renderRoster);
  roster.addEventListener("change", async function (event) {
    var select = event.target.closest("select[data-student]"), session = active(); if (!enabled || !select || !session) return;
    var i = Number(select.dataset.student), k = Number(select.dataset.criterion);
    if (!Number.isInteger(i) || !Number.isInteger(k) || !session.students[i] || k < 0 || k >= core.rubric.length) return;
    var previous = session.students[i].scores[k];
    if (!journalCurrent()) { select.value = previous == null ? "" : previous; return; }
    var nextValue=select.value===""?null:Number(select.value),code=session.students[i].code;
    if(!await changeJournal(function(draft,ctx){ctx.student.scores[k]=nextValue;},{sessionId:session.id,studentCode:code})){if(select.isConnected)select.value=previous==null?"":previous;return;}
    if(activeId!==session.id){render();return;}
    var wrap = roster.querySelector(".pc-table-wrap");if(!wrap){render();return;}var left=wrap.scrollLeft,top=wrap.scrollTop;
    var focused=rememberRosterFocus(session);
    renderRoster();
    var restoredWrap=roster.querySelector(".pc-table-wrap");if(restoredWrap){restoredWrap.scrollLeft=left;restoredWrap.scrollTop=top;}
    restoreRosterFocus(focused);
    root.dispatchEvent(new CustomEvent("pp:grades-change"));
    say(journalIsTemporary()?"Оценка принята во временной копии.":"Оценка сохранена локально.");
  });
  roster.addEventListener("click", async function (event) {
    var link = event.target.closest("[data-card]");
    if (link && active()) {
      var code = active().students[Number(link.dataset.card)].code;
      root.dispatchEvent(new CustomEvent("pp:show-card", { detail: code }));
      jumpTo("pc-card-code");
      return;
    }
    var button = event.target.closest("button[data-remove]"), session = active(); if (!enabled || !button || !session) return;
    var index = Number(button.dataset.remove); if (!Number.isInteger(index) || !session.students[index]) return;
    var expected=capture(),code=session.students[index].code;
    if(!expected.ok||!window.confirm("Удалить код участника и все его результаты из занятия?")||!journalCurrent())return;
    if(!await changeJournal(function(draft,ctx){ctx.session.students=ctx.session.students.filter(function(s){return s.code!==ctx.student.code;});},{expected:expected,sessionId:session.id,studentCode:code}))return;
    var focused=rememberRosterFocus(session);
    render();restoreRosterFocus(focused);say("Код участника удалён.");
  });
  function isDemo(session) { return session.id === "demo-training-90" && session.group === "DEMO-TRAINING"; }
  async function loadDemoJournal() {
    if (!journalCurrent()||!noUnsubmittedCodes()) return;
    if(sessionCreatePending){say(authoringMessage(),true);return;}
    if (!enabled) {
      var raw;
      try { raw = rawGet(KEY); }
      catch (error) { blockJournalRead(); render(); return; }
      if (raw !== null) {
        say("На устройстве есть данные журнала. Сначала включите журнал и сохраните резервную копию.", true);
        return;
      }
    }
    var existing = state.sessions.find(isDemo);
    if (existing) { if(changeActiveSession(existing.id))jumpTo("pc-grades"); return; }
    if(!noUnsubmittedPultDraft())return;
    if (state.sessions.length >= core.limits.sessions || state.sessions.some(function (item) { return item.id === "demo-training-90"; })) {
      say("Для примера нет свободного места или его идентификатор занят.", true); return;
    }
    var now = Date.now(), today = localDate();
    var demo = core.normalizeState({ version: core.version, sessions: [{
      id: "demo-training-90", date: today, group: "DEMO-TRAINING", title: "Демонстрационное занятие — первая помощь", createdAt: now,
      students: [
        { code: "DEMO-01", scores: [2,2,1,2,1], preTest: 45, postTest: 80, topicScores: { cpr: { score: 2, reviewedAt: today }, bleeding: { score: 1, reviewedAt: today } },
          quizResults: [{ file: "test-03-slr-and.json", title: "СЛР и АНД", stage: "pre", score: 5, total: 10, percent: 50, completedAt: now-86400000 }, { file: "test-03-slr-and.json", title: "СЛР и АНД", stage: "post", score: 8, total: 10, percent: 80, completedAt: now }],
          scenarioResults: [{ scenarioId: "demo-bleeding", title: "Контроль кровотечения", stage: "practice", level: 1, chain: false, correct: 3, total: 4, percent: 75, timed: false, elapsedSeconds: 240, completedAt: now, decisions: [{text:"Оценить безопасность",correct:true,comment:"Верное начало.",source:"Демонстрационный пример"},{text:"Оценить состояние",correct:true,comment:"Действие выполнено.",source:"Демонстрационный пример"},{text:"Выбрать способ остановки кровотечения",correct:true,comment:"Выбор соответствует условию.",source:"Демонстрационный пример"},{text:"Передать сведения",correct:false,comment:"Нужно отработать полноту передачи.",source:"Демонстрационный пример"}] }] },
        { code: "DEMO-02", scores: [2,1,2,1,2], preTest: 55, postTest: 70, topicScores: { law: { score: 1, reviewedAt: today } }, quizResults: [], scenarioResults: [] },
        { code: "DEMO-03", scores: [1,1,1,0,1], preTest: 35, postTest: 55, topicScores: { cpr: { score: 0, reviewedAt: today } }, quizResults: [], scenarioResults: [] },
        { code: "DEMO-04", scores: [2,2,2,2,2], preTest: 70, postTest: 90, topicScores: { bleeding: { score: 2, reviewedAt: today } }, quizResults: [], scenarioResults: [] }
      ]
    }] });
    if(!enabled){if(!await enableJournal(demo))return;}else if(!await changeDemoWithoutPultDraft(function(draft){draft.sessions.unshift(demo.sessions[0]);}))return;
    activeId = demo.sessions[0].id; render();
    say(journalIsTemporary() ? "Демонстрационный пример загружен во временный режим. Он исчезнет после закрытия вкладки; экспортируйте резервную копию." : "Демонстрационный пример загружен. Посмотрите таблицу, аналитику и карточки. Удалите пример перед реальной работой.");
  }
  async function clearDemoJournal() {
    if (!enabled || !journalCurrent() || !noUnsubmittedCodes()) return;
    if(sessionCreatePending){say(authoringMessage(),true);return;}
    if(!state.sessions.some(isDemo)){say("Демонстрационных занятий не найдено.");return;}
    if(!noUnsubmittedPultDraft()||!noUnconfirmedDemoBoard())return;
    if(!await changeDemoWithoutPultDraft(function(draft){draft.sessions=draft.sessions.filter(function(session){return !isDemo(session);});},true))return;
    if (!active()) activeId = "";
    render(); deletionNotice(localJournalMessage({ru:"Демонстрационные данные журнала удалены. Реальные занятия не затронуты.",en:"Demo journal data removed. Real sessions are unchanged.",zh:"示范日志数据已删除。实际课程未更改。"}),"demo-training-90",false,true);
  }
  var demoLoad = root.querySelector("#pc-demo-load"), demoClear = root.querySelector("#pc-demo-clear");
  if (demoLoad) demoLoad.addEventListener("click", loadDemoJournal);
  if (demoClear) demoClear.addEventListener("click", clearDemoJournal);
  root.querySelector("#pc-export-csv").addEventListener("click", function () { if (!journalCanExport()) return; download("zhurnal-praktiki.csv", "text/csv;charset=utf-8", core.exportCSV(state)); say("CSV-выгрузка подготовлена. Проверьте файл перед передачей."); });
  root.querySelector("#pc-export-json").addEventListener("click", function () {
    if (!journalCanExport(true)) return;
    var limit = 1000000, body = JSON.stringify(state, null, 2);
    if (new Blob([body]).size > limit) {
      body = JSON.stringify(state);
      if (new Blob([body]).size > limit) {
        var message = {
          ru: "Журнал превышает 1 МБ даже без отступов. Восстанавливаемая копия не создана. Не очищайте журнал и не закрывайте эту вкладку.",
          en: "The journal exceeds 1 MB even without formatting. No restorable backup was created. Do not clear the journal or close this tab.",
          zh: "即使去除格式，日志仍超过 1 MB。未创建可恢复的备份。请勿清除日志或关闭此标签页。"
        };
        say(message[document.documentElement.lang] || message.ru, true);
        return;
      }
    }
    download("zhurnal-praktiki-backup.json", "application/json;charset=utf-8", body);
    say(pendingMutations?localJournalMessage({ru:"Резервная копия JSON подготовлена из уже принятых данных. Ожидающие операции могут не входить в копию; после их завершения скачайте новую.",en:"JSON backup prepared from already accepted data. Pending operations may be missing; download a new copy after they finish.",zh:"已从当前接受的数据生成 JSON 备份。可能不包括待处理操作；完成后请重新下载。"}):"Резервная копия JSON подготовлена.");
  });
  function decodeJournalFile(bytes){
    try{return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);}catch(e){throw new Error("Файл не является корректным UTF-8.");}
  }
  // File ownership is independent of the context epoch: a late reader may
  // finish after a session switch or a newer chooser. It can clear only its
  // own input, never the newer selection or status.
  var pendingRestore=null,restoreInputOwner=null,scenarioInputOwner=null;
  function clearRestoreInput(token){if(restoreInputOwner===token){fileInput.value="";restoreInputOwner=null;}}
  function clearScenarioInput(token){if(scenarioInputOwner===token){scenarioFileInput.value="";scenarioInputOwner=null;}}
  function expectedStillCurrent(expected){
    var now=capture();return !!expected&&expected.ok&&now.ok&&["raw","consent","revision","temporary","epoch","selectionEpoch"].every(function(key){return now[key]===expected[key];});
  }
  function hasUnsubmittedCodes(){return !!(root.querySelector("#pc-student-code").value.trim()||root.querySelector("#pc-student-codes-bulk").value.trim());}
  function replacementDraftNotice(){say(localJournalMessage({ru:"Операция с журналом не выполнена: остались несохранённые коды участников. Добавьте их или очистите поля, затем повторите действие.",en:"Journal operation not performed: unsubmitted participant codes remain. Add or clear them, then try again.",zh:"日志操作未执行：仍有未提交的参与者代码。请添加或清空字段，然后重试。"}),true);}
  function noUnsubmittedCodes(){if(hasUnsubmittedCodes()){replacementDraftNotice();return false;}return true;}
  function noUnsubmittedPultDraft(){
    var board=window.PP_CLASSROOM_LIVE;
    return !board||typeof board.canLeaveBoard!=="function"||board.canLeaveBoard();
  }
  // Demo operations may change the selected board. Keep their extra pult
  // guard local; unrelated journal backup/replacement semantics stay intact.
  function noUnconfirmedDemoBoard(){
    var board=window.PP_CLASSROOM_LIVE;
    return !board||typeof board.canRemoveDemoBoard!=="function"||board.canRemoveDemoBoard();
  }
  async function changeDemoWithoutPultDraft(callback,protectVolatile){
    var pultDraftBlocked=false,check=function(){return noUnsubmittedPultDraft()&&(!protectVolatile||noUnconfirmedDemoBoard());};
    var ok=await changeJournalWithoutDraft(callback,{expected:capture(),contextCheck:function(){
      if(!check()){pultDraftBlocked=true;return false;}
      return true;
    }});
    if(!ok&&pultDraftBlocked)check();
    return ok;
  }
  async function changeJournalWithoutDraft(callback,options){
    if(!noUnsubmittedCodes())return false;
    var changedDraft=false,ownCheck=options.contextCheck;
    var result=await mutate(Object.assign({allowTemporary:true},options,{contextCheck:function(){if(ownCheck&&ownCheck()!==true)return false;if(hasUnsubmittedCodes()){changedDraft=true;return false;}return true;}}),callback);
    if(!result.ok&&changedDraft&&!result.mayHaveCommitted&&(!options.noticeCurrent||options.noticeCurrent()===true))replacementDraftNotice();
    return result.ok;
  }
  root.querySelector("#pc-import-json").addEventListener("click",function(){if(journalCurrent()&&noUnsubmittedCodes()){fileInput.value="";restoreInputOwner=null;pendingRestore={expected:capture(),token:++restoreRequestEpoch};fileInput.click();}});
  fileInput.addEventListener("cancel",function(){if(pendingRestore){pendingRestore=null;restoreRequestEpoch++;}});
  fileInput.addEventListener("change", function () {
    var file=fileInput.files&&fileInput.files[0],restore=pendingRestore;pendingRestore=null;if(!enabled||!file||!restore){fileInput.value="";return;}
    restoreInputOwner=restore.token;
    var size=file.size;
    if (!Number.isSafeInteger(size) || size < 1 || size > 1000000) {
      say(size>1000000?"Файл превышает 1 МБ.":localJournalMessage({ru:"Недопустимый размер файла.",en:"Invalid file size.",zh:"文件大小无效。"}),true);
      clearRestoreInput(restore.token); return;
    }
    var reader = new FileReader();
    reader.onload = async function () {
      try {
        if(!enabled||restore.token!==restoreRequestEpoch||!journalCurrent())return;
        if(!expectedStillCurrent(restore.expected)){say("Контекст импорта изменился. Повторите выбор файла.",true);return;}
        var bytes=reader.result;
        if (!(bytes instanceof ArrayBuffer) || bytes.byteLength!==size) throw new Error(localJournalMessage({
          ru:"Размер прочитанного файла не совпадает с выбранным. Текущий журнал сохранён.",
          en:"The size of the file read does not match the selected file. The current journal is unchanged.",
          zh:"读取的文件大小与所选文件不一致。当前日志未更改。"
        }));
        var imported = core.parseImport(decodeJournalFile(bytes));
        if(!noUnsubmittedCodes())return;
        var guard=pultDeletionGuard(null,true),pultChanged=false;
        if (!window.confirm("Заменить локальный журнал резервной копией? Пульты занятий, которых нет в копии, будут удалены.") || !journalCurrent()) return;
        if(!await changeJournalWithoutDraft(function(draft){draft.sessions=imported.sessions;},{expected:restore.expected,contextCheck:function(){
          if(restore.token!==restoreRequestEpoch)return false;
          if(!guard()){pultChanged=true;return false;}
          return true;
        },noticeCurrent:function(){return restore.token===restoreRequestEpoch;}})){
          if(pultChanged&&restore.token===restoreRequestEpoch)say(localJournalMessage({
            ru:"Пульт изменился после подтверждения замены журнала. Проверьте текущие данные и подтвердите замену заново.",
            en:"The control board changed after journal replacement was confirmed. Review the current data and confirm replacement again.",
            zh:"确认替换日志后管理台发生变化。请检查当前数据并重新确认替换。"
          }),true);
          return;
        }
        activeId = ""; render(); say("Резервная копия импортирована.");
      }
      catch (e) { if(enabled&&restore.token===restoreRequestEpoch)say(e.message || "Не удалось импортировать файл.", true); }
      finally { clearRestoreInput(restore.token); }
    };
    reader.onerror = function () { if(enabled&&restore.token===restoreRequestEpoch&&journalCurrent())say("Не удалось прочитать файл.", true);clearRestoreInput(restore.token); };
    reader.onabort = function(){clearRestoreInput(restore.token);};reader.readAsArrayBuffer(file);
  });
  if (scenarioImportButton && scenarioFileInput) {
    scenarioImportButton.addEventListener("click", function () {
      var session = active(), code = scenarioStudentSelect.value, stage = scenarioStageSelect.value;
      if (!enabled || !session || !session.students.length || !session.students.some(function (student) { return student.code === code; }) || ["pre", "post", "practice"].indexOf(stage) === -1) { say("Сначала включите журнал и выберите занятие, код курсанта и этап практики.", true); return; }
      if (!journalCurrent()) return;
      scenarioFileInput.value="";scenarioInputOwner=null;
      pendingScenarioImport = { sessionId: session.id, studentCode: code, stage: stage, expected:capture(), token:++scenarioRequestEpoch };
      scenarioFileInput.click();
    });
    scenarioFileInput.addEventListener("cancel",function(){if(pendingScenarioImport){pendingScenarioImport=null;scenarioRequestEpoch++;}});
    scenarioFileInput.addEventListener("change", function () {
      var file = scenarioFileInput.files && scenarioFileInput.files[0], importContext = pendingScenarioImport;
      pendingScenarioImport = null;
      if (!enabled || !file){scenarioFileInput.value="";return;}
      if (!importContext) { say("Контекст импорта устарел. Повторите выбор файла.", true); scenarioFileInput.value = ""; return; }
      scenarioInputOwner=importContext.token;
      if (file.size > 150000) { say("Файл результата превышает 150 КБ.", true);clearScenarioInput(importContext.token);return; }
      var reader = new FileReader();
      reader.onload = async function () {
        try {
          if (!journalCurrent()||importContext.token!==scenarioRequestEpoch||scenarioStageSelect.value!==importContext.stage||!importContext.expected.ok)return;
          if(!expectedStillCurrent(importContext.expected)){say("Контекст импорта изменился. Повторите выбор файла.",true);return;}
          var raw = decodeJournalFile(reader.result), parsed, results, code, assignmentTitle = "";
          var probe=core.parseStrictJson(raw,150000,"Файл результата превышает 150 КБ.","Файл не является корректным JSON.");
          if (probe && probe.kind === "pp-scenario-mission-result") {
            parsed = core.parseScenarioMissionResult(raw); results = parsed.results; code = parsed.studentCode; assignmentTitle = parsed.assignmentTitle;
          } else {
            parsed = core.parseScenarioResult(raw); results = [parsed]; code = parsed.studentCode; assignmentTitle = parsed.assignmentTitle;
          }
          var activeSession = active();
          var target = core.resolveImportTarget(state.sessions, activeSession && activeSession.id, importContext, code || importContext.studentCode);
          var session = target.session;
          if (parsed.lessonId && parsed.lessonId !== session.id) throw new Error("Этот отчёт выдан для другого занятия. Выберите исходное занятие в журнале.");
          if (parsed.groupLabel && String(parsed.groupLabel).trim().toLocaleLowerCase() !== String(session.group || "").trim().toLocaleLowerCase()) throw new Error("Этот отчёт относится к группе «" + parsed.groupLabel + "», а выбрана группа «" + (session.group || "не указана") + "». Выберите правильное занятие.");
          var selectedCode = target.student.code;
          if (code) {
            var matched = session.students.find(function (student) { return student.code.toLocaleLowerCase() === code.toLocaleLowerCase(); });
            if (!matched) throw new Error("Код из файла («" + code + "») отсутствует в выбранном занятии. Добавьте этот код или выберите правильный журнал.");
            selectedCode = matched.code;
          }
          var student = session.students.find(function (item) { return item.code === selectedCode; });
          if (!student) throw new Error("Выберите код курсанта для импорта.");
          var live = window.PP_CLASSROOM_LIVE, stage = target.stage;
          if (parsed.reportId && state.sessions.some(function (sessionItem) {
            return sessionItem.students.some(function (studentItem) {
              return (studentItem.scenarioResults || []).some(function (item) { return item.reportId === parsed.reportId; });
            });
          })) {
            // Existing journal report does not authorize a second score write.
            // It may authorize a missing board mark ONLY when the same
            // complete normalized result set is already durable for this
            // exact lesson, participant, stage and issued assignment.
            if (parsed.lessonId === session.id && parsed.assignmentId && live &&
                typeof live.markAssignmentReportDurable === "function" && !journalIsTemporary() && journalCurrent()) {
              var durable = null, board = null;
              try {
                if (localStorage.getItem(CONSENT) === "1" && localStorage.getItem(KEY) === durableJournal) {
                  durable = core.normalizeState(core.parseStoredJson(durableJournal));
                  board = JSON.parse(localStorage.getItem("pp-live-classroom-v1") || "null");
                }
              } catch (_) {}
              var stored = [];
              if (durable) durable.sessions.forEach(function (s) { s.students.forEach(function (p) {
                (p.scenarioResults || []).forEach(function (r) {
                  if (r.reportId === parsed.reportId) stored.push({lesson:s.id,code:p.code,row:r});
                });
              }); });
              var fields = ["scenarioId","title","level","chain","correct","total","percent","timed","elapsedSeconds","completedAt"];
              var exact = stored.length === results.length && stored.every(function (entry) {
                var r = entry.row, incoming = results.find(function (item) { return item.scenarioId === r.scenarioId; });
                return entry.lesson === session.id && entry.code === selectedCode && r.stage === stage &&
                  r.assignmentId === parsed.assignmentId && r.assignmentTitle === assignmentTitle &&
                  incoming && fields.every(function (key) { return r[key] === incoming[key]; }) &&
                  JSON.stringify(r.decisions) === JSON.stringify(incoming.decisions);
              });
              var run = board && board.version === 1 && Array.isArray(board.runs) && board.runs.find(function (r) {
                return r.id === parsed.assignmentId && r.sessionId === parsed.lessonId;
              });
              var person = run && Array.isArray(run.participants) && run.participants.find(function (p) {
                return p.code === selectedCode;
              });
              var issuedIds = run && run.issued && run.issued.scenarioIds;
              var issuedMatch = Array.isArray(issuedIds) && issuedIds.length === results.length &&
                results.every(function (r,i) { return r.scenarioId === issuedIds[i]; });
              if (exact && issuedMatch && person && !person.assignmentReportId && journalCurrent()) {
                if (live.checkReport) live.checkReport(parsed);
                var reconciled = await markPultAfterJournal(live,parsed.lessonId,parsed.assignmentId,selectedCode,parsed.reportId);
                if(importContext.token!==scenarioRequestEpoch)return;
                say(reconciled
                  ? "Отчёт уже импортирован в журнал. Недостающая отметка задания в пульте восстановлена; результаты не начислены повторно."
                  : "Отчёт уже импортирован в журнал. Не удалось сохранить отметку пульта. Повторите тот же файл после восстановления хранилища; результаты не начислены повторно.", !reconciled);
                return;
              }
            }
            throw new Error("Этот отчёт уже импортирован в журнал. Повторно начислять результаты не нужно.");
          }
          if (live && live.checkReport) live.checkReport(parsed);
          var duplicates = results.filter(function (result) {
            return (student.scenarioResults || []).some(function (item) { return item.stage === stage && item.scenarioId === result.scenarioId; });
          });
          if (duplicates.length && !window.confirm("В журнале уже есть " + duplicates.length + " совпадающих результатов на этом этапе. Заменить их новыми?")) return;
          var nextResults = (student.scenarioResults || []).slice();
          results.forEach(function (result) {
            nextResults = nextResults.filter(function (item) { return !(item.stage === stage && item.scenarioId === result.scenarioId); });
            nextResults.push({
              scenarioId: result.scenarioId, title: result.title, stage: stage, level: result.level, chain: result.chain,
              correct: result.correct, total: result.total, percent: result.percent, timed: result.timed,
              elapsedSeconds: result.elapsedSeconds, completedAt: result.completedAt, decisions: result.decisions,
              reportId: result.reportId || parsed.reportId || "", assignmentId: result.assignmentId || (parsed.assignmentId || ""), assignmentTitle: result.assignmentTitle || assignmentTitle
            });
          });
          if (nextResults.length > 30) throw new Error("Участник достиг лимита в 30 ситуаций. Сохраните журнал и создайте новое занятие.");
          if (!journalCurrent()||importContext.token!==scenarioRequestEpoch) return;
          var boardBaseline=null;
          if(parsed.lessonId&&parsed.assignmentId){try{boardBaseline=localStorage.getItem("pp-live-classroom-v1");}catch(e){say("Не удалось проверить исходное задание.",true);return;}}
          function sameImportContext(){
            if(importContext.token!==scenarioRequestEpoch||scenarioStageSelect.value!==stage)return false;
            if(parsed.lessonId&&parsed.assignmentId){try{return localStorage.getItem("pp-live-classroom-v1")===boardBaseline;}catch(e){return false;}}
            return true;
          }
          var outcome=await mutate({expected:importContext.expected,sessionId:session.id,studentCode:selectedCode,stage:stage,allowTemporary:true,contextCheck:sameImportContext,noticeCurrent:function(){return importContext.token===scenarioRequestEpoch;}},function(draft,ctx){
            if(live&&live.checkReport)live.checkReport(parsed);
            ctx.student.scenarioResults=nextResults;
            var normalized=core.normalizeState(draft);draft.sessions=normalized.sessions;
          });
          if(!outcome.ok)return;
          scenarioStudentSelect.value = selectedCode;
          var pultUpdated = false;
          if(outcome.durable&&parsed.lessonId&&parsed.assignmentId&&live&&typeof live.markAssignmentReportDurable==="function"){
            pultUpdated=await markPultAfterJournal(live,parsed.lessonId,parsed.assignmentId,selectedCode,parsed.reportId||"");
          }
          if(importContext.token!==scenarioRequestEpoch){render();return;}
          if (window.PP_CLASSROOM_APP && window.PP_CLASSROOM_APP.render) window.PP_CLASSROOM_APP.render(); else render();
          root.dispatchEvent(new CustomEvent("pp:show-card", { detail: selectedCode }));
          say("Импортировано ситуаций: " + results.length + " · курсант " + selectedCode + (assignmentTitle ? " · задание: " + assignmentTitle : "") + (pultUpdated ? ". Статус задания в пульте обновлён." : parsed.lessonId && parsed.assignmentId ? ". Статус задания в пульте не подтверждён. Если исходный пульт доступен, повторите тот же файл после восстановления хранилища; результаты не будут начислены повторно." : ". Проверьте карточку участника."));
        } catch (error) { if(enabled&&importContext.token===scenarioRequestEpoch)say(error.message || "Не удалось импортировать результат ситуации.", true); }
        finally { clearScenarioInput(importContext.token); }
      };
      reader.onerror = function () { if(enabled&&importContext.token===scenarioRequestEpoch&&journalCurrent())say("Не удалось прочитать файл результата.", true);clearScenarioInput(importContext.token); };
      reader.onabort=function(){clearScenarioInput(importContext.token);};reader.readAsArrayBuffer(file);
    });
  }
  // Read-only preview and explicit durable-only acceptance of independent
  // reports. Pult-bound reports and replacements remain individual; batch
  // never marks the separate board key. Current cooperating writers lock.
  var batchChoose=root.querySelector("#pc-scenario-batch-choose"),batchFile=root.querySelector("#pc-scenario-batch-file"),
    batchCancel=root.querySelector("#pc-scenario-batch-cancel"),batchStatus=root.querySelector("#pc-scenario-batch-status"),
    batchSummary=root.querySelector("#pc-scenario-batch-summary"),batchCommit=root.querySelector("#pc-scenario-batch-commit"),batchGeneration=0,batchContext=null,batchOperation=null;
  function batchT(ru,en,zh){var lang=document.documentElement.lang;return lang==="en"?en:lang==="zh"?zh:ru;}
  function batchMessage(kind){
    var copy={
      idle:["Отчёты ещё не выбраны.","No reports selected.","尚未选择报告。"],
      reading:["Проверяю файлы. Журнал не изменяется.","Checking files. Journal unchanged.","正在检查文件。日志未更改。"],
      cleared:["Проверка очищена. Журнал не изменён.","Preview cleared. Journal unchanged.","预检已清除。日志未更改。"],
      stale:["Выбранное занятие, этап или данные изменились. Повторите проверку; журнал не изменён.","The session, stage or stored data changed. Preview again; journal unchanged.","课程、阶段或已保存数据已变化。请重新预检；日志未更改。"],
      limit:["Выберите от 1 до 20 файлов. Журнал не изменён.","Select 1 to 20 files. Journal unchanged.","请选择 1 至 20 个文件。日志未更改。"],
      unavailable:["Сначала откройте сохранённое занятие с кодами участников. Проверка недоступна при временном или повреждённом хранилище.","Open a stored session with participant codes first. Preview unavailable with temporary or damaged storage.","请先打开含参与者代码的已保存课程。临时或损坏的存储不支持预检。"],
      done:["Проверка завершена. Ни одного результата не записано; пульт не изменён.","Preview finished. No results saved and the control board is unchanged.","预检已完成。未保存任何结果，课堂控制台未更改。"],
      cancelled:["Принятие отменено. Ни одного результата не записано.","Acceptance cancelled. No results saved.","已取消接受。未保存任何结果。"],
      failed:["Пакет не подтверждён как сохранённый. Проверьте журнал перед повтором.","Batch not verified as saved. Check the journal before retrying.","未确认批量保存成功。重试前请检查日志。"],
      cancelling:["Отмена запрошена; проверяю исход операции.","Cancellation requested; checking the outcome.","已请求取消，正在核实操作结果。"]
    };
    return batchT.apply(null,copy[kind]);
  }
  function protectBatchFocus(){
    // Disabling or hiding the focused confirm control drops browser focus to
    // BODY. Transfer only if this operation owns focus; never steal focus
    // from another control while asynchronous storage work is pending.
    if(document.activeElement===batchCommit&&batchChoose&&!batchChoose.disabled)batchChoose.focus();
  }
  function clearBatch(kind){
    if(!batchStatus)return;
    protectBatchFocus();
    batchGeneration++;batchContext=null;batchFile.value="";batchSummary.hidden=true;batchSummary.textContent="";if(batchCommit){batchCommit.disabled=true;batchCommit.hidden=true;}
    batchStatus.textContent=batchMessage(batchOperation?"cancelling":(kind||"cleared"));
  }
  function batchSnapshot(){
    if(!enabled||!active()||!active().students.length||journalIsTemporary()||!journalCurrent())return null;
    var stage=scenarioStageSelect.value;
    if(["pre","post","practice"].indexOf(stage)===-1)return null;
    try{
      if(localStorage.getItem(CONSENT)!=="1"||localStorage.getItem(KEY)!==durableJournal)return null;
      var captured=capture();if(!captured.ok||captured.temporary)return null;
      return {id:activeId,stage:stage,journal:durableJournal,accepted:acceptedJournal,consent:durableConsent,pult:localStorage.getItem("pp-live-classroom-v1"),expected:captured,epoch:captured.epoch,selectionEpoch:captured.selectionEpoch};
    }catch(e){return null;}
  }
  function batchCurrent(ctx){
    if(!ctx||ctx.generation!==batchGeneration)return false;
    var snapshot=batchSnapshot();
    return !!snapshot&&["id","stage","journal","accepted","consent","pult","epoch","selectionEpoch"].every(function(key){return snapshot[key]===ctx[key];});
  }
  function batchCounts(){return {ready:0,rows:0,duplicate:0,damaged:0,foreignGroup:0,foreignSession:0,foreignAssignment:0,unknownCode:0,overlap:0,capacity:0,individual:0};}
  function assessBatch(files,ctx){
    // Snapshot is a clone of accepted state. No writes, assignments, scores,
    // pult marks or student records can be created by the preview.
    var journal=JSON.parse(ctx.accepted),session=journal.sessions.find(function(s){return s.id===ctx.id;}),counts=batchCounts(),parsedItems=[],candidates=[],groups=new Map();
    if(!session)throw Error("missing preview session");
    var oldReports=new Set();
    journal.sessions.forEach(function(s){s.students.forEach(function(student){(student.scenarioResults||[]).forEach(function(row){if(row.reportId)oldReports.add(row.reportId);});});});
    files.forEach(function(raw){
      if(typeof raw!=="string"){counts.damaged++;return;}
      var probe,parsed;
      try{
        // Strict schema dispatch rejects ambiguous JSON keys while preserving
        // valid formatting, object member order and one UTF-8 BOM.
        probe=core.parseStrictJson(raw,150000);
        if(!probe||probe.kind!=="pp-scenario-mission-result"){counts.individual++;return;}
        parsed=core.parseScenarioMissionResult(raw);
      }catch(e){counts.damaged++;return;}
      if(!parsed.reportId){counts.individual++;return;}
      if(oldReports.has(parsed.reportId)){counts.duplicate++;return;}
      var item={parsed:parsed,skip:"",fingerprint:JSON.stringify(parsed)};
      parsedItems.push(item);var same=groups.get(parsed.reportId)||[];same.push(item);groups.set(parsed.reportId,same);
    });
    groups.forEach(function(items){
      if(items.length<2)return;
      if(items.some(function(item){return item.fingerprint!==items[0].fingerprint;}))items.forEach(function(item){item.skip="duplicate";});
      else items.slice(1).forEach(function(item){item.skip="duplicate";});
    });
    parsedItems.forEach(function(item){
      if(item.skip){counts[item.skip]++;return;}
      var parsed=item.parsed;
      if(parsed.lessonId&&parsed.lessonId!==ctx.id){counts.foreignSession++;return;}
      if(parsed.groupLabel&&parsed.groupLabel.toLocaleLowerCase()!==String(session.group||"").trim().toLocaleLowerCase()){counts.foreignGroup++;return;}
      var student=session.students.find(function(s){return s.code.toLocaleLowerCase()===parsed.studentCode.toLocaleLowerCase();});
      if(!student){counts.unknownCode++;return;}
      try{var live=window.PP_CLASSROOM_LIVE;if(live&&live.checkReport)live.checkReport(parsed);}catch(e){counts.foreignAssignment++;return;}
      if(parsed.lessonId){counts.individual++;return;}
      item.student=student;candidates.push(item);
    });
    var overlaps=new Map();
    candidates.forEach(function(item){
      if(item.skip)return;
      var old=item.student.scenarioResults||[];
      if(item.parsed.results.some(function(row){return old.some(function(prior){return prior.stage===ctx.stage&&prior.scenarioId===row.scenarioId;});}))item.skip="overlap";
      // Include already-conflicting reports in the map: a second file with
      // an overlapping case is not silently chosen as a preferred replacement.
      item.parsed.results.forEach(function(row){var key=item.student.code.toLocaleLowerCase()+"|"+ctx.stage+"|"+row.scenarioId;
        var entries=overlaps.get(key)||[];entries.push(item);overlaps.set(key,entries);});
    });
    overlaps.forEach(function(items){if(items.length>1)items.forEach(function(item){if(!item.skip)item.skip="overlap";});});
    var capacity=new Map();
    candidates.forEach(function(item){if(!item.skip){var entries=capacity.get(item.student.code)||[];entries.push(item);capacity.set(item.student.code,entries);}});
    capacity.forEach(function(items){
      var total=(items[0].student.scenarioResults||[]).length+items.reduce(function(sum,item){return sum+item.parsed.results.length;},0);
      if(total>30)items.forEach(function(item){item.skip="capacity";});
    });
    var eligible=[];candidates.forEach(function(item){if(item.skip)counts[item.skip]++;else{counts.ready++;counts.rows+=item.parsed.results.length;eligible.push({studentCode:item.student.code,parsed:item.parsed});}});
    if(Object.keys(counts).filter(function(key){return key!=="rows";}).reduce(function(sum,key){return sum+counts[key];},0)!==files.length)throw Error("preview counts mismatch");
    return {counts:counts,eligible:eligible};
  }
  function showBatch(counts,total){
    var labels=[
      ["ready","Подходят для принятия пакетом без замены","Eligible for batch acceptance without replacement","可批量接受且不会替换"],
      ["rows","Новых строк в подходящих отчётах","New scenario rows in eligible reports","合格报告中的新情景记录"],
      ["duplicate","Повтор или конфликт идентификатора отчёта","Duplicate or conflicting report ID","重复或冲突的报告编号"],
      ["damaged","Повреждённые, неоднозначные или слишком большие файлы","Damaged, ambiguous or oversized files","损坏、有歧义或过大的文件"],
      ["foreignGroup","Другая группа","Different group","其他组别"],
      ["foreignSession","Другое занятие","Different session","其他课程"],
      ["foreignAssignment","Несовпадение известного задания пульта","Known board assignment mismatch","已知课堂任务不匹配"],
      ["unknownCode","Код отсутствует в журнале","Code not in journal","代码不在日志中"],
      ["overlap","Пересечение результатов: требуется отдельное решение","Overlapping results: individual decision required","结果重叠：需单独决定"],
      ["capacity","Превышен лимит результатов участника","Participant result limit exceeded","超出参与者结果上限"],
      ["individual","Другой формат, отчёт без идентификатора или привязанный к пульту: только по одному","Other format, report without ID or board-bound report: individual review","其他格式、缺少编号或绑定课堂控制台的报告：单独审核"]
    ];
    batchSummary.textContent="";
    var intro=document.createElement("p");intro.textContent=batchT("Проверено файлов: ","Files checked: ","已检查文件：")+total;batchSummary.appendChild(intro);
    var list=document.createElement("ul");labels.forEach(function(row){var li=document.createElement("li");li.textContent=batchT(row[1],row[2],row[3])+": "+counts[row[0]];list.appendChild(li);});batchSummary.appendChild(list);
    batchSummary.hidden=false;batchStatus.textContent=batchMessage("done");if(batchCommit){var unavailable=!txLocks||typeof txLocks.request!=="function";batchCommit.hidden=counts.ready===0||unavailable;batchCommit.disabled=counts.ready===0||unavailable;if(unavailable)batchStatus.textContent=batchT("Проверка завершена. Безопасная блокировка недоступна; пакет не может быть сохранён.","Preview finished. Safe locking unavailable; batch cannot be saved.","预检已完成。安全锁不可用，无法保存批量报告。");}
  }
  if(batchChoose&&batchFile&&batchCancel&&batchStatus&&batchSummary&&batchCommit){
    batchStatus.textContent=batchMessage("idle");
    batchChoose.addEventListener("click",function(){
      if(batchOperation){batchStatus.textContent=batchMessage("cancelling");return;}
      var ctx=batchSnapshot();if(!ctx){clearBatch("unavailable");return;}
      clearBatch("idle");ctx.generation=batchGeneration;batchContext=ctx;batchFile.click();
    });
    batchCancel.addEventListener("click",function(){clearBatch("cleared");batchChoose.focus();});
    batchFile.addEventListener("change",async function(){
      var files=Array.from(batchFile.files||[]),ctx=batchContext;batchFile.value="";
      if(!batchCurrent(ctx)){clearBatch("stale");return;}
      if(!files.length||files.length>20){clearBatch("limit");return;}
      batchStatus.textContent=batchMessage("reading");
      try{
        var raws=await Promise.all(files.map(async function(file){
          if(!file.size||file.size>150000)return null;
          try{return new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());}catch(e){return null;}
        }));
        if(!ctx||ctx.generation!==batchGeneration)return;
        if(!batchCurrent(ctx)){clearBatch("stale");return;}
        var assessed=assessBatch(raws,ctx);
        if(!batchCurrent(ctx)){clearBatch("stale");return;}
        ctx.raws=raws;ctx.counts=assessed.counts;
        showBatch(assessed.counts,files.length);
      }catch(e){if(ctx&&ctx.generation===batchGeneration)clearBatch("stale");}
    });
    batchCommit.addEventListener("click",async function(){
      var ctx=batchContext;
      if(!ctx||ctx.committing||!ctx.counts||!ctx.counts.ready||!batchCurrent(ctx)){clearBatch("stale");return;}
      if(!window.confirm(batchT(
        "Принять только новые независимые отчёты без замены: ","Accept only new independent reports without replacing results: ","仅接受新的独立报告，不替换结果：")+ctx.counts.ready+batchT(" файлов, строк: "," files, rows: "," 个文件，记录：")+ctx.counts.rows+batchT(". Старые версии вкладок должны быть закрыты или обновлены. Продолжить?",". Close or reload older-version tabs first. Continue?","。请先关闭或刷新旧版本标签页。继续吗？"))){
        batchStatus.textContent=batchMessage("cancelled");return;
      }
      if(!batchCurrent(ctx)){clearBatch("stale");return;}
      ctx.committing=true;batchOperation=ctx;protectBatchFocus();batchCommit.disabled=true;
      var result=await mutate({expected:ctx.expected,sessionId:ctx.id,stage:ctx.stage,allowTemporary:false,contextCheck:function(){return batchContext===ctx&&batchCurrent(ctx);}},function(draft,context){
        var assessed=assessBatch(ctx.raws,ctx);
        if(JSON.stringify(assessed.counts)!==JSON.stringify(ctx.counts))throw Error("changed preview");
        assessed.eligible.forEach(function(item){
          var parsed=item.parsed,student=context.session.students.find(function(s){return s.code===item.studentCode;});
          if(!student||parsed.lessonId)throw Error("batch binding");
          if(student.scenarioResults.length+parsed.results.length>30)throw Error("capacity");
          parsed.results.forEach(function(r){
            if(student.scenarioResults.some(function(old){return old.stage===ctx.stage&&old.scenarioId===r.scenarioId;}))throw Error("overlap");
            student.scenarioResults.push({scenarioId:r.scenarioId,title:r.title,stage:ctx.stage,level:r.level,chain:r.chain,correct:r.correct,total:r.total,percent:r.percent,timed:r.timed,elapsedSeconds:r.elapsedSeconds,completedAt:r.completedAt,decisions:r.decisions,reportId:parsed.reportId,assignmentId:parsed.assignmentId,assignmentTitle:parsed.assignmentTitle});
          });
        });
        var normalized=core.normalizeState(draft);draft.sessions=normalized.sessions;
        return {files:assessed.counts.ready,rows:assessed.counts.rows};
      });
      var wasCancelled=batchContext!==ctx;batchOperation=null;
      if(!result.ok||!result.durable){clearBatch(wasCancelled&&!result.mayHaveCommitted&&/^stale/.test(result.reason)?"cancelled":"failed");return;}
      clearBatch("cleared");render();
      batchStatus.textContent=batchT("Пакет сохранён в журнале: ","Batch durably saved in the journal: ","批量报告已持久保存到日志：")+result.metadata.files+batchT(" файлов, строк: "," files, rows: "," 个文件，记录：")+result.metadata.rows+batchT(". Пульт не изменён.",". The control board is unchanged.","。课堂控制台未更改。")+
        (wasCancelled?batchT(" Отмена поступила после записи."," Cancellation came after the write.","取消发生在写入之后。"):"");
    });
    root.addEventListener("change",function(event){if(batchContext&&(event.target===sessionSelect||event.target===scenarioStageSelect||event.target===consent))clearBatch("stale");});
    root.addEventListener("pp:journal-change",function(){if(batchContext&&!batchCurrent(batchContext))clearBatch("stale");});
    window.addEventListener("storage",function(event){if(batchContext&&(event.key===null||event.key===KEY||event.key===CONSENT||event.key==="pp-live-classroom-v1")&&!batchCurrent(batchContext))clearBatch("stale");});
  }
  root.querySelector("#pc-print").addEventListener("click", printCurrent);
  function pultDeletionGuard(sessionId,all){
    var board=window.PP_CLASSROOM_LIVE;
    return board&&typeof board.captureDeletionGuard==="function"?board.captureDeletionGuard(sessionId,all):function(){return true;};
  }
  async function changeAfterDeletionConfirmation(callback,options,guard){
    var changed=false;
    var ok=await changeJournalWithoutDraft(callback,Object.assign({},options,{contextCheck:function(){
      if(!guard()){changed=true;return false;}
      return true;
    }}));
    if(!ok&&changed)say(localJournalMessage({
      ru:"Пульт изменился после подтверждения удаления. Проверьте текущие данные и подтвердите удаление заново.",
      en:"The control board changed after deletion was confirmed. Review the current data and confirm deletion again.",
      zh:"确认删除后管理台发生变化。请检查当前数据并重新确认删除。"
    }),true);
    return ok;
  }
  root.querySelector("#pc-delete-session").addEventListener("click",async function(){
    var session=active(),expected=capture();if(!enabled||!session||!expected.ok||!noUnsubmittedCodes())return;
    var guard=pultDeletionGuard(session.id,false);
    if(!window.confirm("Удалить выбранное занятие, его пульты и все оценки?")||!journalCurrent())return;
    if(!await changeAfterDeletionConfirmation(function(draft){draft.sessions=draft.sessions.filter(function(s){return s.id!==session.id;});},{expected:expected,sessionId:session.id},guard))return;
    activeId = ""; render(); deletionNotice(localJournalMessage({ru:"Занятие удалено.",en:"Session deleted.",zh:"课程已删除。"}),session.id,false,true);
  });
  root.querySelector("#pc-delete-all").addEventListener("click",async function(){
    var expected=capture();if(!enabled||!expected.ok||!noUnsubmittedCodes())return;
    var guard=pultDeletionGuard(null,true);
    if(!window.confirm("Удалить весь локальный журнал и все пульты на этом устройстве?")||!journalCurrent())return;
    if(!await changeAfterDeletionConfirmation(function(draft){draft.sessions=[];},{expected:expected},guard))return;
    activeId = ""; render(); deletionNotice(localJournalMessage({ru:"Локальный журнал очищен.",en:"Local journal cleared.",zh:"本地日志已清空。"}),null,true,true);
  });
  window.addEventListener("afterprint", function () { document.body.classList.remove("print-classroom"); printArea.innerHTML = ""; });
  function readJournal() {
    if (readBlock) return false;
    var raw;
    try { raw = rawGet(KEY); }
    catch (error) { blockJournalRead(); return false; }
    try {
      state = raw === null ? core.blank() : core.normalizeState(core.parseStoredJson(raw));
      durableJournal = raw;
      acceptedJournal = JSON.stringify(state);
      enabled = true;
      return true;
    } catch (error) {
      // Preserve the original value. Do not initialize a blank replacement.
      readBlock = "corrupt";
      enabled = false;
      consent.checked = false;
      say("Не удалось прочитать журнал. Запись заблокирована. Сохраните исходные данные для восстановления в отдельном профиле.", true);
      var recover = root.querySelector("#pc-recover");
      if (!recover) {
        recover = document.createElement("button");
        recover.id = "pc-recover";
        recover.type = "button";
        recover.className = "btn secondary";
        recover.textContent = "Скачать исходный журнал для восстановления";
        status.insertAdjacentElement("afterend", recover);
      }
      recover.onclick = function () { download("journal-recovery.txt", "text/plain;charset=utf-8", raw); };
      return false;
    }
  }
  try {
    durableConsent = rawGet(CONSENT);
    if (durableConsent === "1") {
      if (readJournal()) activeId = safeGet("pp-classroom-active") || "";
    } else {
      // Verify access before the board can treat an absent consent marker as ordinary startup.
      durableJournal = rawGet(KEY);
    }
  } catch (error) { blockJournalRead(); }
  // A revoked residual is not ordinary usable state. Offer an explicit
  // deletion path without showing its prior records or re-enabling consent.
  if(!enabled&&!readBlock&&durableConsent===null&&durableJournal!==null){
    var residualButton=document.createElement("button");
    residualButton.type="button";residualButton.className="btn secondary";residualButton.id="pc-delete-residual";
    residualButton.textContent=localJournalMessage({ru:"Удалить остаток журнала",en:"Delete residual journal",zh:"删除残留日志"});
    status.insertAdjacentElement("afterend",residualButton);say(localJournalMessage(journalRemovalErrors),true);
    residualButton.addEventListener("click",async function(){
      var expected=tx.snapshot();
      if(!window.confirm(localJournalMessage({ru:"Удалить оставшиеся данные журнала из этого браузера?",en:"Delete the remaining journal data from this browser?",zh:"确认删除此浏览器中残留的日志数据？"})))return;
      if(residualButton.disabled)return;residualButton.disabled=true;pendingDelta(1);
      var outcome;try{outcome=await tx.revoke({expected:expected,confirmed:true,contextCheck:function(){return !enabled;}});}finally{pendingDelta(-1);}
      if(!outcome.ok){residualButton.disabled=false;say(localJournalMessage(journalRemovalErrors),true);return;}
      durableJournal=null;durableConsent=null;readBlock="";conflict="";removalFailed=false;state=core.blank();acceptedJournal=JSON.stringify(state);stateEpoch++;activeId="";
      residualButton.remove();render();deletionNotice(localJournalMessage({ru:"Остаток журнала удалён.",en:"Residual journal deleted.",zh:"残留日志已删除。"}),null,true);
    });
  }
  window.PP_CLASSROOM_APP = root.PP_CLASSROOM_APP = {
    getState: function(){return copyState(state);},
    getActive: function(){var session=active();return session?copyState(session):null;},
    capture:capture,mutate:mutate,lockName:tx.lockName,
    isEnabled: function () { return enabled; },
    isTemporary: journalIsTemporary,
    isReadBlocked:function(){return !!(readBlock||conflict||(!enabled&&durableConsent===null&&durableJournal!==null));},
    canEdit: journalCurrent,
    canExport: journalCanExport,
    save: save,
    render: function () { render(); },
    renderRoster: renderRoster,
    say: say,
    showNotice: showNotice,
    setActive:changeActiveSession
  };
  var initialDate=root.querySelector("#pc-date");initialDate.defaultValue=localDate();initialDate.value=initialDate.defaultValue;render();
  function followHash() {
    var target = document.getElementById(location.hash.slice(1));
    if (target && (target.closest(".tool-folded") || target.closest("#pc-workspace"))) jumpTo(target.id);
  }
  window.addEventListener("storage", function (event) {
    if(enabled&&durableConsent==="1"&&event.key===CONSENT&&event.newValue!=="1"){hideJournalAfterRevocation();journalCurrent(true);return;}
    if (enabled && (event.key === null || event.key === KEY || event.key === CONSENT)) journalCurrent(true);
  });
  window.addEventListener("hashchange", followHash);
  requestAnimationFrame(followHash);
})();
