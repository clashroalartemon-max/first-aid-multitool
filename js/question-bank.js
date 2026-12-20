(function (root) {
  "use strict";

  var STORAGE_KEY = "pp-teacher-question-packs-v1";
  var MAX_PACKS = 30;
  var MAX_QUESTIONS = 200;

  function cleanText(value, max) {
    return typeof value === "string" ? value.trim().slice(0, max) : "";
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch];
    });
  }

  function filterQuestions(items, query, testFile, level) {
    var needle = cleanText(query, 200).toLocaleLowerCase();
    return (Array.isArray(items) ? items : []).filter(function (item) {
      if (!item || !item.question) return false;
      if (testFile && item.testFile !== testFile) return false;
      if (level && String(item.question.level) !== String(level)) return false;
      if (!needle) return true;
      var q = item.question;
      var haystack = [item.testTitle, q.text, q.explanation, q.source]
        .concat(q.type === "input" ? q.correct : (q.options || []))
        .concat(Array.isArray(q.explanations) ? q.explanations : [])
        .join(" ").toLocaleLowerCase();
      return haystack.indexOf(needle) !== -1;
    });
  }

  function validAnswers(q) {
    if (!Array.isArray(q.correct) || !q.correct.length) return false;
    if (q.type === "input") {
      return q.options == null && q.correct.every(function (answer) {
        return typeof answer === "string" && answer.trim().length > 0;
      });
    }
    if (q.type !== "single" && q.type !== "multiple") return false;
    return Array.isArray(q.options) && q.options.length >= 2 &&
      q.options.every(function (answer) { return typeof answer === "string"; }) &&
      (q.type !== "single" || q.correct.length === 1) &&
      q.correct.every(function (index, position) {
        return Number.isInteger(index) && index >= 0 && index < q.options.length &&
          q.correct.indexOf(index) === position;
      });
  }

  function makePack(title, selected) {
    var name = cleanText(title, 80);
    if (!name) throw new Error("Укажите название подборки.");
    if (!Array.isArray(selected) || !selected.length || selected.length > MAX_QUESTIONS) {
      throw new Error("Выберите от 1 до " + MAX_QUESTIONS + " вопросов.");
    }
    var seen = Object.create(null);
    var questions = selected.map(function (item) {
      if (!item || !/^[a-z0-9_-]{1,64}\.json$/i.test(item.testFile || "") ||
          !item.question || !/^[a-z0-9_-]{1,48}$/i.test(item.question.id || "") ||
          !validAnswers(item.question)) {
        throw new Error("В подборке обнаружен вопрос с неподдерживаемой структурой.");
      }
      var key = item.testFile + "::" + item.question.id;
      if (seen[key]) throw new Error("В подборке есть повторяющийся вопрос.");
      seen[key] = true;
      return {
        testFile: item.testFile,
        testTitle: cleanText(item.testTitle, 160),
        questionId: item.question.id,
        question: JSON.parse(JSON.stringify(item.question))
      };
    });
    return { kind: "pp-teacher-question-pack", version: 1, title: name, createdAt: Date.now(), questions: questions };
  }

  function parsePack(raw) {
    if (typeof raw !== "string" || raw.length > 500000) throw new Error("Файл подборки превышает 500 КБ.");
    var data;
    try { data = JSON.parse(raw); } catch (e) { throw new Error("Файл подборки содержит некорректный JSON."); }
    if (!data || typeof data !== "object" || Array.isArray(data) ||
        data.kind !== "pp-teacher-question-pack" || data.version !== 1 ||
        Object.keys(data).some(function (key) { return ["kind", "version", "title", "createdAt", "questions"].indexOf(key) === -1; }) ||
        !cleanText(data.title, 80) || data.title.length > 80 ||
        !Number.isFinite(data.createdAt) || !Array.isArray(data.questions) ||
        !data.questions.length || data.questions.length > MAX_QUESTIONS) {
      throw new Error("Формат подборки вопросов не поддерживается.");
    }
    var selected = data.questions.map(function (item) {
      if (!item || typeof item !== "object" || Array.isArray(item) ||
          Object.keys(item).some(function (key) { return ["testFile", "testTitle", "questionId", "question"].indexOf(key) === -1; }) ||
          typeof item.testFile !== "string" || !/^[a-z0-9_-]{1,64}\.json$/i.test(item.testFile) ||
          typeof item.questionId !== "string" || !/^[a-z0-9_-]{1,48}$/i.test(item.questionId) ||
          !item.question || item.question.id !== item.questionId) {
        throw new Error("В подборке обнаружена неподдерживаемая запись.");
      }
      return { testFile: item.testFile, testTitle: cleanText(item.testTitle, 160), question: item.question };
    });
    var checked = makePack(data.title, selected);
    checked.createdAt = data.createdAt;
    return checked;
  }

  function questionsForSelection(catalogue, loadedPack) {
    var byKey = new Map();
    (Array.isArray(catalogue) ? catalogue : []).forEach(function (item) {
      byKey.set(item.testFile + "::" + item.question.id, item);
    });
    // The local pack is a snapshot. Keep its questions if the public bank has
    // removed them or has since changed the contents under the same ID.
    (loadedPack || []).forEach(function (item) {
      byKey.set(item.testFile + "::" + item.question.id, item);
    });
    return Array.from(byKey.values());
  }

  function makeAuthoredQuestion(input, id, label) {
    var text = input && typeof input.text === "string" ? input.text.trim() : "";
    var options = input && typeof input.options === "string" ?
      input.options.split(/\r?\n/).map(function (value) { return value.trim(); }).filter(Boolean) : [];
    var level = Number(input && input.level);
    var correct = Number(input && input.correct);
    if (!/^[a-z0-9_-]{1,48}$/i.test(id || "") || !text || text.length > 360 ||
        options.length < 2 || options.length > 6 ||
        options.some(function (value) { return value.length > 160; }) ||
        new Set(options.map(function (value) { return value.toLocaleLowerCase(); })).size !== options.length ||
        !Number.isInteger(correct) || correct < 1 || correct > options.length ||
        !Number.isInteger(level) || level < 1 || level > 3) {
      throw new Error("invalid authored question");
    }
    return {
      testFile: "teacher-local.json", testTitle: label,
      question: { id: id, level: level, type: "single", text: text,
        options: options, correct: [correct - 1],
        explanation: cleanText(input.explanation, 500), source: label }
    };
  }

  var api = { filterQuestions: filterQuestions, makePack: makePack, parsePack: parsePack,
    escapeHtml: escapeHtml, questionsForSelection: questionsForSelection,
    makeAuthoredQuestion: makeAuthoredQuestion };
  root.PP_QUESTION_BANK = api;

  if (!root.document) return;
  var doc = root.document;
  var host = doc.getElementById("tp-question-bank");
  if (!host) return;

  var search = doc.getElementById("qb-search");
  var testSelect = doc.getElementById("qb-test");
  var levelSelect = doc.getElementById("qb-level");
  var titleInput = doc.getElementById("qb-title");
  var list = doc.getElementById("qb-list");
  var savedList = doc.getElementById("qb-saved");
  var status = doc.getElementById("qb-status");
  var selectedCount = doc.getElementById("qb-selected-count");
  var saveButton = doc.getElementById("qb-save");
  var exportButton = doc.getElementById("qb-export");
  var importButton = doc.getElementById("qb-import");
  var importFile = doc.getElementById("qb-import-file");
  var authorForm = doc.getElementById("qb-author-form");
  var authorStatus = doc.getElementById("qb-author-status");
  var authoredSequence = 0, authoredUnsaved = false;
  var selected = Object.create(null);
  var questions = [];
  var loadedPackQuestions = [];
  var saved = [];
  var PP = root.PP || {};

  function say(message, error) {
    if (status) {
      status.textContent = message;
      status.setAttribute("data-state", error ? "error" : "ok");
    }
  }

  function t(ru, en) { return PP.t ? PP.t(ru, en) : ru; }
  function authorText(ru, en, zh) {
    var lang = PP.getLang ? PP.getLang() : "ru";
    return lang === "zh" ? zh : lang === "en" ? en : ru;
  }

  function loadSaved() {
    try {
      var raw = root.localStorage.getItem(STORAGE_KEY);
      var data = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(data)) return [];
      return data.slice(0, MAX_PACKS).map(function (item) { return parsePack(JSON.stringify(item)); });
    } catch (e) { return []; }
  }

  function persistSaved() {
    try {
      root.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved.slice(0, MAX_PACKS)));
      return true;
    } catch (e) {
      say(t("Не удалось сохранить подборки в этом браузере.", "Could not save question packs in this browser."), true);
      return false;
    }
  }

  function selectedItems() {
    return api.questionsForSelection(questions, loadedPackQuestions).filter(function (item) {
      return !!selected[item.testFile + "::" + item.question.id];
    });
  }

  api.copyCurrentAssessmentQuestions = function () {
    return selectedItems().map(function (item) {
      var q = item.question;
      if (q.type !== "single" || !validAnswers(q)) return null;
      return {text: q.text.replace(/[\t\r\n]+/g, " "), options: q.options.slice(), correct: q.correct[0]};
    });
  };

  function updateCount() {
    var count = selectedItems().length;
    selectedCount.textContent = t("Выбрано вопросов: ", "Selected questions: ") + count;
    saveButton.disabled = !count;
    exportButton.disabled = !count;
  }

  function renderQuestions() {
    var visible = api.filterQuestions(api.questionsForSelection(questions, loadedPackQuestions),
      search.value, testSelect.value, levelSelect.value);
    if (!visible.length) {
      list.innerHTML = '<p class="qb-empty">' + escapeHtml(t("По заданным условиям вопросы не найдены.", "No questions match these filters.")) + "</p>";
      updateCount();
      return;
    }
    list.innerHTML = visible.map(function (item) {
      var q = item.question;
      var key = item.testFile + "::" + q.id;
      var checked = !!selected[key];
      var freeText = q.type === "input";
      var options = (freeText ? q.correct : q.options).map(function (option, index) {
        var correct = !freeText && q.correct.indexOf(index) !== -1;
        return '<li' + (correct ? ' class="qb-correct"' : "") + '>' + escapeHtml(option) +
          (correct ? ' <strong>' + escapeHtml(t("Правильный вариант", "Correct option")) + "</strong>" : "") + "</li>";
      }).join("");
      return '<article class="qb-question"><label class="qb-pick"><input type="checkbox" data-qb-select="' + escapeHtml(key) + '"' +
        (checked ? " checked" : "") + '><span><strong>' + escapeHtml(item.testTitle) + " · " + escapeHtml(q.id) +
        "</strong><span>" + escapeHtml(q.text) + '</span></span></label><details><summary>' +
        escapeHtml(t("Показать варианты и пояснение", "Show options and explanation")) +
        '</summary>' +
        (freeText ? '<p>' + escapeHtml(t("Допустимые ответы", "Accepted answers")) + '</p>' : '') +
        '<ol>' + options + '</ol><p>' + escapeHtml(q.explanation || "") +
        '</p><p class="qb-source">' + escapeHtml(q.source || "") + "</p></details></article>";
    }).join("");
    updateCount();
  }

  function renderSaved() {
    if (!saved.length) {
      savedList.innerHTML = '<p class="qb-empty">' + escapeHtml(t("Сохранённых подборок пока нет.", "No saved question packs yet.")) + "</p>";
      return;
    }
    savedList.innerHTML = saved.map(function (pack, index) {
      return '<article class="qb-saved-card"><div><strong>' + escapeHtml(pack.title) + '</strong><p>' +
        escapeHtml(pack.questions.length) + " · " + escapeHtml(t("вопросов", "questions")) +
        '</p></div><div class="qb-actions"><button type="button" class="btn ghost" data-qb-load="' + index + '">' +
        escapeHtml(t("Загрузить", "Load")) + '</button><button type="button" class="btn ghost" data-qb-download="' + index + '">' +
        escapeHtml(t("Скачать JSON", "Download JSON")) + '</button><button type="button" class="btn ghost" data-qb-delete="' + index + '">' +
        escapeHtml(t("Удалить", "Delete")) + "</button></div></article>";
    }).join("");
  }

  function downloadPack(pack) {
    var blob = new Blob([JSON.stringify(pack, null, 2)], { type: "application/json;charset=utf-8" });
    var url = root.URL.createObjectURL(blob);
    var link = doc.createElement("a");
    link.href = url;
    link.download = "question-pack-" + pack.createdAt + ".json";
    doc.body.appendChild(link);
    link.click();
    link.remove();
    root.URL.revokeObjectURL(url);
  }

  search.addEventListener("input", renderQuestions);
  testSelect.addEventListener("change", renderQuestions);
  levelSelect.addEventListener("change", renderQuestions);
  list.addEventListener("change", function (event) {
    var target = event.target;
    if (!target || !target.dataset || !target.dataset.qbSelect) return;
    selected[target.dataset.qbSelect] = target.checked;
    updateCount();
  });

  if (authorForm) authorForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var sayAuthor = function (message, error) {
      authorStatus.textContent = message;
      authorStatus.setAttribute("data-state", error ? "error" : "ok");
    };
    if (selectedItems().length >= MAX_QUESTIONS) {
      sayAuthor(authorText("В подборке уже 200 вопросов.", "This pack already contains 200 questions.", "此题集已有 200 道题。"), true);
      return;
    }
    try {
      var values = new FormData(authorForm);
      var id = "local-" + Date.now().toString(36) + "-" + (++authoredSequence).toString(36);
      var authorLabel = authorText("Авторские вопросы преподавателя", "Teacher-authored questions", "教师自编问题");
      var item = api.makeAuthoredQuestion({text:values.get("question"), options:values.get("options"),
        correct:values.get("correct"), level:values.get("level"), explanation:values.get("explanation")},
        id, authorLabel);
      loadedPackQuestions = loadedPackQuestions.concat([item]);
      selected[item.testFile + "::" + item.question.id] = true;
      authoredUnsaved = true;
      search.value = testSelect.value = levelSelect.value = "";
      renderQuestions();
      authorForm.reset();
      sayAuthor(authorText("Вопрос добавлен в черновик. Сохраните подборку перед закрытием.",
        "Question added to the draft. Save the pack before leaving.", "问题已加入草稿。离开前请保存题集。"), false);
    } catch (error) {
      sayAuthor(authorText("Заполните вопрос, 2–6 разных вариантов и номер одного правильного ответа.",
        "Enter the question, 2–6 distinct options and the number of one correct answer.", "请输入问题、2–6 个不同选项和一个正确选项的编号。"), true);
    }
  });

  saveButton.addEventListener("click", function () {
    try {
      var pack = api.makePack(titleInput.value, selectedItems());
      saved = [pack].concat(saved.filter(function (item) { return item.title !== pack.title; })).slice(0, MAX_PACKS);
      if (!persistSaved()) return;
      authoredUnsaved = false;
      if (authorStatus) authorStatus.textContent = "";
      renderSaved();
      say(t("Подборка сохранена локально. Исходный банк вопросов не изменён.", "Question pack saved locally. The source question bank was not changed."));
    } catch (error) { say(error.message, true); }
  });

  exportButton.addEventListener("click", function () {
    try {
      var pack = api.makePack(titleInput.value || t("Подборка вопросов", "Question pack"), selectedItems());
      downloadPack(pack);
      say(t("JSON-файл подборки подготовлен.", "Question pack JSON is ready."));
    } catch (error) { say(error.message, true); }
  });

  savedList.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.dataset) return;
    var index;
    if (target.dataset.qbLoad != null) {
      index = Number(target.dataset.qbLoad);
      if (!Number.isInteger(index) || !saved[index]) return;
      if (authoredUnsaved && !root.confirm(authorText("Заменить черновик с несохранёнными авторскими вопросами?",
        "Replace the draft containing unsaved authored questions?", "是否替换含有未保存自编问题的草稿？"))) return;
      authoredUnsaved = false;
      selected = Object.create(null);
      loadedPackQuestions = saved[index].questions;
      search.value = testSelect.value = levelSelect.value = "";
      loadedPackQuestions.forEach(function (item) {
        selected[item.testFile + "::" + item.question.id] = true;
      });
      titleInput.value = saved[index].title;
      renderQuestions();
      say(t("Подборка загружена в список выбранных вопросов.", "Question pack loaded into the selection."));
    } else if (target.dataset.qbDownload != null) {
      index = Number(target.dataset.qbDownload);
      if (saved[index]) downloadPack(saved[index]);
    } else if (target.dataset.qbDelete != null) {
      index = Number(target.dataset.qbDelete);
      if (!Number.isInteger(index) || !saved[index]) return;
      saved.splice(index, 1);
      if (persistSaved()) { renderSaved(); say(t("Подборка удалена.", "Question pack deleted.")); }
    }
  });

  importButton.addEventListener("click", function () {
    importFile.click();
  });

  importFile.addEventListener("change", function () {
    var file = importFile.files && importFile.files[0];
    if (!file) return;
    if (file.size > 500000) {
      say(t("Файл подборки превышает 500 КБ.", "Question pack file exceeds 500 KB."), true);
      importFile.value = "";
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var pack = api.parsePack(String(reader.result || ""));
        saved = [pack].concat(saved.filter(function (item) { return item.title !== pack.title; })).slice(0, MAX_PACKS);
        if (!persistSaved()) return;
        renderSaved();
        say(t("Подборка импортирована и сохранена локально.", "Question pack imported and saved locally."));
      } catch (error) {
        say(error.message, true);
      } finally {
        importFile.value = "";
      }
    };
    reader.onerror = function () {
      say(t("Не удалось прочитать файл подборки.", "Could not read the question pack file."), true);
      importFile.value = "";
    };
    reader.readAsText(file);
  });

  saved = loadSaved();
  renderSaved();

  Promise.resolve().then(function () {
    if (typeof PP.loadJson !== "function") throw new Error("PP.loadJson is unavailable");
    return PP.loadJson("tests/index.json");
  }).then(function (index) {
    var entries = Array.isArray(index) ? index : index.tests;
    if (!Array.isArray(entries) || !entries.length) throw new Error("В индексе нет тестов.");
    testSelect.innerHTML = '<option value="">' + escapeHtml(t("Все тесты", "All tests")) + "</option>" +
      entries.map(function (entry) {
        return '<option value="' + escapeHtml(entry.file) + '">' + escapeHtml(entry.title) + "</option>";
      }).join("");
    return Promise.all(entries.map(function (entry) {
      return PP.loadJson("tests/" + entry.file).then(function (data) {
        return (data.questions || []).map(function (question) {
          return { testFile: entry.file, testTitle: entry.title, question: question };
        });
      });
    }));
  }).then(function (groups) {
    questions = [].concat.apply([], groups);
    renderQuestions();
    say(t("Банк загружен. Исходные вопросы доступны только для просмотра.", "Question bank loaded. Source questions are read-only."));
  }).catch(function () {
    say(t("Не удалось загрузить банк вопросов. Проверьте соединение и обновите страницу.", "Could not load the question bank. Check your connection and reload."), true);
    list.textContent = t("Список вопросов недоступен.", "Question list unavailable.");
  });
})(typeof window !== "undefined" ? window : globalThis);
