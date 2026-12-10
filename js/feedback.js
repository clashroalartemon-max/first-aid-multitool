/* Обратная связь: письмо на почту, без сервера и сбора данных. */
(function () {
  "use strict";

  var EMAIL = "chem.artemon@yandex.ru";
  var VERSION = "4.0";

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

  function mailto(subject, body) {
    return "mailto:" + EMAIL +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(body);
  }

  function openMail(subject, body) {
    window.location.href = mailto(subject, body);
  }

  function environment() {
    return "Версия сайта: " + VERSION +
      "\nСтраница: " + location.href +
      "\nБраузер: " + navigator.userAgent;
  }

  function copyText(text, statusId) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        show(statusId, "Текст скопирован. Вставьте его в письмо на " + EMAIL + ".");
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
    try {
      document.execCommand("copy");
      show(statusId, "Текст скопирован. Вставьте его в письмо на " + EMAIL + ".");
    } catch (e) {
      show(statusId, "Не удалось скопировать автоматически — выделите текст вручную.");
    }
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

  function readyMail(btnId, copyId, subject, body, statusId) {
    var btn = document.getElementById(btnId);
    if (btn) {
      btn.hidden = false;
      btn.onclick = function () { openMail(subject, body); };
    }
    var copy = document.getElementById(copyId);
    if (copy) {
      copy.hidden = false;
      copy.onclick = function () { copyText(body, statusId); };
    }
    show(statusId, "Письмо сформировано. Нажмите «Отправить на почту» — откроется почтовая программа с адресом " +
      EMAIL + ". Если она не настроена, скопируйте текст и отправьте его вручную.");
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
      var body = "Раздел: " + page +
        "\n\nЧто произошло:\n" + what +
        "\n\nОжидаемое поведение:\n" + (expected || "не указано") +
        "\n\nКонтакт для ответа: " + (contact || "не указан") +
        "\n\n" + environment();
      show("fb-error-preview", body);
      readyMail("fb-error-open", "fb-error-copy", "[Первая помощь] Ошибка: " + page, body, "fb-error-status");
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
      var body = "Предложение:\n" + text +
        "\n\nКонтакт: " + (contact || "не указан") +
        "\n\n" + environment();
      show("fb-suggest-preview", body);
      readyMail("fb-suggest-open", "fb-suggest-copy",
        "[Первая помощь] Предложение", body, "fb-suggest-status");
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

      var out = document.getElementById("fb-survey-out");
      if (out) { out.hidden = false; out.value = text; }

      var mail = document.getElementById("fb-survey-mail");
      if (mail) {
        mail.hidden = false;
        mail.onclick = function () { openMail("[Первая помощь] Опрос", text); };
      }
      var copy = document.getElementById("fb-survey-copy");
      if (copy) {
        copy.hidden = false;
        copy.onclick = function () { copyText(text, "fb-survey-status"); };
      }
      var save = document.getElementById("fb-survey-save");
      if (save) save.onclick = function () { download(text); };

      show("fb-survey-status", "Отчёт сформирован. Отправьте его на " + EMAIL +
        " кнопкой «Отправить на почту» или сохраните в файл.");
    });
  }
})();
