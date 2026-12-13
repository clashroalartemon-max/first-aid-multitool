/* Pure, offline-safe data helpers for the teacher's local classroom register. */
(function (root) {
  "use strict";
  var VERSION = 1, MAX_SESSIONS = 100, MAX_STUDENTS = 60;
  var RUBRIC = [
    { id: "safety", label: "Безопасность обстановки" },
    { id: "priority", label: "Приоритет и последовательность" },
    { id: "choice", label: "Выбор мероприятия" },
    { id: "communication", label: "Вызов и коммуникация" },
    { id: "handover", label: "Передача бригаде" }
  ];
  var TOPICS = [
    { id: "law", label: "Правовые основы", task: "Повторить правовые основания первой помощи и решить 5 вопросов теста по обязанностям." },
    { id: "safety", label: "Безопасность", task: "Повторить оценку обстановки и пройти 2 ситуации на безопасность места происшествия." },
    { id: "bleeding", label: "Кровотечения", task: "Повторить выбор способа временной остановки кровотечения и решить 3 профильные ситуации." },
    { id: "cpr", label: "СЛР и АНД", task: "Повторить алгоритм СЛР и работу с АНД; выполнить 2 ситуации с контролем последовательности." },
    { id: "airway", label: "Дыхательные пути", task: "Повторить действия при инородном теле и оценку дыхания; решить 2 ситуации." },
    { id: "trauma", label: "Травмы и ожоги", task: "Повторить иммобилизацию, ожоги и переохлаждение; решить 3 профильные ситуации." },
    { id: "poisoning", label: "Отравления", task: "Повторить безопасный алгоритм при отравлениях и изучить методический раздел с учётом отмеченных экспертных вопросов." },
    { id: "handover", label: "Вызов и передача", task: "Отработать сообщение диспетчеру и передачу пострадавшего бригаде по контрольному списку." }
  ];
  function text(value, max) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }
  function validDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    var d = new Date(value + "T00:00:00Z");
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
  }
  function blank() { return { version: VERSION, sessions: [] }; }
  function normalizeState(input) {
    if (!input || typeof input !== "object" || Array.isArray(input) || input.version !== VERSION || !Array.isArray(input.sessions) || input.sessions.length > MAX_SESSIONS) throw new Error("Неверный формат журнала или неподдерживаемая версия.");
    var seenSessions = Object.create(null);
    var sessions = input.sessions.map(function (s) {
      if (!s || typeof s !== "object" || Array.isArray(s)) throw new Error("Повреждена запись занятия.");
      var id = text(s.id, 48), date = s.date;
      if (!/^[a-z0-9-]{1,48}$/i.test(id) || seenSessions[id] || !validDate(date)) throw new Error("У занятия неверный идентификатор или дата.");
      seenSessions[id] = true;
      if (!Array.isArray(s.students) || s.students.length > MAX_STUDENTS) throw new Error("В занятии превышен лимит обучающихся.");
      var seenStudents = Object.create(null);
      var students = s.students.map(function (student) {
        if (!student || typeof student !== "object" || Array.isArray(student)) throw new Error("Повреждена запись обучающегося.");
        var code = text(student.code, 24);
        if (!/^[\p{L}\p{N}._-]{1,24}$/u.test(code)) throw new Error("Используйте код обучающегося: до 24 букв, цифр, точки, дефиса или подчёркивания.");
        var key = code.toLocaleLowerCase();
        if (seenStudents[key]) throw new Error("Коды обучающихся в занятии должны быть уникальными.");
        seenStudents[key] = true;
        if (!Array.isArray(student.scores) || student.scores.length !== RUBRIC.length) throw new Error("Неверное число критериев оценивания.");
        var scores = student.scores.map(function (score) {
          if (score !== null && score !== 0 && score !== 1 && score !== 2) throw new Error("Оценка должна быть 0, 1, 2 или «не оценено».");
          return score;
        });
        var preTest = student.preTest == null ? null : student.preTest;
        var postTest = student.postTest == null ? null : student.postTest;
        if (preTest !== null && (!Number.isInteger(preTest) || preTest < 0 || preTest > 100)) throw new Error("Входной тест должен быть от 0 до 100%.");
        if (postTest !== null && (!Number.isInteger(postTest) || postTest < 0 || postTest > 100)) throw new Error("Итоговый тест должен быть от 0 до 100%.");
        var topicScores = {};
        if (student.topicScores != null && (typeof student.topicScores !== "object" || Array.isArray(student.topicScores))) throw new Error("Повреждены тематические оценки.");
        Object.keys(student.topicScores || {}).forEach(function (topicId) {
          if (!TOPICS.some(function (t) { return t.id === topicId; })) throw new Error("Неизвестная учебная тема: " + topicId);
          var item = student.topicScores[topicId];
          if (!item || typeof item !== "object" || (item.score !== 0 && item.score !== 1 && item.score !== 2) || !validDate(item.reviewedAt)) throw new Error("Неверная оценка или дата повторения по теме.");
          topicScores[topicId] = { score: item.score, reviewedAt: item.reviewedAt };
        });
        return { code: code, scores: scores, preTest: preTest, postTest: postTest, topicScores: topicScores };
      });
      return { id: id, date: date, group: text(s.group, 60), title: text(s.title, 100), createdAt: Number.isSafeInteger(s.createdAt) && s.createdAt > 0 ? s.createdAt : 0, students: students };
    });
    return { version: VERSION, sessions: sessions };
  }
  function stats(session) {
    var values = [];
    (session && Array.isArray(session.students) ? session.students : []).forEach(function (student) {
      (student.scores || []).forEach(function (score) { if (score === 0 || score === 1 || score === 2) values.push(score); });
    });
    var total = values.length, sum = values.reduce(function (a, b) { return a + b; }, 0);
    return { students: session && session.students ? session.students.length : 0, assessed: total, possible: (session && session.students ? session.students.length : 0) * RUBRIC.length, points: sum, maxPoints: total * 2, percent: total ? Math.round(sum / (total * 2) * 100) : null };
  }
  function addDays(date, days) {
    var d = new Date(date + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10);
  }
  function studentAnalytics(student) {
    var topics = TOPICS.map(function (topic) {
      var record = student.topicScores && student.topicScores[topic.id];
      if (!record) return { id: topic.id, label: topic.label, score: null, reviewedAt: null, nextReview: null, task: topic.task };
      var interval = record.score === 0 ? 1 : record.score === 1 ? 3 : 7;
      return { id: topic.id, label: topic.label, score: record.score, reviewedAt: record.reviewedAt, nextReview: addDays(record.reviewedAt, interval), task: topic.task };
    });
    var assessed = topics.filter(function (t) { return t.score !== null; });
    var weak = topics.filter(function (t) { return t.score !== null && t.score < 2; });
    var today = new Date().toISOString().slice(0, 10);
    var due = topics.filter(function (t) { return t.nextReview && t.nextReview <= today; });
    var delta = student.preTest == null || student.postTest == null ? null : student.postTest - student.preTest;
    var achievements = [];
    if (student.preTest !== null) achievements.push("Входная точка зафиксирована");
    if (delta !== null && delta >= 10) achievements.push("Заметный рост +" + delta + " п.п.");
    if (assessed.length >= 5) achievements.push("Пять тем оценены");
    if (assessed.length === TOPICS.length && assessed.every(function (t) { return t.score === 2; })) achievements.push("Все темы на уровне 2");
    if (student.scores && student.scores.length === RUBRIC.length && student.scores.every(function (x) { return x === 2; })) achievements.push("Практическая рубрика: максимум");
    return { delta: delta, topics: topics, weakTopics: weak, dueTopics: due, achievements: achievements, completion: Math.round(assessed.length / TOPICS.length * 100) };
  }
  function groupAnalytics(session) {
    var students = session && Array.isArray(session.students) ? session.students : [];
    var pre = students.filter(function (s) { return s.preTest !== null; }).map(function (s) { return s.preTest; });
    var post = students.filter(function (s) { return s.postTest !== null; }).map(function (s) { return s.postTest; });
    function average(a) { return a.length ? Math.round(a.reduce(function (x, y) { return x + y; }, 0) / a.length) : null; }
    var topics = TOPICS.map(function (topic) {
      var entries = students.map(function (s) { return s.topicScores && s.topicScores[topic.id]; }).filter(Boolean);
      var weak = entries.filter(function (x) { return x.score < 2; }).length;
      return { id: topic.id, label: topic.label, assessed: entries.length, average: entries.length ? Math.round(entries.reduce(function (n, x) { return n + x.score; }, 0) / entries.length * 100) / 100 : null, weak: weak, task: topic.task };
    });
    var deltas = students.map(studentAnalytics).map(function (a) { return a.delta; }).filter(function (x) { return x !== null; });
    return { students: students.length, preCount: pre.length, postCount: post.length, preAverage: average(pre), postAverage: average(post), delta: deltas.length ? average(deltas) : null, topics: topics, reviewDue: students.reduce(function (n, s) { return n + studentAnalytics(s).dueTopics.length; }, 0) };
  }
  function csvCell(value) {
    var s = String(value == null ? "" : value);
    if (/^[\s\u0000-\u001f]*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function exportCSV(state) {
    var rows = [["Дата", "Группа", "Занятие", "Код", "Безопасность", "Приоритет", "Выбор мероприятия", "Коммуникация", "Передача", "Оценено критериев", "Баллы", "Максимум баллов", "Входной тест %", "Итоговый тест %", "Динамика п.п.", "Слабые темы", "Повторить к", "Достижения"]];
    state.sessions.forEach(function (session) {
      session.students.forEach(function (student) {
        var scored = student.scores.filter(function (x) { return x === 0 || x === 1 || x === 2; });
        var sum = scored.reduce(function (a, b) { return a + b; }, 0), analytics = studentAnalytics(student);
        var dueDates = analytics.topics.filter(function (t) { return t.nextReview; }).map(function (t) { return t.nextReview; }).sort();
        rows.push([session.date, session.group, session.title, student.code].concat(student.scores.map(function (x) { return x == null ? "" : x; }), [scored.length, sum, scored.length * 2, student.preTest == null ? "" : student.preTest, student.postTest == null ? "" : student.postTest, analytics.delta == null ? "" : analytics.delta, analytics.weakTopics.map(function (t) { return t.label; }).join(", "), dueDates[0] || "", analytics.achievements.join(", ")]));
      });
    });
    return "\uFEFF" + rows.map(function (row) { return row.map(csvCell).join(";"); }).join("\r\n");
  }
  function parseImport(raw) {
    if (typeof raw !== "string" || raw.length > 1000000) throw new Error("Файл пуст или превышает 1 МБ.");
    var parsed;
    try { parsed = JSON.parse(raw); } catch (e) { throw new Error("Файл не является корректным JSON."); }
    return normalizeState(parsed);
  }
  root.PP_CLASSROOM_CORE = { version: VERSION, rubric: RUBRIC, topics: TOPICS, blank: blank, normalizeState: normalizeState, stats: stats, studentAnalytics: studentAnalytics, groupAnalytics: groupAnalytics, csvCell: csvCell, exportCSV: exportCSV, parseImport: parseImport, limits: { sessions: MAX_SESSIONS, students: MAX_STUDENTS } };
})(typeof window !== "undefined" ? window : globalThis);
