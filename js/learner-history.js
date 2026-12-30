/* One schema for viewing, appending and clearing the browser's shared learner history. */
(function () {
  "use strict";
  var key = "pp-learner-history-v1", limit = 30;

  function validTitle(value) {
    return typeof value === "string" && value.trim().length > 0 && value.length <= 120;
  }
  function validRecord(item) {
    if (!item || Object.keys(item).length !== 7 ||
        typeof item.assignmentId !== "string" || !/^[a-z0-9_-]{1,64}$/i.test(item.assignmentId) ||
        typeof item.studentCode !== "string" || !/^[\p{L}\p{N}._-]{1,24}$/u.test(item.studentCode) ||
        !validTitle(item.title) || !Number.isSafeInteger(item.completedAt) || item.completedAt < 1 ||
        !Number.isInteger(item.elapsedSeconds) || item.elapsedSeconds < 0 || item.elapsedSeconds > 86400 ||
        !Array.isArray(item.results) || !item.results.length || item.results.length > 5) return false;
    var total = 0, correct = 0, ids = new Set();
    return item.results.every(function (result) {
      if (!result || Object.keys(result).length !== 5 ||
          typeof result.scenarioId !== "string" || !/^[a-z0-9_-]{1,48}$/i.test(result.scenarioId) ||
          ids.has(result.scenarioId) || !validTitle(result.title) ||
          !Number.isInteger(result.total) || result.total < 1 || result.total > 20 ||
          !Number.isInteger(result.correct) || result.correct < 0 || result.correct > result.total ||
          result.percent !== Math.round(result.correct / result.total * 100)) return false;
      ids.add(result.scenarioId);
      total += result.total;
      correct += result.correct;
      return true;
    }) && item.percent === Math.round(correct / total * 100);
  }
  function read() {
    var raw = localStorage.getItem(key);
    var items = raw === null ? [] : JSON.parse(raw);
    // Never filter away damage, even in a different learner's record.
    if (!Array.isArray(items) || items.length > limit || !items.every(validRecord)) {
      throw new Error("Invalid learner history");
    }
    return { raw: raw, items: items };
  }
  function write(snapshot, items) {
    if (localStorage.getItem(key) !== snapshot.raw) throw new Error("Learner history changed");
    var raw = JSON.stringify(items);
    localStorage.setItem(key, raw);
    // A successful API return is not proof of persistence. Do not mark a
    // history append or deletion successful until the exact bytes match.
    if (localStorage.getItem(key) !== raw) throw new Error("Learner history write not verified");
  }
  function append(record) {
    if (!validRecord(record)) throw new Error("Invalid learner record");
    var snapshot = read();
    var previous = snapshot.items.find(function (item) {
      return item.assignmentId === record.assignmentId && item.studentCode === record.studentCode &&
        item.completedAt === record.completedAt;
    });
    if (previous) {
      if (JSON.stringify(previous) !== JSON.stringify(record)) throw new Error("Conflicting learner record");
      return;
    }
    write(snapshot, snapshot.items.concat(record).slice(-limit));
  }
  function clearCode(code) {
    var snapshot = read();
    var remaining = snapshot.items.filter(function (item) { return item.studentCode.toLocaleLowerCase() !== code; });
    if (remaining.length !== snapshot.items.length) write(snapshot, remaining);
  }
  window.PP_LEARNER_HISTORY = {
    read: function () { return read().items; },
    append: append,
    clearCode: clearCode
  };
})();
