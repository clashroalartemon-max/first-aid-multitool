/* Teacher analytics: diagnostics, individual tasks, review intervals and lesson timer. */
(function () {
  "use strict";
  // Receipt equality is only a local duplicate signal, not proof that two
  // observations belong to the same participant. Never export this value.
  function receiptFingerprint(r) {
    if (!r || typeof r.file !== "string" || typeof r.title !== "string" ||
        !Number.isSafeInteger(r.score) || !Number.isSafeInteger(r.total) || r.total <= 0 ||
        r.score < 0 || r.score > r.total || !Number.isSafeInteger(r.completedAt)) return null;
    return JSON.stringify([r.file, r.title, r.score, r.total, r.completedAt]);
  }
  // Aggregates for the current teaching session: no identifiers, dates, labels,
  // input rows or per-participant data. This is not the contest pilot dataset.
  function pairedAggregate(session, core) {
    var students = session && Array.isArray(session.students) ? session.students : [];
    var preCount = 0, postCount = 0, paired = [], preOnly = 0, postOnly = 0, neither = 0;
    var importedBoth = 0, manualBoth = 0, mixed = 0, differentTestSets = 0, differentTotals = 0, invalidStages = 0;
    // Calculate from integer receipt numerators/denominators, not from rounded
    // percentage labels. An invalid imported stage must never revive an old
    // manual score as if the import did not exist.
    function observation(student, stage) {
      var missing = {percent:null, source:"missing", files:[], total:null};
      if (!student || typeof student !== "object") return {percent:null, source:"invalid", files:[], total:null};
      if (student.quizResults != null && !Array.isArray(student.quizResults)) return {percent:null, source:"invalid", files:[], total:null};
      var entries = (student.quizResults || []).filter(function (r) { return r && r.stage === stage; });
      if (entries.length) {
        var score = 0, total = 0, seen = new Set();
        for (var i = 0; i < entries.length; i++) {
          var r = entries[i];
          if (typeof r.file !== "string" || !r.file || seen.has(r.file) ||
              !Number.isSafeInteger(r.score) || !Number.isSafeInteger(r.total) ||
              r.total <= 0 || r.score < 0 || r.score > r.total) return {percent:null, source:"invalid", files:[], total:null};
          seen.add(r.file); score += r.score; total += r.total;
          if (!Number.isSafeInteger(score) || !Number.isSafeInteger(total)) return {percent:null, source:"invalid", files:[], total:null};
        }
        return {percent:score / total * 100, source:"imported", files:Array.from(seen).sort(), total:total};
      }
      var n = stage === "pre" ? student.preTest : student.postTest;
      if (n == null) return missing;
      return Number.isInteger(n) && n >= 0 && n <= 100 ? {percent:n, source:"manual", files:[], total:null} : {percent:null, source:"invalid", files:[], total:null};
    }
    function average(values) {
      if (!values.length) return null;
      var x = values.reduce(function (a, b) { return a + b; }, 0) / values.length;
      var magnitude = Math.floor(Math.abs(x) * 100 + .5 + 1e-9) / 100;
      return x < 0 && magnitude ? -magnitude : magnitude;
    }
    students.forEach(function (student) {
      var pre = observation(student, "pre"), post = observation(student, "post");
      var before = pre.percent, after = post.percent;
      if (pre.source === "invalid") invalidStages++;
      if (post.source === "invalid") invalidStages++;
      if (before !== null) preCount++;
      if (after !== null) postCount++;
      if (before === null || after === null) {
        if (before !== null) preOnly++; else if (after !== null) postOnly++; else neither++;
        return;
      }
      paired.push([before, after]);
      if (pre.source === "imported" && post.source === "imported") {
        importedBoth++;
        if (JSON.stringify(pre.files) !== JSON.stringify(post.files)) differentTestSets++;
        if (pre.total !== post.total) differentTotals++;
      } else if (pre.source === "manual" && post.source === "manual") manualBoth++;
      else mixed++;
    });
    var receiptCounts = new Map();
    students.forEach(function (student) {
      if (!student || !Array.isArray(student.quizResults)) return;
      student.quizResults.forEach(function (receipt) {
        if (!receipt || !["pre","post"].includes(receipt.stage)) return;
        var fp = receiptFingerprint(receipt);
        if (fp !== null) receiptCounts.set(fp, (receiptCounts.get(fp) || 0) + 1);
      });
    });
    var duplicateGroups = 0, duplicateEntries = 0;
    receiptCounts.forEach(function (count) { if (count > 1) { duplicateGroups++; duplicateEntries += count; } });
    var measures = {enrolled:students.length, pre_observed:preCount, post_observed:postCount,
      paired:paired.length, incomplete:students.length-paired.length, pre_only:preOnly,post_only:postOnly,neither:neither,
      paired_imported_both:importedBoth, paired_manual_both:manualBoth, paired_mixed:mixed,
      paired_manual_or_mixed:manualBoth+mixed, imported_pairs_with_different_test_sets:differentTestSets,
      imported_pairs_with_different_question_totals:differentTotals, invalid_stage_observations:invalidStages,
      potential_duplicate_receipt_groups:duplicateGroups, potential_duplicate_receipt_entries:duplicateEntries};
    var smallCells = Object.keys(measures).filter(function (name) { return measures[name] > 0 && measures[name] < 5; }).sort();
    return Object.assign({
      schema: "pp-classroom-paired-aggregate-2", report_scope: "LOCAL_TEACHING_DESCRIPTIVE_AGGREGATES",
      provenance_verified: false, external_approval_required: true,
      stage_precision: "RAW_RECEIPT_RATIO_OR_MANUAL_PERCENT",
      comparison_basis: "EQUAL_WEIGHT_COMPLETE_PAIRS_UNVERIFIED_FORM_EQUIVALENCE",
      small_sample_warning: paired.length < 5 || smallCells.length > 0,
      small_cell_fields: smallCells,
      pre_pct: average(paired.map(function (p) { return p[0]; })),
      post_pct: average(paired.map(function (p) { return p[1]; })),
      delta_pp: average(paired.map(function (p) { return p[1] - p[0]; })),
      data_state: !students.length ? "NO_RECORDS" : !preCount && !postCount ? "NO_MEASUREMENTS" : paired.length ? "PAIRED_AVAILABLE" : "NO_COMPLETE_PAIRS"
    }, measures);
  }
  // Explicit bridge to the existing lesson editor. The only transferred
  // history is the union of identifiable public BASE scenario IDs in the
  // current accepted lesson's imported results, not a claim of prior use
  // outside those records. No learner, score, date, group or session field.
  var repeatMap={law:["pravo"],safety:["safety"],bleeding:["bleed"],cpr:["cpr"],airway:["choke"],trauma:["trauma","burn"],poisoning:["poison"],handover:["call"]};
  function repeatSource(session,core,teacherTopic,catalogTopic){
    if(!session||!Array.isArray(session.students)||typeof teacherTopic!=="string"||!Object.hasOwn(repeatMap,teacherTopic)||
      !repeatMap[teacherTopic].includes(catalogTopic))return null;
    var report=core.groupAnalytics(session),row=report.topics.find(function(q){return q.id===teacherTopic;});
    if(!row||!Number.isInteger(row.weak)||row.weak<=0||!Number.isInteger(row.assessed)||row.assessed<row.weak)return null;
    var ids=new Set();
    session.students.forEach(function(student){
      (student&&Array.isArray(student.scenarioResults)?student.scenarioResults:[]).forEach(function(result){
        if(result&&typeof result.scenarioId==="string"&&/^s(?:00[1-9]|0[1-9]\d|100)$/.test(result.scenarioId))ids.add(result.scenarioId);
      });
    });
    return {catalogTopicId:catalogTopic,recordedIds:Array.from(ids).sort()};
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { pairedAggregate: pairedAggregate, repeatSource:repeatSource }; return; }
  var root = document.getElementById("pp-classroom"), core = window.PP_CLASSROOM_CORE;
  if (!root || !core) return;
  var host = root.querySelector("#pc-analytics-content"), app = window.PP_CLASSROOM_APP;
  if (!host || !app) return;
  var timer = { remaining: 900000, running: false, deadline: 0, interval: 0 };
  function esc(value) { return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function current() { return app.getActive(); }
  function setStatus(message, error) { app.say(message, error); }
  function localText(ru,en,zh) {
    var lang=window.PP && typeof window.PP.getLang==="function" ? window.PP.getLang() : document.documentElement.lang;
    return ({en:en,zh:zh})[lang]||ru;
  }
  // Dynamic teacher UI is rendered after dictionary-based localization.
  // Select the current locale at creation; retain explicit locale variants.
  function tr(ru,en,zh) {
    return '<span data-atlas-ru="' + esc(ru) + '" data-atlas-en="' + esc(en) + '" data-atlas-zh="' + esc(zh) + '">' + esc(localText(ru,en,zh)) + '</span>';
  }
  var selectedStudent = "", lastSession = "";
  var repeatActive=null,repeatToken=0,repeatChecking=false;
  var repeatLabels={
    pravo:["Правовые основы","Legal duties","法律与职责"],safety:["Безопасность","Scene safety","现场安全"],
    bleed:["Кровотечения","Bleeding","出血"],cpr:["СЛР и АНД","CPR and AED","心肺复苏与 AED"],
    choke:["Удушье и инородное тело (часть темы дыхательных путей)","Choking and foreign body (part of airway topic)","气道异物（气道主题的一部分）"],
    trauma:["Травмы","Injuries","创伤"],burn:["Ожоги, холод и перегрев","Burns, cold and overheating","烧伤、低温和过热"],
    poison:["Отравления и укусы","Poisoning and bites","中毒与咬伤"],call:["Вызов и передача","Emergency call and handover","呼救与交接"]
  };
  function repeatButtons(topic){
    if(!topic||!topic.weak||!Object.hasOwn(repeatMap,topic.id))return "";
    return repeatMap[topic.id].map(function(catalogTopic){
      var labels=repeatLabels[catalogTopic],label=localText("Черновик повторения: "+labels[0],"Repeat draft: "+labels[1],"复习草稿："+labels[2]);
      return '<button type="button" class="btn secondary" data-repeat-topic="'+esc(topic.id)+'" data-repeat-catalog="'+esc(catalogTopic)+'" aria-label="'+esc(label)+'" style="white-space:normal;margin-top:6px">'+
        tr("Черновик: "+labels[0],"Draft: "+labels[1],"草稿："+labels[2])+'</button>';
    }).join("");
  }
  function invalidateRepeat(){
    if(!repeatActive)return;
    var token=repeatActive.token;repeatActive=null;
    document.dispatchEvent(new CustomEvent("pp:repeat-draft-invalidate",{detail:{token:token}}));
  }
  function repeatCapture(){
    if(!app.isEnabled()||root.dataset.journalPending==="true")return null;
    var expected=capture();
    return expected&&expected.ok&&expected.consent==="1"&&expected.temporary===false?expected:null;
  }
  function repeatCurrent(){
    if(!repeatActive||repeatChecking)return false;
    repeatChecking=true;
    try{
      var active=repeatActive,now=repeatCapture(),session=current();
      var source=session&&repeatSource(session,core,active.teacherTopic,active.catalogTopicId);
      return repeatActive===active&&!!session&&session.id===active.sessionId&&sameCapture(active.expected,now)&&
        !!source&&JSON.stringify(source.recordedIds)===JSON.stringify(active.recordedIds);
    }catch(e){return false;}
    finally{repeatChecking=false;}
  }
  function invalidateChangedRepeat(){if(repeatActive&&!repeatChecking&&!repeatCurrent())invalidateRepeat();}
  function requestRepeat(teacherTopic,catalogTopic){
    var expected=repeatCapture(),session=current(),source=expected&&session&&session.id===lastSession?repeatSource(session,core,teacherTopic,catalogTopic):null;
    if(!source){
      invalidateRepeat();
      setStatus(localText("Источник черновика не подтверждён: дождитесь принятой записи журнала и повторите выбор слабой темы.","Draft source not confirmed: wait for the accepted journal state and choose the weak topic again.","未确认草稿来源：请等待日志记录被接受后重新选择薄弱主题。"),true);return;
    }
    invalidateRepeat();
    var token=++repeatToken;
    repeatActive={token:token,sessionId:session.id,teacherTopic:teacherTopic,catalogTopicId:catalogTopic,expected:expected,recordedIds:source.recordedIds.slice()};
    var unhandled=document.dispatchEvent(new CustomEvent("pp:repeat-draft-request",{cancelable:true,detail:{token:token,catalogTopicId:source.catalogTopicId,recordedIds:source.recordedIds.slice()}}));
    if(unhandled){invalidateRepeat();setStatus(localText("Черновик не открыт: материалы недоступны или контекст изменился. Повторите выбор.","Draft not opened: materials unavailable or context changed. Choose again.","未打开草稿：材料不可用或上下文已变化。请重新选择。"),true);}
  }
  function repeatMatches(d){
    if(!repeatActive||d.token!==repeatActive.token||d.catalogTopicId!==repeatActive.catalogTopicId||
      !Array.isArray(d.recordedIds)||d.recordedIds.length!==repeatActive.recordedIds.length||
      Object.keys(d.recordedIds).length!==d.recordedIds.length)return false;
    // every/some skip sparse array holes. Require each own index and exact
    // canonical value, so missing/extra fields cannot falsify use labels.
    for(var i=0;i<d.recordedIds.length;i++){
      if(!Object.hasOwn(d.recordedIds,i)||d.recordedIds[i]!==repeatActive.recordedIds[i])return false;
    }
    return true;
  }
  document.addEventListener("pp:repeat-draft-check",function(event){
    var d=event.detail;if(!d||typeof d!=="object")return;
    var requested=d.allowed===false;
    try{d.allowed=false;}catch(e){return;}
    if(!requested||Object.keys(d).sort().join(",")!=="allowed,catalogTopicId,recordedIds,token"||!repeatMatches(d))return;
    if(repeatCurrent())d.allowed=true;else invalidateRepeat();
  });
  // A synchronous check authorizes a local preview only. Native confirmation
  // can block storage events, so Apply must yield and revalidate inside the
  // SAME cooperative journal Web Lock after the modal. Never hold a modal
  // or an awaited callback under this lock; editor-only sync work, no writes.
  document.addEventListener("pp:repeat-draft-apply",function(event){
    var d=event.detail;
    if(!event.cancelable||!d||typeof d!=="object"||Object.keys(d).sort().join(",")!=="apply,catalogTopicId,outcome,recordedIds,token"||
      d.outcome!==null||typeof d.apply!=="function"||!repeatMatches(d))return;
    var descriptor=Object.getOwnPropertyDescriptor(d,"outcome");
    if(!descriptor||descriptor.writable!==true)return;
    event.preventDefault();
    var source=repeatActive,callback=d.apply,locks;
    try{
      locks=window.navigator&&window.navigator.locks;
      if(!locks||typeof locks.request!=="function"||typeof app.lockName!=="string"||!app.lockName){d.outcome=Promise.resolve(false);return;}
      d.outcome=locks.request(app.lockName,function(){
        if(repeatActive!==source)return false;
        if(!repeatCurrent()){invalidateRepeat();return false;}
        var applied=false;
        try{applied=callback()===true;}catch(e){applied=false;}
        if(applied&&repeatActive===source)repeatActive=null;
        return applied;
      }).catch(function(){return false;});
    }catch(e){d.outcome=Promise.resolve(false);}
  });
  function render() {
    invalidateChangedRepeat();
    if (!app.isEnabled()) { host.innerHTML = '<p class="pc-empty">' + tr("Включите журнал, чтобы пользоваться аналитикой.","Enable the journal to use analytics.","启用日志以使用分析功能。") + '</p>'; return; }
    var session = current();
    if (!session) { host.innerHTML = '<p class="pc-empty">' + tr("Создайте занятие и добавьте участников.","Create a session and add participants.","创建课程并添加参与者。") + '</p>'; return; }
    var switched = lastSession !== session.id;
    if (switched) {
      selectedStudent = ""; lastSession = session.id;
      stopTimer(); timer.remaining = 900000;
    }
    var preset = host.querySelector("#pc-timer-preset"), timerStatus = host.querySelector("#pc-timer-status");
    var report = core.groupAnalytics(session);
    var targetSelect = root.querySelector("#pc-quiz-student");
    if (targetSelect) {
      var previousCode = targetSelect.value;
      targetSelect.innerHTML = session.students.length ? session.students.map(function (student) { return '<option value="' + esc(student.code) + '">' + esc(student.code) + '</option>'; }).join("") : '<option value="">Сначала добавьте участника</option>';
      if (session.students.some(function (student) { return student.code === previousCode; })) targetSelect.value = previousCode;
    }
    var html = '<h3>' + tr("Аналитика обучения и повторение","Learning and review analytics","学习与复习分析") + '</h3><div class="pc-analytics-summary">' +
      '<article>' + tr("Участников","Participants","参与者") + '<strong>' + report.students + '</strong></article>' +
      '<article>' + tr("Входной тест · среднее","Before test · mean","前测 · 平均值") + '<strong>' + metric(report.preAverage,"%") + '</strong><small>' + report.preCount + ' / ' + report.students + ' · ' + tr("заполнено","observed","已记录") + '</small></article>' +
      '<article>' + tr("Итоговый тест · среднее","After test · mean","后测 · 平均值") + '<strong>' + metric(report.postAverage,"%") + '</strong><small>' + report.postCount + ' / ' + report.students + ' · ' + tr("заполнено","observed","已记录") + '</small></article>' +
      '<article>' + tr("Динамика группы","Group change","组内变化") + '<strong>' + (report.delta==null?"—":(report.delta>0?"+":"") + report.delta + " " + tr("п.п.","pp","百分点")) + '</strong><small>' + tr("по участникам с двумя результатами","participants with both scores","具有两次成绩的参与者") + '</small></article></div>';
    var pair = pairedAggregate(session, core);
    function metric(value, unit) { return value == null ? "—" : value + unit; }
    html += '<p class="pc-note">' + tr("Верхние показатели округлены до целых процентов; входное и итоговое средние используют все доступные оценки отдельно. Ниже — точное парное сравнение по одинаковому знаменателю.", "Top indicators use rounded whole percentages; before and after means use all available scores separately. Below is the precise paired comparison with the same denominator.", "上方指标按整数百分比取整；前测与后测平均值分别使用所有可用成绩。下方为分母相同的精确配对比较。") + '</p>';
    html += '<section class="pc-group-practice" aria-labelledby="pc-paired-title"><h4 id="pc-paired-title">' + tr("Парное сравнение записей до и после", "Matched before/after records", "配对的前测和后测记录") + '</h4><div class="pc-analytics-summary">' +
      '<article><span>' + tr("Полных пар", "Complete pairs", "完整配对") + '</span><strong>' + pair.paired + ' / ' + pair.enrolled + '</strong></article>' +
      '<article><span>' + tr("До · только пары", "Before · matched only", "前测 · 仅配对") + '</span><strong>' + metric(pair.pre_pct, "%") + '</strong></article>' +
      '<article><span>' + tr("После · только пары", "After · matched only", "后测 · 仅配对") + '</span><strong>' + metric(pair.post_pct, "%") + '</strong></article>' +
      '<article><span>' + tr("Изменение · только пары", "Change · matched only", "变化 · 仅配对") + '</span><strong>' + (pair.delta_pp == null ? "—" : pair.delta_pp + " " + tr("п.п.", "pp", "百分点")) + '</strong></article></div>' +
      '<p class="pc-note">' + tr("Только до / только после / нет обоих:", "Only before / only after / neither:", "仅前测 / 仅后测 / 均无：") + ' ' + pair.pre_only + ' / ' + pair.post_only + ' / ' + pair.neither + '. ' +
      tr("Пары: импорт обоих этапов / ручной ввод обоих / смешанные:", "Pairs: both imported / both manual / mixed:", "配对：两阶段均导入 / 均手动 / 混合：") + ' ' + pair.paired_imported_both + ' / ' + pair.paired_manual_both + ' / ' + pair.paired_mixed + '. ' +
      tr("Различаются наборы тестов / количество вопросов:", "Different test sets / question totals:", "测试集不同 / 题目总数不同：") + ' ' + pair.imported_pairs_with_different_test_sets + ' / ' + pair.imported_pairs_with_different_question_totals + '.</p>' +
      (pair.invalid_stage_observations ? '<p class="pc-note">' + tr("Недопустимые показатели этапов исключены из расчёта; не заменены старыми ручными оценками:", "Invalid stage observations excluded; not replaced with stale manual scores:", "无效阶段观测已排除，未用旧手动成绩替代：") + ' ' + pair.invalid_stage_observations + '.</p>' : '') +
      (pair.potential_duplicate_receipt_entries ? '<p class="pc-note">' + tr("Возможные повторные файлы: совпадающие поля в нескольких записях. Групп совпадений / записей:", "Possible repeated files: matching receipt fields in multiple records. Matching groups / entries:", "可能重复文件：多条记录字段相同。匹配组 / 记录：") + ' ' + pair.potential_duplicate_receipt_groups + ' / ' + pair.potential_duplicate_receipt_entries + '. ' +
        tr("Проверьте происхождение вручную; совпадение не доказывает повтор участника и ничего не удаляет автоматически.", "Check provenance manually; matching fields do not prove a repeated participant and no data is automatically removed.", "请人工核查来源；字段匹配不证明参与者重复，数据不会自动删除。") + '</p>' : '') +
      '<p class="pc-note">' + tr("Средние по одинаковому знаменателю; импортированные баллы делятся на число вопросов до округления. Ноль — результат, прочерк — нет данных. Это журнал занятия, не подтверждение апробации или эквивалентности форм.", "Means use the same denominator; imported scores use raw question totals before rounding. Zero is observed, a dash means no data. This is a classroom journal, not pilot evidence or proof of equivalent forms.", "平均值采用相同分母；导入成绩先按原始题目总数计算，再取整。零为观测值，破折号表示无数据。本课堂日志不构成试点评估或试卷等价证据。") + '</p>' +
      (pair.small_sample_warning ? '<p class="pc-note">' + tr("Меньше пяти полных пар или есть малая подгруппа: не передавайте даже агрегаты без согласования раскрытия.", "Fewer than five complete pairs or a small subgroup: do not share even aggregates without a disclosure review.", "完整配对少于五组或存在小样本子组：未经披露审查不得分享汇总数据。") + '</p>' : '') +
      '<div class="pc-actions"><button class="btn secondary" type="button" id="pc-analytics-aggregate">' + tr("Скачать внутренние агрегаты (JSON)", "Download internal aggregates (JSON)", "下载内部汇总（JSON）") + '</button></div><p class="pc-note">' + tr("Только для внутренней работы: точные показатели, малые и дополняющие подгруппы и сравнение последовательных выгрузок могут раскрывать сведения даже без кодов. Не публикуйте без оценки раскрытия. Индивидуальный PDF и CSV ниже — отдельные локальные рабочие отчёты.", "For internal use only: exact metrics, small and complementary subgroups, and comparing sequential exports may disclose information even without codes. Do not publish without disclosure review. The individual PDF and CSV below are separate local working reports.", "仅供内部使用：精确指标、小样本及互补子组和多次导出的比较，即使没有代码也可能泄露信息。未经披露审查不得公开。下方个人 PDF 和 CSV 是独立本地工作报告。") + '</p></section>';
    var practiceResults = [], practiceStudents = 0;
    session.students.forEach(function (student) {
      var items = student.scenarioResults || [];
      if (items.length) practiceStudents += 1;
      items.forEach(function (item) { practiceResults.push(item); });
    });
    var practiceAverage = practiceResults.length ? Math.round(practiceResults.reduce(function (sum, item) { return sum + item.percent; }, 0) / practiceResults.length) : null;
    var practicePre = practiceResults.filter(function (item) { return item.stage === "pre"; }).length;
    var practicePost = practiceResults.filter(function (item) { return item.stage === "post"; }).length;
    var practiceTraining = practiceResults.filter(function (item) { return item.stage === "practice"; }).length;
    html += '<section class="pc-group-practice" aria-labelledby="pc-group-practice-title"><h4 id="pc-group-practice-title">Практика по ситуационным задачам</h4><div class="pc-analytics-summary"><article><span>Импортировано ситуаций</span><strong>' + practiceResults.length + '</strong></article><article><span>Участников с результатами</span><strong>' + practiceStudents + ' / ' + report.students + '</strong></article><article><span>Средний результат</span><strong>' + (practiceAverage == null ? "—" : practiceAverage + "%") + '</strong></article><article><span>По этапам</span><strong>' + practicePre + ' / ' + practicePost + ' / ' + practiceTraining + '</strong><small>входная / итоговая / тренировка</small></article></div><p class="pc-note">Сводка учитывает только импортированные отчёты. Повторный импорт одного отчёта не увеличивает показатели.</p></section>';
    html += '<div class="pc-analytics-tools"><div><h4>Слабые темы группы</h4><p class="pc-note">Количество участников, которым по теме требуется повторение (оценка 0 или 1).</p><div class="pc-topic-bars">';
    report.topics.forEach(function (topic) {
      var pct = topic.assessed ? Math.round(topic.weak / topic.assessed * 100) : null;
      html += '<div class="pc-topic-bar"><div><strong>' + esc(topic.label) + '</strong><span>' + (pct == null ? tr("Нет оценок", "No assessments", "无评估") : topic.weak + " / " + topic.assessed) + " · " + tr("оценено:", "assessed:", "已评估：") + " " + topic.assessed + " / " + report.students + '</span></div>' + (pct == null ? "" : '<div class="pc-track"><i style="width:' + pct + '%"></i></div>') + repeatButtons(topic) + '</div>';
    });
    html += '</div></div><div><h4>Контрольное занятие</h4><p class="pc-note">Таймер для организации учебного этапа. Он не измеряет время оказания реальной помощи.</p><label class="pc-field" for="pc-timer-preset">Лимит времени<select id="pc-timer-preset"><option value="600">10 минут</option><option value="900" selected>15 минут</option><option value="1200">20 минут</option><option value="1800">30 минут</option></select></label><div class="pc-timer" id="pc-timer-display" aria-live="off">15:00</div><div class="pc-actions"><button class="btn" type="button" id="pc-timer-start">Старт</button><button class="btn secondary" type="button" id="pc-timer-pause">Пауза</button><button class="btn ghost" type="button" id="pc-timer-reset">Сброс</button></div><p class="pc-note" id="pc-timer-status" role="status" aria-live="polite">Готов к запуску.</p></div></div>';
    html += '<div class="pc-actions"><button class="btn" type="button" id="pc-analytics-print">Отчёт группы / PDF</button><button class="btn secondary" type="button" id="pc-analytics-csv">Экспорт аналитики CSV</button></div>';
    html += '<h4>Индивидуальные карточки прогресса</h4><p class="pc-note">Динамика считается в процентных пунктах. Тематические отметки планируют повторение: оценка 0 — через 1 день, 1 — через 3 дня, 2 — через 7 дней.</p>';
    if (!session.students.some(function (student) { return student.code === selectedStudent; })) {
      selectedStudent = session.students.length ? session.students[0].code : "";
    }
    if (selectedStudent) html += '<label class="pc-field">Карточка курсанта<select id="pc-card-code">' +
      session.students.map(function (student) { return '<option' + (student.code === selectedStudent ? ' selected' : '') +
        ' value="' + esc(student.code) + '">' + esc(student.code) + ' · ситуаций ' + (student.scenarioResults || []).length + '</option>'; }).join("") + '</select></label>';
    session.students.forEach(function (student) {
      if (student.code !== selectedStudent) return;
      var a = core.studentAnalytics(student);
      html += '<article class="pc-student-card"><div class="pc-student-head"><div><strong>' + esc(student.code) + '</strong><span>Прогресс по темам: ' + a.completion + '%</span></div><span class="pc-delta">' + (a.delta == null ? "Нет сравнения" : (a.delta > 0 ? "+" : "") + a.delta + " п.п.") + '</span></div>';
      var preValue = core.stagePercent(student, "pre"), postValue = core.stagePercent(student, "post");
      var preCount = core.quizResultsSummary(student, "pre"), postCount = core.quizResultsSummary(student, "post");
      html += '<div class="pc-test-fields"><label class="pc-field">Входной тест, %<input type="number" min="0" max="100" step="1" value="' + (preValue == null ? "" : preValue) + '" data-code="' + esc(student.code) + '" data-field="preTest" placeholder="0–100"' + (preCount ? " readonly" : "") + '>' + (preCount ? '<small class="pc-note">Из ' + preCount + ' импортированных тестов</small>' : '<small class="pc-note">Можно внести вручную</small>') + '</label><label class="pc-field">Итоговый тест, %<input type="number" min="0" max="100" step="1" value="' + (postValue == null ? "" : postValue) + '" data-code="' + esc(student.code) + '" data-field="postTest" placeholder="0–100"' + (postCount ? " readonly" : "") + '>' + (postCount ? '<small class="pc-note">Из ' + postCount + ' импортированных тестов</small>' : '<small class="pc-note">Можно внести вручную</small>') + '</label></div>';
      if (student.quizResults && student.quizResults.length) {
        html += '<div class="pc-imported-results"><strong>Результаты тестов</strong><ul>' + student.quizResults.map(function (item) { return '<li>' + esc(item.stage === "pre" ? "Входной" : "Итоговый") + ': ' + esc(item.title) + ' — <strong>' + item.score + '/' + item.total + ' (' + item.percent + '%)</strong>, ' + new Date(item.completedAt).toLocaleDateString("ru-RU") + '</li>'; }).join("") + '</ul></div>';
      }
      if (student.scenarioResults && student.scenarioResults.length) {
        html += '<div class="pc-imported-results pc-scenario-results"><strong>Результаты ситуационных задач</strong><ul>' + student.scenarioResults.slice().sort(function (a,b) { return b.completedAt-a.completedAt; }).map(function (item) {
          var stageLabel = item.stage === "pre" ? "Входная практика" : item.stage === "post" ? "Итоговая практика" : "Тренировка";
          return '<li><strong>' + esc(stageLabel) + ':</strong> ' + esc(item.title) + ' — <strong>' + item.correct + '/' + item.total + ' (' + item.percent + '%)</strong>, ' + new Date(item.completedAt).toLocaleDateString("ru-RU") +
            '<details><summary>Посмотреть последовательность решений</summary><ol>' + item.decisions.map(function (decision) { return '<li>' + esc(decision.text) + ' — ' + (decision.correct ? "верно" : "ошибка") + (decision.comment ? '<p>' + esc(decision.comment) + '</p>' : '') + '</li>'; }).join("") + '</ol></details></li>';
        }).join("") + '</ul></div>';
      }
      var history = sessionHistory(student, session);
      html += '<details class="pc-session-history"><summary>История обучения · ' + history.length + ' занятий</summary>';
      if (history.length > 1) {
        html += '<div class="pc-table-wrap"><table class="pc-table"><thead><tr><th scope="col">Дата</th><th scope="col">Занятие</th><th scope="col">Практика по критериям</th><th scope="col">Тесты</th><th scope="col">Ситуации</th></tr></thead><tbody>';
        history.forEach(function (item) {
          var tests = 'Входной: ' + (item.pre == null ? '—' : item.pre + '%') + ' · итоговый: ' + (item.post == null ? '—' : item.post + '%');
          var practice = item.rubricPercent == null ? 'Не оценено' : item.rubricPercent + '%';
          var scenarios = item.scenarios ? item.scenarios + ' · среднее ' + item.scenarioAverage + '%' : 'Нет результатов';
          html += '<tr><td>' + esc(item.date) + '</td><td>' + esc(item.title) + '</td><td>' + practice + '</td><td>' + tests + '</td><td>' + scenarios + '</td></tr>';
        });
        html += '</tbody></table></div>';
      } else html += '<p class="pc-note">Для этого кода пока нет других занятий в выбранной группе. История будет накапливаться после следующих занятий.</p>';
      html += '</details>';
      html += '<div class="pc-topic-grid">';
      a.topics.forEach(function (topic) {
        html += '<label class="pc-field">' + esc(topic.label) + '<select data-code="' + esc(student.code) + '" data-topic="' + topic.id + '" aria-label="' + esc(student.code + ": " + topic.label) + '"><option value=""' + (topic.score == null ? " selected" : "") + '>Не оценено</option><option value="0"' + (topic.score === 0 ? " selected" : "") + '>0 · повторить</option><option value="1"' + (topic.score === 1 ? " selected" : "") + '>1 · с подсказкой</option><option value="2"' + (topic.score === 2 ? " selected" : "") + '>2 · самостоятельно</option></select></label>';
      });
      html += '</div><div class="pc-student-bottom"><div><strong>Персональные задания</strong>';
      if (!a.weakTopics.length) html += '<p class="pc-note">Слабые темы пока не отмечены. Заполните тематические оценки.</p>';
      else html += '<ul>' + a.weakTopics.map(function (t) { return '<li><strong>' + esc(t.label) + ':</strong> ' + esc(t.task) + '</li>'; }).join("") + '</ul>';
      html += '</div><div><strong>Повторение и достижения</strong>';
      if (a.dueTopics.length) html += '<p class="pc-note">Пора повторить: ' + a.dueTopics.map(function (t) { return esc(t.label); }).join(", ") + '.</p>';
      else html += '<p class="pc-note">Просроченных повторений пока нет.</p>';
      if (a.achievements.length) html += '<ul class="pc-achievements">' + a.achievements.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
      else html += '<p class="pc-note">Достижения появятся после заполнения результатов.</p>';
      html += '</div></div></article>';
    });
    if (!session.students.length) html += '<p class="pc-empty">Добавьте участников, чтобы сформировать индивидуальные карточки.</p>';
    host.innerHTML = html;
    manualBusy();
    if (!switched && preset) host.querySelector("#pc-timer-preset").value = preset.value;
    if (!switched && timerStatus) host.querySelector("#pc-timer-status").textContent = timerStatus.textContent;
    host.querySelector("#pc-timer-preset").disabled = timer.running;
    resetTimerDisplay();
  }
  function sessionHistory(student, currentSession) {
    var state = app.getState(), code = student.code.toLocaleLowerCase();
    return state.sessions.filter(function (item) {
      return item.group === currentSession.group && item.students.some(function (candidate) { return candidate.code.toLocaleLowerCase() === code; });
    }).map(function (item) {
      var candidate = item.students.find(function (entry) { return entry.code.toLocaleLowerCase() === code; });
      var scored = candidate.scores.filter(function (score) { return score === 0 || score === 1 || score === 2; });
      var points = scored.reduce(function (sum, score) { return sum + score; }, 0);
      var scenarios = candidate.scenarioResults || [];
      return { date: item.date, title: item.title || "Занятие", id: item.id,
        rubricPercent: scored.length ? Math.round(points / (scored.length * 2) * 100) : null,
        pre: core.stagePercent(candidate, "pre"), post: core.stagePercent(candidate, "post"),
        scenarios: scenarios.length, scenarioAverage: scenarios.length ? Math.round(scenarios.reduce(function (sum, result) { return sum + result.percent; }, 0) / scenarios.length) : null };
    }).sort(function (left, right) { return right.date.localeCompare(left.date) || right.id.localeCompare(left.id); });
  }
  function findStudent(code) { var s = current(); return s && s.students.find(function (x) { return x.code === code; }); }
  // Private integrated migration: all analytics mutations use the common
  // journal transaction API; reads are cloned and never mutated in place.
  var quizImportButton = root.querySelector("#pc-quiz-import"), quizFileInput = root.querySelector("#pc-quiz-file");
  var pendingQuizImport = null, activeQuizReader = null, quizImportGeneration = 0, quizMutationPending = null;
  var manualGeneration = 0, manualPending = null;
  function manualBusy(){host.querySelectorAll("input[data-field], select[data-topic]").forEach(function(el){el.disabled=manualPending!==null;});}
  function invalidateQuizImport(message) {
    var wasPending = !!(pendingQuizImport || activeQuizReader);
    quizImportGeneration++;
    pendingQuizImport = null;
    var reader = activeQuizReader; activeQuizReader = null;
    if (reader && reader.readyState === 1) { try { reader.abort(); } catch (_) {} }
    if (quizFileInput) quizFileInput.value = "";
    if (wasPending && message && app.isEnabled()) setStatus(message, true);
  }
  function quizContextCurrent(context) {
    if (!context || context.token !== quizImportGeneration || !app.isEnabled()) return false;
    var session = current();
    return !!(session && session.id === context.sessionId &&
      session.students.some(function (student) { return student.code === context.studentCode; }) &&
      root.querySelector("#pc-quiz-student").value === context.studentCode && root.querySelector("#pc-quiz-stage").value === context.stage);
  }
  function reportMutationFailure(result) {
    if (result && (result.mayHaveCommitted || result.historical || result.adopted === false && result.ok)) {
      setStatus(localText("Состояние журнала изменилось или запись не подтверждена. Перечитайте журнал перед повтором.", "The journal changed or the write is unverified. Reload the journal before retrying.", "日志已更改或写入未得到确认。请先重新读取日志。"),true);return;
    }
    if(result&&String(result.reason||"").indexOf("stale")===0) {
      setStatus(localText("Состояние журнала или выбранная запись изменилось. Повторите действие.", "The journal or selected record changed. Repeat the action.", "日志或所选记录已更改。请重新操作。"),true);return;
    }
    setStatus(localText("Не удалось сохранить изменение журнала. Данные повторно не начислены.", "The journal change could not be saved. No result was counted again.", "无法保存日志更改。未重复计算结果。"),true);
  }
  function mutationConfirmed(result) {
    return !!(result&&result.ok===true&&!result.mayHaveCommitted&&!result.historical&&result.adopted!==false&&
      (result.durable===true||result.temporary===true&&result.durable===false));
  }
  function temporaryNotice() {
    setStatus(localText("Изменение принято только во временной памяти. Постоянное сохранение не подтверждено.", "The change was accepted temporarily in memory only. Durable storage is not confirmed.", "更改仅临时保存在内存中。持久化存储未确认。"),true);
  }
  function capture() {
    try { return typeof app.capture==="function"?app.capture():null; } catch (_) {return null;}
  }
  function sameCapture(expected,now) {
    return !!(expected&&expected.ok&&now&&now.ok&&expected.raw===now.raw&&expected.consent===now.consent&&
      expected.revision===now.revision&&expected.epoch===now.epoch&&expected.selectionEpoch===now.selectionEpoch&&
      JSON.stringify(expected.state)===JSON.stringify(now.state));
  }
  function receiptDecision(session,student,stage,result) {
    var entries = student.quizResults || [], index = entries.findIndex(function (item) { return item.file === result.file && item.stage === stage; });
    var fp=receiptFingerprint(result), same=index>=0&&fp!==null&&receiptFingerprint(entries[index])===fp;
    var elsewhere=!same&&fp!==null&&session.students.some(function (candidate) {
      return (candidate.quizResults||[]).some(function(item,i){return !(candidate===student&&i===index)&&receiptFingerprint(item)===fp;});
    });
    return {index:index,same:same,elsewhere:elsewhere,replace:index>=0&&!same,capacity:index<0&&entries.length>=100};
  }
  if (quizImportButton && quizFileInput) {
    quizImportButton.addEventListener("click", function () {
      invalidateQuizImport();
      var session = current(), code = root.querySelector("#pc-quiz-student").value, stage = root.querySelector("#pc-quiz-stage").value;
      if(!app.isEnabled()||!session||!session.students.some(function(s){return s.code===code;})||(stage!=="pre"&&stage!=="post")){
        setStatus(localText("Сначала выберите занятие, код участника и этап тестирования.","Select a session, participant and test stage first.","请先选择课程、参与者和测验阶段。"),true);return;
      }
      if(!app.canEdit())return;
      var expected=capture();
      if(!expected||!expected.ok){reportMutationFailure(expected);return;}
      pendingQuizImport={sessionId:session.id,studentCode:code,stage:stage,token:quizImportGeneration,expected:expected};
      quizFileInput.click();
    });
    quizFileInput.addEventListener("cancel",function(){invalidateQuizImport();});
    quizFileInput.addEventListener("change",function(){
      var file=quizFileInput.files&&quizFileInput.files[0], importContext=pendingQuizImport;
      pendingQuizImport=null;
      if(!file||!app.isEnabled())return;
      if(!quizContextCurrent(importContext)){setStatus(localText("Контекст импорта устарел. Повторите выбор файла.","Import context changed. Select the file again.","导入上下文已失效。请重新选择文件。"),true);quizFileInput.value="";return;}
      if(file.size>20000){setStatus(localText("Файл результата превышает 20 КБ.","Result file exceeds 20 KB.","结果文件超过 20 KB。"),true);quizFileInput.value="";return;}
      var reader=new FileReader();activeQuizReader=reader;
      function currentReader(){return activeQuizReader===reader&&quizContextCurrent(importContext);}
      function finish(){
        if(activeQuizReader===reader&&importContext.token===quizImportGeneration){activeQuizReader=null;quizFileInput.value="";}
      }
      reader.onload=async function(){
        try {
          if(!currentReader()||!app.canEdit()||!currentReader())return;
          if(!sameCapture(importContext.expected,capture())){reportMutationFailure({reason:"stale-context"});return;}
          var raw;try{raw=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(reader.result);}
          catch(_){setStatus(localText("Не удалось прочитать файл результата в UTF-8.","Could not read the UTF-8 result file.","无法读取 UTF-8 结果文件。"),true);return;}
          var result;try{result=core.parseQuizResult(raw);}
          catch(error){
            if(error&&error.message==="Файл JSON содержит повторяющееся имя поля.")
              setStatus(localText("Файл JSON содержит повторяющиеся поля. Импорт отменён.","The JSON file contains duplicate field names. Import cancelled.","JSON 文件包含重复字段名。已取消导入。"),true);
            else if(error&&error.message==="Слишком сложная структура JSON.")
              setStatus(localText("Слишком сложная структура JSON. Импорт отменён.","JSON structure is too complex. Import cancelled.","JSON 结构过于复杂。已取消导入。"),true);
            else setStatus(localText("Не удалось проверить файл результата теста.","Could not validate the quiz result file.","无法验证测验结果文件。"),true);
            return;
          }
          var expectedSession=importContext.expected.state.sessions.find(function(s){return s.id===importContext.sessionId;});
          var expectedStudent=expectedSession&&expectedSession.students.find(function(p){return p.code===importContext.studentCode;});
          if(!expectedStudent||!currentReader())return;
          var decision=receiptDecision(expectedSession,expectedStudent,importContext.stage,result);
          if(decision.capacity){setStatus(localText("В журнале участника уже 100 результатов тестов.","The participant already has 100 quiz results.","参与者已有 100 条测验结果。"),true);return;}
          var prompt=decision.replace&&decision.elsewhere?localText("Результат этого теста уже есть на выбранном этапе; совпадающие поля также найдены в другой записи занятия. Проверьте участника и этап. Заменить выбранную запись?","This stage already has a result, and matching fields exist in another record. Check the participant and stage. Replace the selected record?","此阶段已有结果，且另一条记录存在相同字段。请核对参与者和阶段。是否替换选中的记录？"):
            decision.replace?localText("Результат этого теста на выбранном этапе уже есть. Заменить его новым?","This test result already exists for the selected stage. Replace it?","此阶段已有该测验结果。是否替换？"):
            decision.elsewhere?localText("Совпадающие поля результата уже есть в другой записи занятия. Это может быть повтор файла. Проверьте участника и этап. Принять запись?","Matching receipt fields already exist in another record. Check the participant and stage. Accept this record?","本次课程的另一条记录已保存相同结果字段。请核对参与者和阶段。接受这条记录吗？"):null;
          if(prompt&&!window.confirm(prompt))return;
          if(!currentReader()||!app.canEdit()||!sameCapture(importContext.expected,capture())){if(currentReader())reportMutationFailure({reason:"stale-context"});return;}
          quizMutationPending=importContext.token;
          var outcome=await app.mutate({expected:importContext.expected,sessionId:importContext.sessionId,studentCode:importContext.studentCode,stage:importContext.stage,allowTemporary:true,contextCheck:currentReader},function(draft,ctx){
            var next=receiptDecision(ctx.session,ctx.student,ctx.stage,result);
            if(next.capacity||next.replace&&!decision.replace||next.elsewhere&&!decision.elsewhere)throw Error("receipt revalidation");
            if(next.same)return {duplicate:true};
            var entry={file:result.file,title:result.title,score:result.score,total:result.total,percent:result.percent,completedAt:result.completedAt,stage:ctx.stage};
            if(next.index>=0)ctx.student.quizResults[next.index]=entry;else ctx.student.quizResults.push(entry);
            return {duplicate:false};
          });
          if(quizMutationPending===importContext.token)quizMutationPending=null;
          if(!currentReader())return;
          if(!mutationConfirmed(outcome)){reportMutationFailure(outcome);render();return;}
          selectedStudent=importContext.studentCode;render();
          if(outcome.temporary){temporaryNotice();return;}
          if(outcome.metadata&&outcome.metadata.duplicate){
            setStatus(localText("Такой же результат уже сохранён. Повторный импорт ничего не изменил.","The identical result is already saved. Reimport made no changes.","相同结果已保存。重复导入未做任何更改。"));return;
          }
          setStatus(localText("Результат теста импортирован. Средний балл этапа пересчитан.","Quiz result imported. The stage mean was recalculated.","测验结果已导入。阶段平均值已重新计算。"));
        } catch(_) {if(currentReader())reportMutationFailure(null);}
        finally {if(quizMutationPending===importContext.token)quizMutationPending=null;finish();}
      };
      reader.onerror=function(){if(currentReader())setStatus(localText("Не удалось прочитать файл результата.","Could not read the result file.","无法读取结果文件。"),true);finish();};
      reader.onabort=function(){finish();};
      try{reader.readAsArrayBuffer(file);}catch(_){if(currentReader())reportMutationFailure(null);finish();}
    });
    ["#pc-quiz-student","#pc-quiz-stage"].forEach(function(selector){
      root.querySelector(selector).addEventListener("change",function(){
        invalidateQuizImport(localText("Участник или этап изменён. Повторите выбор файла результата.","Participant or stage changed. Select the result file again.","参与者或阶段已更改。请重新选择结果文件。"));
      });
    });
  }
  host.addEventListener("change",async function(event){
    if(event.target.id==="pc-card-code"){manualGeneration++;selectedStudent=event.target.value;render();host.querySelector("#pc-card-code").focus({preventScroll:true});return;}
    var el=event.target,session=current(),student=el.dataset.code?findStudent(el.dataset.code):null;
    if(!student||!session)return;
    if(manualPending!==null){render();setStatus(localText("Предыдущее изменение ещё сохраняется. Дождитесь результата.","The previous edit is still being saved. Wait for its result.","上一项更改仍在保存。请等待结果。"),true);return;}
    if(!app.canEdit()){render();return;}
    var field=el.dataset.field,topicId=el.dataset.topic,value=null,reviewDate=today();
    if(field==="preTest"||field==="postTest"){
      value=el.value===""?null:Number(el.value);
      if(el.validity.badInput||value!==null&&(!Number.isInteger(value)||value<0||value>100)){render();setStatus(localText("Введите целое число от 0 до 100 или оставьте поле пустым.","Enter an integer from 0 to 100 or leave the field blank.","请输入 0 至 100 的整数或留空。"),true);return;}
    } else if(topicId&&core.topics.some(function(t){return t.id===topicId;})){
      value=el.value===""?null:Number(el.value);
      if(value!==null&&[0,1,2].indexOf(value)===-1){render();setStatus(localText("Недопустимая тематическая оценка.","Invalid topic score.","无效的主题评分。"),true);return;}
    } else return;
    var token=++manualGeneration, sessionId=session.id, code=student.code, expected=capture();
    function contextCurrent(){var active=current();return token===manualGeneration&&app.isEnabled()&&active&&active.id===sessionId&&selectedStudent===code;}
    if(!expected||!expected.ok){render();reportMutationFailure(expected);return;}
    manualPending=token;manualBusy();
    try{
      var outcome=await app.mutate({expected:expected,sessionId:sessionId,studentCode:code,allowTemporary:true,contextCheck:contextCurrent},function(draft,ctx){
        if(field==="preTest"||field==="postTest")ctx.student[field]=value;
        else if(value===null)delete ctx.student.topicScores[topicId];
        else ctx.student.topicScores[topicId]={score:value,reviewedAt:reviewDate};
        return {operation:field?"manual":"topic"};
      });
      if(!contextCurrent())return;
      render();
      if(!mutationConfirmed(outcome)){reportMutationFailure(outcome);return;}
      if(outcome.temporary){temporaryNotice();return;}
      setStatus(field?localText("Результат тестирования сохранён.","Test score saved.","测验成绩已保存。"):localText("Тематическая оценка и график повторения обновлены.","Topic score and review schedule updated.","主题评分和复习计划已更新。"));
    }catch(_){if(contextCurrent()){render();reportMutationFailure(null);}}
    finally{if(manualPending===token){manualPending=null;manualBusy();}}
  });
  function renderReport() {
    if (!app.canExport()) return;
    var session = current(); if (!session) return;
    var report = core.groupAnalytics(session);
    var html = '<h1>Отчёт об учебном прогрессе</h1><p>' + esc(session.date) + " · " + esc(session.group) + " · " + esc(session.title) + "</p><p>Участников: " + report.students + ". Входной тест: " + (report.preAverage == null ? "нет данных" : report.preAverage + "%") + ". Итоговый тест: " + (report.postAverage == null ? "нет данных" : report.postAverage + "%") + ". Средняя динамика: " + (report.delta == null ? "нет данных" : report.delta + " п.п.") + ".</p>";
    var pair = pairedAggregate(session, core);
    html += '<p>Полных пар (точные импортированные доли): ' + pair.paired + ' из ' + pair.enrolled + '. Только до / только после / нет обоих: ' + pair.pre_only + ' / ' + pair.post_only + ' / ' + pair.neither + '. До / после по полным парам: ' + (pair.pre_pct == null ? "нет данных" : pair.pre_pct + "%") + ' / ' + (pair.post_pct == null ? "нет данных" : pair.post_pct + "%") + '. Пары: оба этапа импортированы / оба введены вручную / смешанные: ' + pair.paired_imported_both + ' / ' + pair.paired_manual_both + ' / ' + pair.paired_mixed + '. Различия наборов / общего числа вопросов: ' + pair.imported_pairs_with_different_test_sets + ' / ' + pair.imported_pairs_with_different_question_totals + '. Это индивидуальный рабочий отчёт, не подтверждение апробации.</p>';
    html += '<h2>Пробелы по темам</h2><table><thead><tr><th>Тема</th><th>Оценено</th><th>Средний уровень</th><th>Нужно повторить</th><th>Рекомендованная работа</th></tr></thead><tbody>';
    report.topics.forEach(function (t) { html += "<tr><td>" + esc(t.label) + "</td><td>" + t.assessed + "</td><td>" + (t.average == null ? "—" : t.average) + "</td><td>" + t.weak + "</td><td>" + esc(t.task) + "</td></tr>"; });
    html += '</tbody></table><h2>Индивидуальная динамика</h2><table><thead><tr><th>Код</th><th>Входной тест</th><th>Итоговый тест</th><th>Динамика</th><th>Слабые темы</th><th>Достижения</th></tr></thead><tbody>';
    session.students.forEach(function (s) { var a = core.studentAnalytics(s); html += "<tr><th>" + esc(s.code) + "</th><td>" + (core.stagePercent(s, "pre") == null ? "—" : core.stagePercent(s, "pre") + "%") + "</td><td>" + (core.stagePercent(s, "post") == null ? "—" : core.stagePercent(s, "post") + "%") + "</td><td>" + (a.delta == null ? "—" : a.delta + " п.п.") + "</td><td>" + (a.weakTopics.map(function (t) { return t.label; }).map(esc).join(", ") || "—") + "</td><td>" + (a.achievements.map(esc).join(", ") || "—") + "</td></tr>"; });
    html += '</tbody></table><h2>Результаты ситуационных задач</h2><table><thead><tr><th>Код</th><th>Ситуация</th><th>Этап</th><th>Верных решений</th><th>Дата</th></tr></thead><tbody>';
    session.students.forEach(function (student) { (student.scenarioResults || []).forEach(function (item) {
      html += '<tr><th>' + esc(student.code) + '</th><td>' + esc(item.title) + '</td><td>' + esc(item.stage === "pre" ? "Входная практика" : item.stage === "post" ? "Итоговая практика" : "Тренировка") + '</td><td>' + item.correct + ' / ' + item.total + ' (' + item.percent + '%)</td><td>' + new Date(item.completedAt).toLocaleDateString("ru-RU") + '</td></tr>';
    }); });
    html += '</tbody></table><p>Учебная аналитика для обратной связи. Не является медицинской аттестацией или подтверждением профессиональной компетентности. Пустые значения не трактуются как нулевой результат.</p>';
    var printArea = root.querySelector("#pc-print-area"); printArea.innerHTML = html; document.body.classList.add("print-classroom"); window.print();
  }
  function exportAnalytics() {
    if (!app.canExport()) return;
    var session = current(); if (!session) return;
    var data = { version: 1, session: { date: session.date, group: session.group, title: session.title }, summary: core.groupAnalytics(session), students: session.students.map(function (s) { return { code: s.code, preTest: core.stagePercent(s, "pre"), postTest: core.stagePercent(s, "post"), quizResults: s.quizResults || [], scenarioResults: s.scenarioResults || [], analytics: core.studentAnalytics(s) }; }) };
    var url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })), a = document.createElement("a");
    a.href = url; a.download = "analitika-obucheniya.json"; a.click(); URL.revokeObjectURL(url);
    setStatus("Аналитика экспортирована в JSON.");
  }
  function resetTimerDisplay() {
    var display = host.querySelector("#pc-timer-display"); if (!display) return;
    var seconds = Math.max(0, Math.ceil(timer.remaining / 1000));
    display.textContent = String(Math.floor(seconds / 60)).padStart(2, "0") + ":" + String(seconds % 60).padStart(2, "0");
  }
  function stopTimer() { if (timer.interval) window.clearInterval(timer.interval); timer.interval = 0; timer.running = false; var preset = host.querySelector("#pc-timer-preset"); if (preset) preset.disabled = false; }
  function tick() {
    timer.remaining = Math.max(0, timer.deadline - Date.now()); resetTimerDisplay();
    if (timer.remaining <= 0) { stopTimer(); var label = host.querySelector("#pc-timer-status"); if (label) label.textContent = "Время этапа завершено. Перейдите к разбору."; }
  }
  host.addEventListener("click", function (event) {
    var trigger = event.target.closest ? event.target.closest("button") : event.target;
    var id = trigger && trigger.id;
    if(trigger&&trigger.dataset.repeatTopic&&trigger.dataset.repeatCatalog){
      requestRepeat(trigger.dataset.repeatTopic,trigger.dataset.repeatCatalog);return;
    }
    if (id === "pc-analytics-aggregate" && app.canExport()) {
      var session = current();
      if (!session) { setStatus(localText("Нет активного занятия.","No active session.","没有活动课程。"),true); return; }
      var aggregateUrl=null, aggregateLink=null;
      try {
        var data = pairedAggregate(session, core);
        aggregateUrl = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"], {type:"application/json;charset=utf-8"}));
        aggregateLink = document.createElement("a");
        aggregateLink.href = aggregateUrl; aggregateLink.download = "classroom-aggregate-local.json";
        document.body.appendChild(aggregateLink); aggregateLink.click();
        setStatus(localText("Внутренняя сводка агрегатов сохранена локально.","Internal aggregate file exported locally.","内部汇总文件已在本地导出。"));
      } catch (_) {
        setStatus(localText("Не удалось подготовить внутреннюю выгрузку.","Could not prepare the internal export.","无法准备内部导出。"),true);
      } finally {
        if(aggregateLink) aggregateLink.remove();
        if(aggregateUrl) window.setTimeout(function(){ URL.revokeObjectURL(aggregateUrl); },1000);
      }
    }
    if (id === "pc-analytics-print") renderReport();
    if (id === "pc-analytics-csv" && app.canExport()) { var csv = core.exportCSV({ version: 1, sessions: [current()] }); var url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })), a = document.createElement("a"); a.href = url; a.download = "analitika-obucheniya.csv"; a.click(); URL.revokeObjectURL(url); setStatus("CSV с аналитикой экспортирован."); }
    if (id === "pc-timer-start" && !timer.running) {
      if (!timer.remaining) timer.remaining = Number(host.querySelector("#pc-timer-preset").value) * 1000;
      timer.deadline = Date.now() + timer.remaining; timer.running = true; host.querySelector("#pc-timer-preset").disabled = true; timer.interval = window.setInterval(tick, 250);
      host.querySelector("#pc-timer-status").textContent = "Контрольный этап идёт.";
    }
    if (id === "pc-timer-pause" && timer.running) { tick(); stopTimer(); host.querySelector("#pc-timer-status").textContent = "Таймер на паузе."; }
    if (id === "pc-timer-reset") { stopTimer(); timer.remaining = Number(host.querySelector("#pc-timer-preset").value) * 1000; resetTimerDisplay(); host.querySelector("#pc-timer-status").textContent = "Таймер сброшен."; }
  });
  host.addEventListener("change", function (event) {
    if (event.target.id === "pc-timer-preset" && !timer.running) { timer.remaining = Number(event.target.value) * 1000; resetTimerDisplay(); host.querySelector("#pc-timer-status").textContent = "Готов к запуску."; }
  });
  window.addEventListener("afterprint", function () { document.body.classList.remove("print-classroom"); });
  root.addEventListener("pp:journal-change", function () {
    var active=current();
    if(!active||!app.isEnabled()||active.id!==lastSession){manualGeneration++;invalidateQuizImport();}
    else if(quizMutationPending===null)invalidateQuizImport();
    if (!active || !app.isEnabled()) {
      stopTimer(); lastSession = ""; selectedStudent = "";
      root.querySelector("#pc-quiz-student").innerHTML = '<option value="">Сначала добавьте участника</option>';
    }
    render();
  });
  root.addEventListener("pp:grades-change", function () { if(quizMutationPending===null)invalidateQuizImport(); render(); });
  root.addEventListener("pp:show-card", function (event) { if(selectedStudent!==event.detail)manualGeneration++; selectedStudent = event.detail; render(); });
  render();
})();
