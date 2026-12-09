/* Обратная связь: отчёт об ошибке, предложение, опрос. Без сервера и сбора данных. */
(function () {
  "use strict";

  var REPO = "https://github.com/clashroalartemon-max/first-aid-multitool";
  var VERSION = "4.0";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function val(id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : "";
  }

  function show(id, text) {
    var el = document.getElementById(id);
    if (!el) return;
    el.hidden = false;
    el.textContent = text;
  }

  function issueUrl(title, body) {
    return REPO + "/issues/new?title=" + encodeURIComponent(title) + "&body=" + encodeURIComponent(body);
  }

  function environment() {
    return "Версия сайта: " + VERSION + "\nСтраница: " + location.href + "\nБраузер: " + navigator.userAgent;
  }

  /* ---------- Ошибка ---------- */

  var errForm = document.getElementById("fb-error-form");
  if (errForm) {
    errForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var page = val("fb-page") || (document.title + " (" + location.pathname.split("/").pop() + ")");
      var what = val("fb-what");
      var expected = val("fb-expected");
      var contact = val("fb-contact");
      if (what.length < 10) {
        show("fb-error-status", "Опишите ошибку подробнее — хотя бы одно предложение.");
        return;
      }
      var body = "Раздел: " + page + "\n\nЧто произошло:\n" + what +
        "\n\nОжидаемое поведение:\n" + (expected || "не указано") +
        "\n\nКонтакт для ответа: " + (contact || "не указан") +
        "\n\n" + environment();
      show("fb-error-status", "Черновик сообщения сформирован ниже. Откроется публичный канал обсуждения — проверьте текст перед отправкой.");
      show("fb-error-preview", body);
      var btn = document.getElementById("fb-error-open");
      if (btn) {
        btn.hidden = false;
        btn.onclick = function () {
          window.open(issueUrl("[Ошибка] " + page, body), "_blank", "noopener");
        };
      }
    });
  }

  /* ---------- Предложение ---------- */

  var sugForm = document.getElementById("fb-suggest-form");
  if (sugForm) {
    sugForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var text = val("fb-suggest-text");
      var contact = val("fb-suggest-contact");
      if (text.length < 10) {
        show("fb-suggest-status", "Опишите предложение подробнее.");
        return;
      }
      var body = "Предложение:\n" + text + "\n\nКонтакт: " + (contact || "не указан") + "\n\n" + environment();
      show("fb-suggest-status", "Черновик сформирован. Откроется публичный канал обсуждения.");
      show("fb-suggest-preview", body);
      var btn = document.getElementById("fb-suggest-open");
      if (btn) {
        btn.hidden = false;
        btn.onclick = function () {
          window.open(issueUrl("[Предложение] " + text.slice(0, 60), body), "_blank", "noopener");
        };
      }
    });
  }

  /* ---------- Опрос ---------- */

  var survey = document.getElementById("fb-survey-form");
  if (survey) {
    survey.addEventListener("submit", function (e) {
      e.preventDefault();
      var use = survey.querySelector('input[name="sv-use"]:checked');
      var clear = survey.querySelector('input[name="sv-clear"]:checked');
      var help = survey.querySelector('input[name="sv-help"]:checked');
      if (!use || !clear || !help) {
        show("fb-survey-status", "Отметьте по одному варианту в каждом вопросе.");
        return;
      }
      var text =
        "Опрос по ресурсу «Первая помощь»\n" +
        "Дата: " + new Date().toLocaleString("ru-RU") + "\n\n" +
        "1. Насколько ресурс полезен: " + use.value + " из 5\n" +
        "2. Насколько понятны материалы: " + clear.value + " из 5\n" +
        "3. Помог ли ресурс разобраться в порядке действий: " + help.value + " из 5\n" +
        "Комментарий: " + (val("fb-survey-comment") || "нет") + "\n\n" + environment();
      show("fb-survey-status", "Отчёт сформирован. Скопируйте его или сохраните в файл и передайте преподавателю — данные никуда не отправляются автоматически.");
      var out = document.getElementById("fb-survey-out");
      if (out) { out.hidden = false; out.value = text; }
      var copy = document.getElementById("fb-survey-copy");
      if (copy) copy.onclick = function () {
        copyText(text, "fb-survey-status");
      };
      var save = document.getElementById("fb-survey-save");
      if (save) save.onclick = function () { download(text); };
    });
  }

  function copyText(text, statusId) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        show(statusId, "Скопировано в буфер обмена.");
      }).catch(function () { fallbackCopy(text, statusId); });
    } else {
      fallbackCopy(text, statusId);
    }
  }

  function fallbackCopy(text, statusId) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); show(statusId, "Скопировано в буфер обмена."); }
    catch (e) { show(statusId, "Не удалось скопировать автоматически — выделите текст вручную."); }
    ta.remove();
  }

  function download(text) {
    var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "otzyv-pervaya-pomoshch.txt";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
})();
