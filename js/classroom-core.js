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
  function knownQuiz(file, total) {
    if (typeof file !== "string") return false;
    if (QUIZ_FILES.indexOf(file) !== -1 || /^topic-(?:0[1-9]|1[0-6])\.json$/.test(file)) return true;
    var mix = /^mix-[1-9a-f][0-9a-f]{0,3}-[0-3]-([1-9]\d{0,2})-[01]\.json$/.exec(file);
    return !!mix && Number(mix[1]) === total && total <= 200;
  }
  var QUIZ_FILES = ["test-01-obiazannosti.json", "test-02-algoritm.json", "test-03-slr-and.json", "test-04-krovotecheniya.json", "test-05-situacii.json"];
  // Strict duplicate-key detection for imported JSON. Retain normal JSON
  // whitespace, key order, escaped Unicode and one intentional leading BOM.
  // File reads must decode strict UTF-8 before calling this parser.
  function fitsUtf8(raw,maxBytes) {
    if(typeof raw!=="string"||!Number.isSafeInteger(maxBytes)||maxBytes<=0||raw.length>maxBytes)return false;
    var bytes=0;
    for(var i=0;i<raw.length;i++){
      var c=raw.charCodeAt(i);
      if(c<0x80)bytes++;
      else if(c<0x800)bytes+=2;
      else if(c>=0xd800&&c<=0xdbff&&i+1<raw.length&&raw.charCodeAt(i+1)>=0xdc00&&raw.charCodeAt(i+1)<=0xdfff){bytes+=4;i++;}
      else bytes+=3; // UTF-8 replacement for any lone surrogate, as TextEncoder
      if(bytes>maxBytes)return false;
    }
    return true;
  }
  function parseStrictJson(raw, maxBytes, oversizedMessage, malformedMessage) {
    var badText=malformedMessage||"Файл не является корректным JSON.";
    if(!fitsUtf8(raw,maxBytes))throw new Error(oversizedMessage||"Файл пуст или превышает допустимый размер.");
    if(raw.charAt(0)==="\ufeff")raw=raw.slice(1);
    var i=0,tokens=0,limit=Math.min(250000,maxBytes),atom=/(?:true|false|null|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[Ee][+-]?[0-9]+)?)/y;
    function bad(){throw new Error(badText);}
    function tick(){if(++tokens>limit)throw new Error("Слишком сложная структура JSON.");}
    function space(){while(i<raw.length&&(raw[i]===" "||raw[i]==="\t"||raw[i]==="\r"||raw[i]==="\n"))i++;}
    function string(){
      if(raw[i++]!=='"')bad();
      var start=i-1;
      while(i<raw.length){
        var c=raw[i++];
        if(c==="\\"){if(i>=raw.length)bad();i++;continue;}
        if(c==='"'){try{return JSON.parse(raw.slice(start,i));}catch(_){bad();}}
        if(c.charCodeAt(0)<32)bad();
      }
      bad();
    }
    function value(depth){
      if(depth>48)throw new Error("Слишком сложная структура JSON.");
      tick();space();
      if(raw[i]==="{"){
        i++;space();var names=new Set();
        if(raw[i]==="}"){i++;return;}
        while(true){
          space();tick();var name=string();
          if(names.has(name))throw new Error("Файл JSON содержит повторяющееся имя поля.");
          names.add(name);space();if(raw[i++]!==":")bad();
          value(depth+1);space();if(raw[i]==="}"){i++;return;}if(raw[i++]!==",")bad();
        }
      }
      if(raw[i]==="["){
        i++;space();if(raw[i]==="]"){i++;return;}
        while(true){value(depth+1);space();if(raw[i]==="]"){i++;return;}if(raw[i++]!==",")bad();}
      }
      if(raw[i]==='"'){string();return;}
      atom.lastIndex=i;var match=atom.exec(raw);if(!match)bad();i=atom.lastIndex;
    }
    value(0);space();if(i!==raw.length)bad();
    try{return JSON.parse(raw);}catch(_){bad();}
  }
  // Native JSON.parse decides syntax first. A linear lexical pass then
  // detects decoded duplicate member names in each object scope, which
  // JSON.parse alone silently collapses. There is no smaller data-size or
  // token cap here: existing valid persistent journals and boards remain readable.
  function rejectDuplicateStoredMembers(raw) {
    var scopes=[];
    for(var i=0;i<raw.length;i++){
      var ch=raw.charAt(i);
      if(ch==="{")scopes.push(new Set());
      else if(ch==="[")scopes.push(null);
      else if(ch==="}"||ch==="]")scopes.pop();
      else if(ch==='"'){
        var start=i,escaped=false;
        for(i++;i<raw.length;i++){
          ch=raw.charAt(i);
          if(ch==="\\"){escaped=true;i++;}
          else if(ch==='"')break;
        }
        var members=scopes[scopes.length-1];
        if(!members)continue;
        var end=i+1,next=end;
        while(next<raw.length&&/[ \t\n\r]/.test(raw.charAt(next)))next++;
        if(raw.charAt(next)!==":")continue;
        // The complete JSON already passed native syntax checking. A key
        // without an escape is its exact decoded UTF-16 content. Escaped
        // aliases still use native decoding, including surrogate pairs.
        var decoded=escaped?JSON.parse(raw.slice(start,end)):raw.slice(start+1,end-1);
        if(members.has(decoded))throw new Error("duplicate stored member");
        members.add(decoded);
      }
    }
  }
  function parseStoredJson(raw) {
    var parsed=JSON.parse(raw);
    rejectDuplicateStoredMembers(raw);
    return parsed;
  }
  function parseScenarioResult(raw) {
    var data=parseStrictJson(raw,40000,"Файл результата ситуации пуст или превышает 40 КБ.","Файл результата ситуации не является корректным JSON.");
    if (!data || typeof data !== "object" || Array.isArray(data) || data.kind !== "pp-scenario-result" || data.version !== 1) throw new Error("Это не файл результата ситуации First Aid Multitool.");
    var allowed = ["kind", "version", "scenarioId", "title", "level", "chain", "correct", "total", "timed", "elapsedSeconds", "completedAt", "decisions", "assignmentId", "assignmentTitle", "studentCode"];
    if (Object.keys(data).some(function (key) { return allowed.indexOf(key) === -1; })) throw new Error("Файл содержит неподдерживаемые поля. Скачайте результат ситуации повторно.");
    if (typeof data.scenarioId !== "string" || !/^[a-z0-9_-]{1,48}$/i.test(data.scenarioId) ||
        typeof data.title !== "string" || !data.title.trim() || data.title.length > 180 ||
        !Number.isInteger(data.level) || data.level < 1 || data.level > 3 ||
        typeof data.chain !== "boolean" || typeof data.timed !== "boolean" ||
        !Number.isInteger(data.correct) || !Number.isInteger(data.total) || data.total < 1 || data.total > 20 || data.correct < 0 || data.correct > data.total ||
        !Number.isInteger(data.elapsedSeconds) || data.elapsedSeconds < 0 || data.elapsedSeconds > 86400 ||
        !Number.isSafeInteger(data.completedAt) || data.completedAt < 1 ||
        !Array.isArray(data.decisions) || data.decisions.length !== data.total) throw new Error("В файле результата ситуации неверные поля, баллы или дата.");
    var decisions = data.decisions.map(function (item) {
      if (!item || typeof item !== "object" || Array.isArray(item) ||
          Object.keys(item).some(function (key) { return ["text", "correct", "comment", "source", "sceneId", "elapsedSeconds"].indexOf(key) === -1; }) ||
          typeof item.text !== "string" || !item.text.trim() || item.text.length > 500 ||
          typeof item.correct !== "boolean" || typeof item.comment !== "string" || item.comment.length > 1200 ||
          typeof item.source !== "string" || item.source.length > 300 ||
          (item.sceneId != null && (typeof item.sceneId !== "string" || !/^[a-z0-9_-]{1,48}$/i.test(item.sceneId))) ||
          (item.elapsedSeconds != null && (!Number.isInteger(item.elapsedSeconds) || item.elapsedSeconds < 0 || item.elapsedSeconds > 86400))) throw new Error("В файле повреждён разбор одного из решений.");
      var normalized = { text: item.text.trim(), correct: item.correct, comment: item.comment, source: item.source };
      if (item.sceneId != null) normalized.sceneId = item.sceneId;
      if (item.elapsedSeconds != null) normalized.elapsedSeconds = item.elapsedSeconds;
      return normalized;
    });
    if (decisions.filter(function (item) { return item.correct; }).length !== data.correct) throw new Error("Баллы не совпадают с последовательностью решений.");
    var assignmentId = data.assignmentId == null ? "" : text(data.assignmentId, 64);
    var assignmentTitle = data.assignmentTitle == null ? "" : text(data.assignmentTitle, 120);
    var studentCode = data.studentCode == null ? "" : text(data.studentCode, 24);
    if ((data.assignmentId != null && !/^[a-z0-9_-]{1,64}$/i.test(assignmentId)) ||
        (data.assignmentTitle != null && (!assignmentTitle || data.assignmentTitle.length > 120)) ||
        (data.studentCode != null && !/^[\p{L}\p{N}._-]{1,24}$/u.test(studentCode)) ||
        (!!assignmentId !== !!studentCode)) throw new Error("В файле неверные данные учебного задания или код курсанта.");
    return { scenarioId: data.scenarioId, title: data.title.trim(), level: data.level, chain: data.chain, correct: data.correct, total: data.total, percent: Math.round(data.correct / data.total * 100), timed: data.timed, elapsedSeconds: data.elapsedSeconds, completedAt: data.completedAt, decisions: decisions, assignmentId: assignmentId, assignmentTitle: assignmentTitle, studentCode: studentCode };
  }
  function parseScenarioMissionResult(raw) {
    var data=parseStrictJson(raw,150000,"Файл миссии пуст или превышает 150 КБ.","Файл миссии не является корректным JSON.");
    if (!data || typeof data !== "object" || Array.isArray(data) || data.kind !== "pp-scenario-mission-result" || data.version !== 1 ||
        Object.keys(data).some(function (key) { return ["kind", "version", "reportId", "assignmentId", "lessonId", "groupLabel", "assignmentTitle", "studentCode", "startedAt", "completedAt", "elapsedSeconds", "results"].indexOf(key) === -1; }) ||
        typeof data.assignmentId !== "string" || !/^[a-z0-9_-]{1,64}$/i.test(data.assignmentId) ||
        (data.lessonId != null && (typeof data.lessonId !== "string" || !/^[a-z0-9-]{1,48}$/i.test(data.lessonId))) ||
        (data.groupLabel != null && (typeof data.groupLabel !== "string" || data.groupLabel.length > 60)) ||
        (data.reportId != null && (typeof data.reportId !== "string" || !/^r-[a-z0-9]{1,16}$/i.test(data.reportId))) ||
        typeof data.assignmentTitle !== "string" || !data.assignmentTitle.trim() || data.assignmentTitle.length > 120 ||
        typeof data.studentCode !== "string" || !/^[\p{L}\p{N}._-]{1,24}$/u.test(data.studentCode) ||
        !Number.isSafeInteger(data.startedAt) || data.startedAt < 1 || !Number.isSafeInteger(data.completedAt) || data.completedAt < data.startedAt ||
        !Number.isInteger(data.elapsedSeconds) || data.elapsedSeconds < 0 || data.elapsedSeconds > 86400 ||
        !Array.isArray(data.results) || data.results.length < 1 || data.results.length > 5) throw new Error("Неверный формат отчёта учебной миссии.");
    var seen = Object.create(null);
    var results = data.results.map(function (item) {
      if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("В отчёте миссии повреждена ситуация.");
      var single = Object.assign({}, item, { kind: "pp-scenario-result", version: 1, assignmentId: data.assignmentId, assignmentTitle: data.assignmentTitle, studentCode: data.studentCode });
      var parsed = parseScenarioResult(JSON.stringify(single));
      if (seen[parsed.scenarioId]) throw new Error("В отчёте миссии повторяется одна ситуация.");
      seen[parsed.scenarioId] = true;
      parsed.reportId = data.reportId || "";
      return parsed;
    });
    return { reportId: data.reportId || "", assignmentId: data.assignmentId, lessonId: data.lessonId || "", groupLabel: String(data.groupLabel || "").trim(), assignmentTitle: data.assignmentTitle.trim(), studentCode: data.studentCode, startedAt: data.startedAt, completedAt: data.completedAt, elapsedSeconds: data.elapsedSeconds, results: results };
  }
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
        var quizResults = [];
        if (student.quizResults != null && (!Array.isArray(student.quizResults) || student.quizResults.length > 100)) throw new Error("Неверный список импортированных результатов тестов.");
        var seenQuiz = Object.create(null);
        (student.quizResults || []).forEach(function (item) {
          if (!item || typeof item !== "object" || Array.isArray(item) || !knownQuiz(item.file, item.total) || (item.stage !== "pre" && item.stage !== "post")) throw new Error("Неизвестный формат результата теста.");
          var key = item.stage + ":" + item.file;
          if (seenQuiz[key]) throw new Error("Повтор результата одного теста на одном этапе.");
          seenQuiz[key] = true;
          var title = text(item.title, 160), score = item.score, total = item.total, percent = item.percent, completedAt = item.completedAt;
          if (!title || !Number.isInteger(score) || !Number.isInteger(total) || total < 1 || total > 1000 || score < 0 || score > total || percent !== Math.round(score / total * 100) || !Number.isSafeInteger(completedAt) || completedAt < 1) throw new Error("Некорректные баллы или дата импортированного теста.");
          quizResults.push({ file: item.file, title: title, stage: item.stage, score: score, total: total, percent: percent, completedAt: completedAt });
        });
        var scenarioResults = [];
        if (student.scenarioResults != null && (!Array.isArray(student.scenarioResults) || student.scenarioResults.length > 30)) throw new Error("Неверный список результатов ситуационных задач.");
        var seenScenarios = Object.create(null);
        (student.scenarioResults || []).forEach(function (item) {
          if (!item || typeof item !== "object" || Array.isArray(item) || typeof item.scenarioId !== "string" ||
              !/^[a-z0-9_-]{1,48}$/i.test(item.scenarioId) || (item.stage !== "pre" && item.stage !== "post" && item.stage !== "practice")) throw new Error("Неизвестный формат результата ситуационной задачи.");
          var key = item.stage + ":" + item.scenarioId;
          if (seenScenarios[key]) throw new Error("Повтор результата одной ситуации на одном этапе.");
          seenScenarios[key] = true;
          var title = text(item.title, 180), correct = item.correct, total = item.total, percent = item.percent, completedAt = item.completedAt;
          if (!title || !Number.isInteger(correct) || !Number.isInteger(total) || total < 1 || total > 20 || correct < 0 || correct > total ||
              percent !== Math.round(correct / total * 100) || !Number.isSafeInteger(completedAt) || completedAt < 1 ||
              !Array.isArray(item.decisions) || item.decisions.length !== total || item.decisions.length > 20) throw new Error("Некорректные баллы или дата результата ситуации.");
          var decisions = item.decisions.map(function (decision) {
            if (!decision || typeof decision.text !== "string" || decision.text.length > 500 || typeof decision.correct !== "boolean" ||
                typeof decision.comment !== "string" || decision.comment.length > 1200 || typeof decision.source !== "string" || decision.source.length > 300 ||
                (decision.sceneId != null && (typeof decision.sceneId !== "string" || !/^[a-z0-9_-]{1,48}$/i.test(decision.sceneId))) ||
                (decision.elapsedSeconds != null && (!Number.isInteger(decision.elapsedSeconds) || decision.elapsedSeconds < 0 || decision.elapsedSeconds > 86400))) throw new Error("Повреждён разбор решения в журнале.");
            var normalizedDecision = { text: decision.text, correct: decision.correct, comment: decision.comment, source: decision.source };
            if (decision.sceneId != null) normalizedDecision.sceneId = decision.sceneId;
            if (decision.elapsedSeconds != null) normalizedDecision.elapsedSeconds = decision.elapsedSeconds;
            return normalizedDecision;
          });
          var reportId = item.reportId == null ? "" : text(item.reportId, 32);
          if (reportId && !/^r-[a-z0-9]{1,16}$/i.test(reportId)) throw new Error("Неверный идентификатор отчёта.");
          var assignmentId = item.assignmentId == null ? "" : text(item.assignmentId, 64);
          var assignmentTitle = item.assignmentTitle == null ? "" : text(item.assignmentTitle, 120);
          if ((item.assignmentId != null && item.assignmentId !== "" && !/^[a-z0-9_-]{1,64}$/i.test(assignmentId)) || (item.assignmentTitle != null && item.assignmentTitle !== "" && (!assignmentTitle || item.assignmentTitle.length > 120))) throw new Error("Неверная ссылка на учебное задание.");
          scenarioResults.push({ scenarioId: item.scenarioId, title: title, stage: item.stage, level: item.level, chain: !!item.chain, correct: correct, total: total, percent: percent, timed: !!item.timed, elapsedSeconds: Number.isInteger(item.elapsedSeconds) ? Math.max(0, Math.min(86400, item.elapsedSeconds)) : 0, completedAt: completedAt, decisions: decisions, reportId: reportId, assignmentId: assignmentId, assignmentTitle: assignmentTitle });
        });
        return { code: code, scores: scores, preTest: preTest, postTest: postTest, topicScores: topicScores, quizResults: quizResults, scenarioResults: scenarioResults };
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
  function parseQuizResult(raw) {
    var data=parseStrictJson(raw,20000,"Файл результата пуст или превышает 20 КБ.","Файл результата не является корректным JSON.");
    if (!data || typeof data !== "object" || Array.isArray(data) || data.kind !== "pp-quiz-result" || data.version !== 1) throw new Error("Это не файл результата теста First Aid Multitool.");
    var allowed = ["kind", "version", "file", "title", "score", "total", "completedAt"];
    if (Object.keys(data).some(function (key) { return allowed.indexOf(key) === -1; })) throw new Error("Файл содержит неподдерживаемые поля. Экспортируйте результат повторно со страницы теста.");
    if (!knownQuiz(data.file, data.total) || typeof data.title !== "string" || !data.title.trim() || data.title.length > 160 || !Number.isInteger(data.score) || !Number.isInteger(data.total) || data.total < 1 || data.total > 1000 || data.score < 0 || data.score > data.total || !Number.isSafeInteger(data.completedAt) || data.completedAt < 1) throw new Error("В файле результата неверные тест, баллы или дата.");
    return { file: data.file, title: data.title.trim(), score: data.score, total: data.total, percent: Math.round(data.score / data.total * 100), completedAt: data.completedAt };
  }
  function stagePercent(student, stage) {
    var entries = (student.quizResults || []).filter(function (item) { return item.stage === stage; });
    if (!entries.length) return stage === "pre" ? student.preTest : student.postTest;
    var score = entries.reduce(function (sum, item) { return sum + item.score; }, 0);
    var total = entries.reduce(function (sum, item) { return sum + item.total; }, 0);
    return total ? Math.round(score / total * 100) : null;
  }
  function quizResultsSummary(student, stage) {
    return (student.quizResults || []).filter(function (item) { return item.stage === stage; }).length;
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
    var preTest = stagePercent(student, "pre"), postTest = stagePercent(student, "post");
    var delta = preTest == null || postTest == null ? null : postTest - preTest;
    var achievements = [];
    if (preTest !== null) achievements.push("Входная точка зафиксирована");
    if (delta !== null && delta >= 10) achievements.push("Заметный рост +" + delta + " п.п.");
    if (assessed.length >= 5) achievements.push("Пять тем оценены");
    if (assessed.length === TOPICS.length && assessed.every(function (t) { return t.score === 2; })) achievements.push("Все темы на уровне 2");
    if (student.scores && student.scores.length === RUBRIC.length && student.scores.every(function (x) { return x === 2; })) achievements.push("Практическая рубрика: максимум");
    return { delta: delta, topics: topics, weakTopics: weak, dueTopics: due, achievements: achievements, completion: Math.round(assessed.length / TOPICS.length * 100) };
  }
  function groupAnalytics(session) {
    var students = session && Array.isArray(session.students) ? session.students : [];
    var pre = students.map(function (s) { return stagePercent(s, "pre"); }).filter(function (x) { return x !== null; });
    var post = students.map(function (s) { return stagePercent(s, "post"); }).filter(function (x) { return x !== null; });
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
    var rows = [["Дата", "Группа", "Занятие", "Код", "Безопасность", "Приоритет", "Выбор мероприятия", "Коммуникация", "Передача", "Оценено критериев", "Баллы", "Максимум баллов", "Входной тест %", "Итоговый тест %", "Динамика п.п.", "Слабые темы", "Повторить к", "Достижения", "Ситуаций импортировано", "Средний результат ситуаций %"]];
    state.sessions.forEach(function (session) {
      session.students.forEach(function (student) {
        var scored = student.scores.filter(function (x) { return x === 0 || x === 1 || x === 2; });
        var sum = scored.reduce(function (a, b) { return a + b; }, 0), analytics = studentAnalytics(student);
        var dueDates = analytics.topics.filter(function (t) { return t.nextReview; }).map(function (t) { return t.nextReview; }).sort();
        rows.push([session.date, session.group, session.title, student.code].concat(student.scores.map(function (x) { return x == null ? "" : x; }), [scored.length, sum, scored.length * 2, stagePercent(student, "pre") == null ? "" : stagePercent(student, "pre"), stagePercent(student, "post") == null ? "" : stagePercent(student, "post"), analytics.delta == null ? "" : analytics.delta, analytics.weakTopics.map(function (t) { return t.label; }).join(", "), dueDates[0] || "", analytics.achievements.join(", "), (student.scenarioResults || []).length, (student.scenarioResults || []).length ? Math.round(student.scenarioResults.reduce(function (n, item) { return n + item.percent; }, 0) / student.scenarioResults.length) : ""]));
      });
    });
    return "\uFEFF" + rows.map(function (row) { return row.map(csvCell).join(";"); }).join("\r\n");
  }
  function resolveImportTarget(sessions, activeSessionId, context, targetCode) {
    if (!context || typeof context !== "object" || !context.sessionId || context.sessionId !== activeSessionId) {
      throw new Error("Выбранное занятие изменилось во время чтения файла. Повторите импорт в нужном занятии.");
    }
    var session = (sessions || []).find(function (item) { return item.id === context.sessionId; });
    if (!session) throw new Error("Занятие для импорта больше не найдено. Выберите занятие и повторите попытку.");
    var code = targetCode || context.studentCode;
    var student = session.students.find(function (item) { return item.code.toLocaleLowerCase() === String(code || "").toLocaleLowerCase(); });
    if (!student) throw new Error("Выбранный код участника больше не найден в занятии. Обновите список и повторите импорт.");
    if (["pre", "post", "practice"].indexOf(context.stage) === -1) throw new Error("Выберите корректный этап импорта.");
    return { session: session, student: student, stage: context.stage };
  }
  function parseImport(raw) {
    var parsed=parseStrictJson(raw,1000000,"Файл пуст или превышает 1 МБ.","Файл не является корректным JSON.");
    return normalizeState(parsed);
  }
  root.PP_CLASSROOM_CORE = { version: VERSION, rubric: RUBRIC, topics: TOPICS, blank: blank, normalizeState: normalizeState, stats: stats, studentAnalytics: studentAnalytics, groupAnalytics: groupAnalytics, stagePercent: stagePercent, quizResultsSummary: quizResultsSummary, parseQuizResult: parseQuizResult, parseScenarioResult: parseScenarioResult, parseScenarioMissionResult: parseScenarioMissionResult, resolveImportTarget: resolveImportTarget, csvCell: csvCell, exportCSV: exportCSV, parseImport: parseImport, parseStrictJson:parseStrictJson, parseStoredJson:parseStoredJson, limits: { sessions: MAX_SESSIONS, students: MAX_STUDENTS } };
})(typeof window !== "undefined" ? window : globalThis);
