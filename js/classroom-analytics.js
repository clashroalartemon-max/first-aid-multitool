/* Teacher analytics: diagnostics, individual tasks, review intervals and lesson timer. */
(function () {
  "use strict";
  // Aggregates for the current teaching session: no identifiers, dates, labels,
  // input rows or per-participant data. This is not the contest pilot dataset.
  function pairedAggregate(session, core) {
    var students = session && Array.isArray(session.students) ? session.students : [];
    var preCount = 0, postCount = 0, paired = [], preOnly = 0, postOnly = 0, neither = 0;
    var importedBoth = 0, manualOrMixed = 0, differentTestSets = 0;
    function score(student, stage) {
      var n = core.stagePercent(student, stage);
      return Number.isFinite(n) && n >= 0 && n <= 100 ? n : null;
    }
    function average(values) {
      if (!values.length) return null;
      var x = values.reduce(function (a, b) { return a + b; }, 0) / values.length;
      var magnitude = Math.floor(Math.abs(x) * 100 + .5 + 1e-9) / 100;
      return x < 0 && magnitude ? -magnitude : magnitude;
    }
    students.forEach(function (student) {
      var before = score(student, "pre"), after = score(student, "post");
      if (before !== null) preCount++;
      if (after !== null) postCount++;
      if (before === null || after === null) {
        if (before !== null) preOnly++; else if (after !== null) postOnly++; else neither++;
        return;
      }
      paired.push([before, after]);
      var preTests = (student.quizResults || []).filter(function (r) { return r.stage === "pre"; }).map(function (r) { return r.file; }).sort();
      var postTests = (student.quizResults || []).filter(function (r) { return r.stage === "post"; }).map(function (r) { return r.file; }).sort();
      if (preTests.length && postTests.length) {
        importedBoth++;
        if (preTests.join("\n") !== postTests.join("\n")) differentTestSets++;
      } else manualOrMixed++;
    });
    var measures = {enrolled:students.length, pre_observed:preCount, post_observed:postCount,
      paired:paired.length, incomplete:students.length-paired.length, pre_only:preOnly,post_only:postOnly,neither:neither,
      paired_imported_both:importedBoth, paired_manual_or_mixed:manualOrMixed, imported_pairs_with_different_test_sets:differentTestSets};
    var smallCells = Object.keys(measures).filter(function (name) { return measures[name] > 0 && measures[name] < 5; }).sort();
    return {
      schema: "pp-classroom-paired-aggregate-1", report_scope: "LOCAL_TEACHING_DESCRIPTIVE_AGGREGATES",
      provenance_verified: false, external_approval_required: true,
      small_sample_warning: paired.length < 5 || smallCells.length > 0,
      small_cell_fields: smallCells,
      enrolled: students.length, pre_observed: preCount, post_observed: postCount,
      paired: paired.length, incomplete: students.length - paired.length,
      pre_only: preOnly, post_only: postOnly, neither: neither,
      pre_pct: average(paired.map(function (p) { return p[0]; })),
      post_pct: average(paired.map(function (p) { return p[1]; })),
      delta_pp: average(paired.map(function (p) { return p[1] - p[0]; })),
      paired_imported_both: importedBoth, paired_manual_or_mixed: manualOrMixed,
      imported_pairs_with_different_test_sets: differentTestSets,
      data_state: !students.length ? "NO_RECORDS" : !preCount && !postCount ? "NO_MEASUREMENTS" : paired.length ? "PAIRED_AVAILABLE" : "NO_COMPLETE_PAIRS"
    };
  }
  if (typeof module !== "undefined" && module.exports) { module.exports = { pairedAggregate: pairedAggregate }; return; }
  var root = document.getElementById("pp-classroom"), core = window.PP_CLASSROOM_CORE;
  if (!root || !core) return;
  var host = root.querySelector("#pc-analytics-content"), app = window.PP_CLASSROOM_APP;
  if (!host || !app) return;
  var timer = { remaining: 900000, running: false, deadline: 0, interval: 0 };
  function esc(value) { return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;"); }
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function current() { return app.getActive(); }
  function setStatus(message, error) { app.say(message, error); }
  var selectedStudent = "", lastSession = "";
  function render() {
    if (!app.isEnabled()) { host.innerHTML = '<p class="pc-empty">Включите журнал, чтобы пользоваться аналитикой.</p>'; return; }
    var session = current();
    if (!session) { host.innerHTML = '<p class="pc-empty">Создайте занятие и добавьте участников.</p>'; return; }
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
    var html = `<h3>Аналитика обучения и повторение</h3><div class="pc-analytics-summary"><article><span>Участников</span><strong>${report.students}</strong></article><article><span>Входной тест · среднее</span><strong>${report.preAverage == null ? "—" : report.preAverage + "%"}</strong><small>${report.preCount} из ${report.students} заполнено</small></article><article><span>Итоговый тест · среднее</span><strong>${report.postAverage == null ? "—" : report.postAverage + "%"}</strong><small>${report.postCount} из ${report.students} заполнено</small></article><article><span>Динамика группы</span><strong>${report.delta == null ? "—" : (report.delta > 0 ? "+" : "") + report.delta + " п.п."}</strong><small>по участникам с двумя результатами</small></article></div>`;
    var pair = pairedAggregate(session, core);
    function metric(value, unit) { return value == null ? "—" : value + unit; }
    function tr(ru, en, zh) { return '<span data-atlas-en="' + esc(en) + '" data-atlas-zh="' + esc(zh) + '">' + esc(ru) + '</span>'; }
    html += '<section class="pc-group-practice" aria-labelledby="pc-paired-title"><h4 id="pc-paired-title">' + tr("Парное сравнение записей до и после", "Matched before/after records", "配对的前测和后测记录") + '</h4><div class="pc-analytics-summary">' +
      '<article><span>' + tr("Полных пар", "Complete pairs", "完整配对") + '</span><strong>' + pair.paired + ' / ' + pair.enrolled + '</strong></article>' +
      '<article><span>' + tr("До · только пары", "Before · matched only", "前测 · 仅配对") + '</span><strong>' + metric(pair.pre_pct, "%") + '</strong></article>' +
      '<article><span>' + tr("После · только пары", "After · matched only", "后测 · 仅配对") + '</span><strong>' + metric(pair.post_pct, "%") + '</strong></article>' +
      '<article><span>' + tr("Изменение · только пары", "Change · matched only", "变化 · 仅配对") + '</span><strong>' + (pair.delta_pp == null ? "—" : pair.delta_pp + " " + tr("п.п.", "pp", "百分点")) + '</strong></article></div>' +
      '<p class="pc-note">' + tr("Только до / только после / нет обоих:", "Only before / only after / neither:", "仅前测 / 仅后测 / 均无：") + ' ' + pair.pre_only + ' / ' + pair.post_only + ' / ' + pair.neither + '. ' +
      tr("Пары с импортом на обоих этапах / с ручным вводом или смешанные:", "Pairs imported at both stages / manual or mixed:", "两阶段均导入 / 手动或混合配对：") + ' ' + pair.paired_imported_both + ' / ' + pair.paired_manual_or_mixed + '. ' +
      tr("Различающиеся наборы импортированных тестов:", "Different imported test sets:", "导入测试集不同：") + ' ' + pair.imported_pairs_with_different_test_sets + '.</p>' +
      '<p class="pc-note">' + tr("Средние по одинаковому знаменателю; ноль — результат, прочерк — нет данных. Это журнал занятия, не подтверждение апробации. Разные наборы тестов не подтверждают эквивалентность форм.", "Means use the same denominator; zero is observed, a dash means no data. This is a classroom journal, not pilot evidence. Different test sets do not establish form equivalence.", "平均值采用相同分母；零是观测值，破折号表示无数据。本课堂日志不构成试点评估证据；不同测试集不能证明试卷等价。") + '</p>' +
      (pair.small_sample_warning ? '<p class="pc-note">' + tr("Меньше пяти полных пар или есть малая подгруппа: не передавайте даже агрегаты без согласования раскрытия.", "Fewer than five complete pairs or a small subgroup: do not share even aggregates without a disclosure review.", "完整配对少于五组或存在小样本子组：未经披露审查不得分享汇总数据。") + '</p>' : '') +
      '<div class="pc-actions"><button class="btn secondary" type="button" id="pc-analytics-aggregate">' + tr("Скачать только агрегаты (JSON)", "Download aggregates only (JSON)", "仅下载汇总（JSON）") + '</button></div><p class="pc-note">' + tr("В этой выгрузке нет кодов, дат, названия группы и отдельных результатов. Индивидуальный PDF и CSV ниже — отдельные локальные рабочие отчёты.", "This export excludes codes, dates, group names and individual records. The individual PDF and CSV below are separate local working reports.", "本导出不含代码、日期、班级名称或个人记录。下方个人 PDF 和 CSV 是独立本地工作报告。") + '</p></section>';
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
      html += '<div class="pc-topic-bar"><div><strong>' + esc(topic.label) + '</strong><span>' + (pct == null ? tr("Нет оценок", "No assessments", "无评估") : topic.weak + " / " + topic.assessed) + " · " + tr("оценено:", "assessed:", "已评估：") + " " + topic.assessed + " / " + report.students + '</span></div>' + (pct == null ? "" : '<div class="pc-track"><i style="width:' + pct + '%"></i></div>') + '</div>';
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
  function saveChange(message) { if (app.save()) { render(); setStatus(message || "Аналитика сохранена локально."); } else render(); }
  var quizImportButton = root.querySelector("#pc-quiz-import"), quizFileInput = root.querySelector("#pc-quiz-file"), pendingQuizImport = null;
  if (quizImportButton && quizFileInput) {
    quizImportButton.addEventListener("click", function () {
      var session = current(), code = root.querySelector("#pc-quiz-student").value, stage = root.querySelector("#pc-quiz-stage").value;
      if (!app.isEnabled() || !session || !session.students.some(function (student) { return student.code === code; }) || (stage !== "pre" && stage !== "post")) { setStatus("Сначала выберите занятие, код участника и этап тестирования.", true); return; }
      if (!app.canEdit()) return;
      pendingQuizImport = { sessionId: session.id, studentCode: code, stage: stage };
      quizFileInput.click();
    });
    quizFileInput.addEventListener("change", function () {
      var file = quizFileInput.files && quizFileInput.files[0], importContext = pendingQuizImport;
      pendingQuizImport = null;
      if (!file || !app.isEnabled()) return;
      if (!importContext) { setStatus("Контекст импорта устарел. Повторите выбор файла.", true); quizFileInput.value = ""; return; }
      if (file.size > 20000) { setStatus("Файл результата превышает 20 КБ.", true); quizFileInput.value = ""; return; }
      var reader = new FileReader();
      reader.onload = function () {
        try {
          if (!app.canEdit()) return;
          var result = core.parseQuizResult(String(reader.result || ""));
          var activeSession = current();
          var target = core.resolveImportTarget(app.getState().sessions, activeSession && activeSession.id, importContext, importContext.studentCode);
          var stage = target.stage, code = target.student.code, student = target.student;
          if (stage !== "pre" && stage !== "post") throw new Error("Выберите участника и этап тестирования.");
          var entries = student.quizResults || [];
          var existing = entries.findIndex(function (item) { return item.file === result.file && item.stage === stage; });
          if (existing < 0 && entries.length >= 100) throw new Error("В журнале участника уже 100 результатов тестов.");
          if (existing >= 0 && !window.confirm("Результат этого теста на выбранном этапе уже есть. Заменить его новым?")) return;
          if (!app.canEdit()) return;
          student.quizResults = entries;
          var entry = { file: result.file, title: result.title, score: result.score, total: result.total, percent: result.percent, completedAt: result.completedAt, stage: stage };
          if (existing >= 0) student.quizResults[existing] = entry; else student.quizResults.push(entry);
          if (app.save()) { selectedStudent = code; render(); setStatus("Результат теста импортирован для кода " + code + ". Средний балл этапа пересчитан."); }
        } catch (error) { setStatus(error.message || "Не удалось импортировать результат.", true); }
        finally { quizFileInput.value = ""; }
      };
      reader.onerror = function () { setStatus("Не удалось прочитать файл результата.", true); quizFileInput.value = ""; };
      reader.readAsText(file, "utf-8");
    });
  }
  host.addEventListener("change", function (event) {
    if (event.target.id === "pc-card-code") {
      selectedStudent = event.target.value; render(); host.querySelector("#pc-card-code").focus({preventScroll:true}); return;
    }
    var el = event.target, student = el.dataset.code ? findStudent(el.dataset.code) : null;
    if (!student) return;
    if (!app.canEdit()) {
      if (el.dataset.field === "preTest" || el.dataset.field === "postTest") el.value = student[el.dataset.field] == null ? "" : student[el.dataset.field];
      else if (el.dataset.topic) el.value = student.topicScores[el.dataset.topic]?.score ?? "";
      return;
    }
    if (el.dataset.field === "preTest" || el.dataset.field === "postTest") {
      var value = el.value === "" ? null : Number(el.value);
      if (el.validity.badInput || (value !== null && (!Number.isInteger(value) || value < 0 || value > 100))) { el.value = student[el.dataset.field] == null ? "" : student[el.dataset.field]; setStatus("Введите целое число от 0 до 100.", true); return; }
      student[el.dataset.field] = value; saveChange("Результат тестирования сохранён.");
    } else if (el.dataset.topic) {
      var score = el.value === "" ? null : Number(el.value), topicId = el.dataset.topic;
      if (score === null) delete student.topicScores[topicId];
      else student.topicScores[topicId] = { score: score, reviewedAt: today() };
      saveChange("Тематическая оценка и график повторения обновлены.");
    }
  });
  function renderReport() {
    if (!app.canExport()) return;
    var session = current(); if (!session) return;
    var report = core.groupAnalytics(session);
    var html = '<h1>Отчёт об учебном прогрессе</h1><p>' + esc(session.date) + " · " + esc(session.group) + " · " + esc(session.title) + "</p><p>Участников: " + report.students + ". Входной тест: " + (report.preAverage == null ? "нет данных" : report.preAverage + "%") + ". Итоговый тест: " + (report.postAverage == null ? "нет данных" : report.postAverage + "%") + ". Средняя динамика: " + (report.delta == null ? "нет данных" : report.delta + " п.п.") + ".</p>";
    var pair = pairedAggregate(session, core);
    html += '<p>Полных пар: ' + pair.paired + ' из ' + pair.enrolled + '. Только до / только после / нет обоих: ' + pair.pre_only + ' / ' + pair.post_only + ' / ' + pair.neither + '. До / после по полным парам: ' + (pair.pre_pct == null ? "нет данных" : pair.pre_pct + "%") + ' / ' + (pair.post_pct == null ? "нет данных" : pair.post_pct + "%") + '. Это индивидуальный рабочий отчёт, не подтверждение апробации.</p>';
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
    if (id === "pc-analytics-aggregate" && app.canExport()) {
      var session = current();
      if (!session) return;
      var data = pairedAggregate(session, core);
      var aggregateUrl = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json;charset=utf-8" })), aggregateLink = document.createElement("a");
      aggregateLink.href = aggregateUrl; aggregateLink.download = "classroom-aggregate-local.json";
      document.body.appendChild(aggregateLink); aggregateLink.click(); aggregateLink.remove(); window.setTimeout(function () { URL.revokeObjectURL(aggregateUrl); }, 1000);
      var lang = window.PP && window.PP.getLang ? window.PP.getLang() : "ru";
      setStatus(({en:"Local aggregate file exported.",zh:"本地汇总文件已导出。"})[lang] || "Локальная сводка агрегатов экспортирована.");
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
    if (!current() || !app.isEnabled()) {
      stopTimer(); lastSession = ""; selectedStudent = "";
      root.querySelector("#pc-quiz-student").innerHTML = '<option value="">Сначала добавьте участника</option>';
    }
    render();
  });
  root.addEventListener("pp:grades-change", render);
  root.addEventListener("pp:show-card", function (event) { selectedStudent = event.detail; render(); });
  render();
})();
