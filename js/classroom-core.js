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
        return { code: code, scores: scores };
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
  function csvCell(value) {
    var s = String(value == null ? "" : value);
    if (/^[\s\u0000-\u001f]*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function exportCSV(state) {
    var rows = [["Дата", "Группа", "Занятие", "Код", "Безопасность", "Приоритет", "Выбор мероприятия", "Коммуникация", "Передача", "Оценено критериев", "Баллы", "Максимум баллов"]];
    state.sessions.forEach(function (session) {
      session.students.forEach(function (student) {
        var scored = student.scores.filter(function (x) { return x === 0 || x === 1 || x === 2; });
        var sum = scored.reduce(function (a, b) { return a + b; }, 0);
        rows.push([session.date, session.group, session.title, student.code].concat(student.scores.map(function (x) { return x == null ? "" : x; }), [scored.length, sum, scored.length * 2]));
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
  root.PP_CLASSROOM_CORE = { version: VERSION, rubric: RUBRIC, blank: blank, normalizeState: normalizeState, stats: stats, csvCell: csvCell, exportCSV: exportCSV, parseImport: parseImport, limits: { sessions: MAX_SESSIONS, students: MAX_STUDENTS } };
})(typeof window !== "undefined" ? window : globalThis);
