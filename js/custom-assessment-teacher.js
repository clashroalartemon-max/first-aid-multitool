(function (root) {
  "use strict";
  var doc = root.document, api = root.PP_CUSTOM_ASSESSMENT;
  var box = doc && doc.getElementById("tp-graded-assessment");
  if (!box || !api) return;
  var lang = root.PP ? root.PP.getLang() : doc.documentElement.lang;
  function t(ru,en,zh) { return lang === "en" ? en : lang === "zh" ? zh : ru; }
  function el(id) { return doc.getElementById(id); }
  var form = el("ca-teacher-form"), setupStatus = el("ca-setup-status");
  var status = el("ca-journal-status"), table = el("ca-gradebook").tBodies[0];
  var publicButton = el("ca-download-assignment"), privateButton = el("ca-download-key");
  var keyFile = el("ca-key-file"), reportFile = el("ca-report-file"), activeCaption = el("ca-key-caption");
  var persist = el("ca-persist"), clear = el("ca-clear-journal"), downloadJournal = el("ca-download-journal");
  var storeKey = "pp-custom-assessment-journal-v1", recordLimit = api.journalLimit, fileLimit = 256 * 1024;
  var restore = el("ca-restore"), restoreRead = 0;
  var key = null, assignment = null, entries = [], keyRead = 0, reportRead = 0, storageLocked = false, storedSnapshot = undefined;

  function message(node, text, failed) {
    node.textContent = text;
    node.dataset.state = failed ? "error" : "ok";
  }
  function storedNotice() {
    return t("Не удалось сохранить журнал. Скачайте таблицу перед закрытием.", "Could not save this journal. Download a copy before closing.", "无法保存成绩册。关闭页面前请下载一份。");
  }
  function changedElsewhere() {
    return t("Журнал изменён в другой вкладке. Перезагрузите страницу перед записью.",
      "Another tab changed the journal. Reload this page before writing again.", "另一标签页已更改成绩册，请刷新本页后再写入。");
  }
  function serialized(action) {
    return root.navigator.locks ? root.navigator.locks.request(storeKey, action) : Promise.resolve().then(action);
  }
  function updateStorage(next) {
    if (root.localStorage.getItem(storeKey) !== storedSnapshot) return false;
    const value = next === null ? null : JSON.stringify(next);
    if (value === null) root.localStorage.removeItem(storeKey);
    else root.localStorage.setItem(storeKey,value);
    storedSnapshot = value;
    return true;
  }
  function saveEntries(next) {
    if (persist.checked) {
      try {
        if (!updateStorage(next)) {
          message(status,changedElsewhere(),true);
          return false;
        }
      } catch (e) {
        message(status,t("Запись не сохранена. Проверьте свободное место и повторите импорт.",
          "Nothing was saved. Check available storage and retry the import.", "未保存。请检查可用空间后重新导入。"),true);
        return false;
      }
    }
    entries = next;
    render();
    return true;
  }
  function render() {
    table.replaceChildren();
    entries.forEach(function (item) {
      var row = doc.createElement("tr");
      [item.title,item.code,item.score + "/" + item.total,item.percent + "%",item.grade,
        item.status === "expired" ? t("Время истекло","Time expired","时间已到") : t("Завершено","Completed","已完成")].forEach(function (value) {
        var cell = doc.createElement("td");
        cell.textContent = value;
        row.appendChild(cell);
      });
      table.appendChild(row);
    });
    downloadJournal.disabled = !entries.length;
    restore.disabled = storageLocked;
    clear.disabled = !entries.length && !storageLocked;
    var summary = t("Записей: ","Entries: ","记录数：") + entries.length;
    if (entries.length) {
      var sum = entries.reduce(function (total, row) { return total + row.grade; }, 0);
      var mean = (sum / entries.length).toLocaleString(lang, {maximumFractionDigits:2});
      summary += t(" · Средняя оценка: ", " · Mean grade: ", " · 平均成绩：") + mean;
    }
    el("ca-gradebook-count").textContent = summary;
  }
  function load() {
    try {
      var raw = storedSnapshot = root.localStorage.getItem(storeKey);
      if (raw === null) return;
      // Use exactly the backup schema, including unique code/assignment pairs
      // and consistent score percentages. Do not repair malformed local records
      // silently: the original bytes remain available until an explicit clear.
      entries = api.parseJournal({kind:"pp-custom-assessment-journal",version:1,entries:JSON.parse(raw)});
      persist.checked = true;
    } catch (e) {
      storageLocked = true;
      persist.disabled = true;
      message(status,t("Сохранённый журнал недоступен. Его данные не изменены.", "The saved journal could not be read. Its data were not changed.", "无法读取已保存的成绩册，原数据未更改。"),true);
    }
  }
  function uuid() {
    var bytes = root.crypto.getRandomValues(new Uint8Array(16));
    return "a-" + Array.from(bytes,function (n) { return n.toString(16).padStart(2,"0"); }).join("");
  }
  function download(name, value) {
    var options = {type:"application/json;charset=utf-8"};
    var blob = new Blob([JSON.stringify(value,null,2)], options);
    if (blob.size > fileLimit) blob = new Blob([JSON.stringify(value)], options);
    if (blob.size > fileLimit) throw new Error("file exceeds local limit");
    var url = URL.createObjectURL(blob), link = doc.createElement("a");
    link.href = url; link.download = name;
    link.hidden = true;
    doc.body.appendChild(link);
    link.click();
    link.remove();
    root.setTimeout(function () { URL.revokeObjectURL(url); },1000);
  }
  function activate(next) {
    reportRead++;
    key = next;
    activeCaption.textContent = t("Активная контрольная: ","Active assessment: ","当前测验：") + next.assignment.title;
    reportFile.disabled = false;
  }
  async function getFile(file) {
    if (!file || file.size < 2 || file.size > fileLimit) throw new Error("invalid file size");
    return JSON.parse(await file.text());
  }
  var invalidFile = t("Файл недоступен или имеет неверный формат.", "The file could not be read or has the wrong format.", "无法读取文件或文件格式不正确。");
  form.addEventListener("submit",function (event) {
    event.preventDefault();
    var items = root.PP_QUESTION_BANK && root.PP_QUESTION_BANK.copyCurrentAssessmentQuestions ?
      root.PP_QUESTION_BANK.copyCurrentAssessmentQuestions() : [];
    if (!items.length || items.length > 50 || items.some(function (q) { return !q; })) {
      message(setupStatus,t("В банке выберите от 1 до 50 вопросов с одним правильным вариантом.", "Select 1–50 single-answer questions in the question bank.", "请在题库中选择 1–50 道单选题。"),true);
      return;
    }
    try {
      var result = api.create({id:uuid(),title:el("ca-teacher-title").value,minutes:el("ca-teacher-minutes").valueAsNumber,
        thresholds:{pass:el("ca-teacher-pass").valueAsNumber,good:el("ca-teacher-good").valueAsNumber,
          excellent:el("ca-teacher-excellent").valueAsNumber},questions:items});
      if (new Blob([JSON.stringify(result.key,null,2)]).size > fileLimit) throw new Error("large work");
      assignment = result.assignment;
      keyRead++;
      activate(result.key);
      publicButton.disabled = privateButton.disabled = false;
      message(setupStatus,t("Контрольная готова. Передайте только файл заданий; ключ оставьте у себя.", "Assessment ready. Share only the assignment file and keep the marking key.", "测验已准备好。只发题目文件，答案密钥请自行保管。"),false);
    } catch (e) {
      message(setupStatus,t("Проверьте название, время и три возрастающих порога. Сократите слишком длинное задание.", "Check the title, duration and three increasing thresholds. Shorten an oversized assessment.", "请检查标题、时长和三个递增的分数线；若文件过大请缩短测验。"),true);
    }
  });
  publicButton.addEventListener("click",function () {
    if (assignment) download("assessment-" + assignment.id + ".json",assignment);
  });
  privateButton.addEventListener("click",function () {
    if (key && assignment && key.assignment.id === assignment.id) download("teacher-key-" + key.assignment.id + ".json",key);
  });
  keyFile.addEventListener("change",async function () {
    var file = keyFile.files[0], ticket = ++keyRead;
    keyFile.value = "";
    if (!file) return;
    try {
      var incoming = api.parseKey(await getFile(file));
      if (ticket !== keyRead) return;
      assignment = null;
      publicButton.disabled = privateButton.disabled = true;
      activate(incoming);
      message(status,t("Ключ загружен. Теперь выберите отчёт курсанта.", "Marking key loaded. Now choose a learner report.", "评分密钥已载入，现在可选择学员报告。"),false);
    } catch (e) { if (ticket === keyRead) message(status,invalidFile,true); }
  });
  reportFile.addEventListener("change",async function () {
    var file = reportFile.files[0], ticket = ++reportRead, active = key;
    reportFile.value = "";
    if (!file || !active) return;
    try {
      var report = api.parseReport(await getFile(file));
      if (ticket !== reportRead || key !== active) return;
      var score = api.grade(active,report);
      var row = {assignmentId:report.assignmentId,title:active.assignment.title,code:report.code,status:report.status,
        score:score.score,total:score.total,percent:score.percent,grade:score.grade};
      await serialized(function () {
        if (ticket !== reportRead || key !== active) return;
        // Restore and report imports share this lock. Recheck against the
        // latest in-memory journal here, rather than before the lock wait.
        if (entries.some(function (entry) {
          return entry.assignmentId === report.assignmentId && entry.code.toLowerCase() === report.code.toLowerCase();
        })) {
          message(status,t("Для этого кода и контрольной запись уже есть. Журнал не изменён.", "An entry already exists for this code and assessment. The journal was not changed.", "该编号与测验已有记录，成绩册未更改。"),true);
          return;
        }
        if (entries.length >= recordLimit) {
          message(status,t("Журнал заполнен. Скачайте копию перед очисткой.", "The journal is full. Download a copy before clearing it.", "成绩册已满。清空前请下载备份。"),true);
          return;
        }
        const next = [row].concat(entries);
        if (!saveEntries(next)) return;
        message(status,t("Результат занесён в журнал.", "Result added to the journal.", "成绩已记入成绩册。"),false);
      });
    } catch (e) {
      if (ticket === reportRead) message(status,t("Отчёт не соответствует активному ключу или повреждён. Журнал не изменён.",
        "The report is malformed or does not match the selected key. The journal was not changed.", "报告不符合当前评分密钥或格式有误，成绩册未更改。"),true);
    }
  });
  restore.addEventListener("change",async function () {
    var file = restore.files[0], ticket = ++restoreRead;
    restore.value = "";
    if (!file || storageLocked) return;
    try {
      var backup = await getFile(file);
      await serialized(function () {
        if (ticket !== restoreRead) return;
        var next = api.mergeJournal(entries,backup);
        var count = next.length - entries.length;
        if (!count) {
          message(status,t("Новых записей нет.", "No new entries.", "没有新记录。"),false);
          return;
        }
        if (!saveEntries(next)) return;
        message(status,t("Восстановлено записей: ","Entries restored: ","已恢复记录：") + count,false);
      });
    } catch (e) {
      if (ticket === restoreRead) message(status,t(
        "Проверьте формат копии, дубли и лимит 250 записей. Журнал не изменён.",
        "Check the backup format, conflicting entries and the 250-entry limit. No changes were made.",
        "请检查备份格式、冲突记录和 250 条记录上限。成绩册未更改。"),true);
    }
  });
  persist.addEventListener("change",async function () {
    const enabled = persist.checked;
    persist.disabled = true;
    try {
      await serialized(function () {
        if (!updateStorage(enabled ? entries : null)) {
          persist.checked = !enabled;
          message(status,changedElsewhere(),true);
          return;
        }
        message(status,enabled ? t("Журнал сохраняется в этом браузере.","The journal stays in this browser.","成绩册保存在当前浏览器。") :
          t("Хранение отключено. Записи открытой вкладки пока доступны.","Local storage is off. Entries remain in this open tab.","已关闭本地存储，当前页面仍可查看记录。"),false);
      });
    } catch (e) { persist.checked = !enabled; message(status,storedNotice(),true); }
    finally { persist.disabled = storageLocked; }
  });
  clear.addEventListener("click",async function () {
    if (!root.confirm(t("Удалить все результаты этого журнала с устройства?", "Clear all results for this journal from this device?", "要删除本设备上此成绩册的所有结果吗？"))) return;
    reportRead++;
    restoreRead++;
    try {
      await serialized(function () {
        if (storedSnapshot !== undefined && !updateStorage(null)) {
          message(status,changedElsewhere(),true);
          return;
        }
        if (storedSnapshot === undefined && root.localStorage.getItem(storeKey) !== null) {
          message(status,changedElsewhere(),true);
          return;
        }
        entries = [];
        storageLocked = false;
        persist.checked = persist.disabled = false;
        render();
        message(status,t("Журнал очищен.","The journal was cleared.","成绩册已清空。"),false);
      });
    } catch (e) { message(status,storedNotice(),true); }
  });
  root.addEventListener("storage",function (event) {
    if ((event.key === storeKey || event.key === null) && event.newValue !== storedSnapshot && persist.checked) {
      message(status,changedElsewhere(),true);
    }
  });
  downloadJournal.addEventListener("click",function () {
    try { download("assessment-gradebook.json",{kind:"pp-custom-assessment-journal",version:1,entries:entries}); }
    catch (e) { message(status,t("Не удалось скачать журнал.", "Could not download the gradebook.", "无法下载成绩册。"),true); }
  });
  // A language reload cannot preserve rows kept only in the open tab.
  // Compare actual retained bytes rather than trusting the checkbox (a
  // queued write or another tab may have changed the durable snapshot).
  doc.addEventListener("change", function (event) {
    var picker = event.target;
    if (!entries.length || !picker.matches || !picker.matches("[data-lang-select]")) return;
    var current = doc.documentElement.lang;
    if (!/^(ru|en|zh)$/.test(current) || picker.value === current) return;
    var durable = false;
    try { durable = persist.checked && root.localStorage.getItem(storeKey) === JSON.stringify(entries); }
    catch (error) {}
    if (durable) return;
    var messageText = t(
      "В журнале контрольных есть записи, сохранность которых после перезагрузки не подтверждена. Скачайте журнал JSON перед сменой языка. Продолжить и закрыть текущие записи?",
      "The assessment gradebook has entries that may not survive a reload. Download the gradebook JSON before changing language. Continue and close the current entries?",
      "测验成绩册中有记录可能无法在刷新后保留。请先下载成绩册 JSON。是否继续切换语言并关闭当前记录？");
    if (!root.confirm(messageText)) {
      picker.value = current;
      event.stopImmediatePropagation();
      picker.focus();
      message(status,t("Язык не изменён. Текущие записи доступны; скачайте журнал JSON.", "Language unchanged. Current entries remain available; download the gradebook JSON.", "语言未切换。当前记录仍可用，请下载成绩册 JSON。"),true);
    }
  }, true);
  load();
  render();
})(window);
