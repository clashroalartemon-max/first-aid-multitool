/* Обратная связь: письмо на почту, без сервера и сбора данных. */
(function () {
  "use strict";

  var EMAIL = "chem.artemon@yandex.ru";
  var VERSION = "4.7";

  function isEn() {
    return document.documentElement.getAttribute("lang") === "en";
  }
  function t(ru, en) {
    return window.PP && PP.t ? PP.t(ru, en) : ru;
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

  function mailto(subject, body) {
    return "mailto:" + EMAIL +
      "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(body);
  }

  function openMail(subject, body) {
    window.location.href = mailto(subject, body);
  }

  function environment() {
    return t("Версия сайта: ", "Site version: ") + VERSION +
      "\n" + t("Страница: ", "Page: ") + location.href +
      "\n" + t("Браузер: ", "Browser: ") + navigator.userAgent;
  }

  function copied(statusId) {
    show(statusId, t("Текст скопирован. Вставьте его в письмо на ", "Text copied. Paste it into an email to ") + EMAIL + ".");
  }

  function copyText(text, statusId) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        copied(statusId);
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
      copied(statusId);
    } catch (e) {
      show(statusId, t("Не удалось скопировать автоматически — выделите текст вручную.",
        "Could not copy automatically — select the text manually."));
    }
    ta.remove();
  }

  function download(text) {
    var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    var a = document.createElement("a");
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    a.href = URL.createObjectURL(blob);
    a.download = lang === "zh" ? "first-aid-survey-zh.txt" : isEn() ? "feedback-first-aid.txt" : "otzyv-pervaya-pomoshch.txt";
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
    show(statusId,
      t("Письмо сформировано. Нажмите «Отправить на почту» — откроется почтовая программа с адресом",
        "Email prepared. Press Send by email — your mail program opens with the address") +
      " " + EMAIL +
      t(". Если она не настроена, скопируйте текст и отправьте его вручную.",
        ". If it is not configured, copy the text and send it manually.")
    );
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
        show("fb-error-status", t("Опишите ошибку подробнее — хотя бы одно предложение.",
          "Describe the error in more detail — at least one sentence."));
        return;
      }
      var body = t("Раздел: ", "Section: ") + page +
        "\n\n" + t("Что произошло:", "What happened:") + "\n" + what +
        "\n\n" + t("Ожидаемое поведение:", "Expected behaviour:") + "\n" + (expected || t("не указано", "not specified")) +
        "\n\n" + t("Контакт для ответа: ", "Contact for reply: ") + (contact || t("не указан", "not specified")) +
        "\n\n" + environment();
      show("fb-error-preview", body);
      readyMail("fb-error-open", "fb-error-copy",
        t("[Первая помощь] Ошибка: ", "[First aid] Error: ") + page, body, "fb-error-status");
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
        show("fb-suggest-status", t("Опишите предложение подробнее.",
          "Describe your suggestion in more detail."));
        return;
      }
      var body = t("Предложение:", "Suggestion:") + "\n" + text +
        "\n\n" + t("Контакт: ", "Contact: ") + (contact || t("не указан", "not specified")) +
        "\n\n" + environment();
      show("fb-suggest-preview", body);
      readyMail("fb-suggest-open", "fb-suggest-copy",
        t("[Первая помощь] Предложение", "[First aid] Suggestion"), body, "fb-suggest-status");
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
        show("fb-survey-status", t("Отметьте по одному варианту в каждом вопросе.",
          "Choose one option in each question."));
        return;
      }
      var text =
        t("Опрос по ресурсу «Первая помощь»", "Survey on the First Aid resource") + "\n" +
        t("Дата: ", "Date: ") + new Date().toLocaleString(
          window.PP && PP.getLang && PP.getLang() === "zh" ? "zh-CN" : isEn() ? "en-GB" : "ru-RU"
        ) + "\n\n" +
        t("1. Насколько ресурс полезен: ", "1. How useful is the resource: ") + use.value + t(" из 5", " of 5") + "\n" +
        t("2. Насколько понятны материалы: ", "2. How clear are the materials: ") + clear.value + t(" из 5", " of 5") + "\n" +
        t("3. Помог ли ресурс разобраться в порядке действий: ", "3. Did the resource help you understand the sequence of actions: ") + help.value + t(" из 5", " of 5") + "\n" +
        t("Комментарий: ", "Comment: ") + (val("fb-survey-comment") || t("нет", "none")) + "\n\n" + environment();

      var out = document.getElementById("fb-survey-out");
      if (out) { out.hidden = false; out.value = text; }

      var mail = document.getElementById("fb-survey-mail");
      if (mail) {
        mail.hidden = false;
        mail.onclick = function () { openMail(t("[Первая помощь] Опрос", "[First aid] Survey"), text); };
      }
      var copy = document.getElementById("fb-survey-copy");
      if (copy) {
        copy.hidden = false;
        copy.onclick = function () { copyText(text, "fb-survey-status"); };
      }
      var save = document.getElementById("fb-survey-save");
      if (save) {
        save.hidden = false;
        save.onclick = function () { download(text); };
      }

      show("fb-survey-status",
        t("Отчёт сформирован. Отправьте его на", "Report prepared. Send it to") +
        " " + EMAIL +
        t(" кнопкой «Отправить на почту» или сохраните в файл.",
          " with Send by email or save it to a file.")
      );
    });
  }
})();
