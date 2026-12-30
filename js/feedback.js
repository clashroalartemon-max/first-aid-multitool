/* Обратная связь: письмо на почту, без сервера и сбора данных. */
(function () {
  "use strict";

  var EMAIL = "chem.artemon@yandex.ru";

  function isEn() {
    return document.documentElement.getAttribute("lang") === "en";
  }
  function t(ru, en, zh) {
    if (zh && document.documentElement.lang === "zh") return zh;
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

  // Invalidate pending asynchronous clipboard completion whenever the draft
  // changes. A clipboard operation already requested by the user cannot be
  // cancelled here, but it must not relabel or copy an obsolete draft again.
  var draftEpoch = Object.create(null);
  function nextDraft(statusId) {
    draftEpoch[statusId] = (draftEpoch[statusId] || 0) + 1;
    return draftEpoch[statusId];
  }
  function isCurrentDraft(statusId, epoch) {
    return draftEpoch[statusId] === epoch;
  }

  function copied(statusId) {
    show(statusId, t("Текст скопирован. Вставьте его в письмо на ", "Text copied. Paste it into an email to ") + EMAIL + ".");
  }

  function copyText(text, statusId, epoch) {
    if (!isCurrentDraft(statusId, epoch)) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        if (isCurrentDraft(statusId, epoch)) copied(statusId);
      }).catch(function () {
        if (isCurrentDraft(statusId, epoch)) fallbackCopy(text, statusId);
      });
    } else {
      fallbackCopy(text, statusId);
    }
  }

  function fallbackCopy(text, statusId) {
    // Capture focus at the fallback invocation, not the earlier async request:
    // the reader may already have moved to another control while it was pending.
    var prior = document.activeElement, selection = null;
    try {
      if (prior && typeof prior.selectionStart === "number" && typeof prior.selectionEnd === "number")
        selection = [prior.selectionStart, prior.selectionEnd, prior.selectionDirection];
    } catch (_) {}
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      if (!document.execCommand("copy")) throw new Error("Copy not available");
      copied(statusId);
    } catch (e) {
      show(statusId, t("Не удалось скопировать автоматически — выделите текст вручную.",
        "Could not copy automatically — select the text manually."));
    }
    var atFallback = document.activeElement === ta || document.activeElement === document.body;
    ta.remove();
    // A native copy event may have moved focus itself. Restore only when the
    // temporary control actually owned it and the original control still exists.
    if (atFallback && document.activeElement === document.body && prior && prior !== document.body &&
        prior.isConnected && !prior.disabled && prior.getClientRects().length && typeof prior.focus === "function") {
      try {
        prior.focus({preventScroll:true});
        if (selection && document.activeElement === prior && typeof prior.setSelectionRange === "function")
          prior.setSelectionRange(selection[0], selection[1], selection[2] || "none");
      } catch (_) {}
    }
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
    var epoch = nextDraft(statusId);
    var btn = document.getElementById(btnId);
    if (btn) {
      btn.hidden = false;
      btn.onclick = function () { if (isCurrentDraft(statusId, epoch)) openMail(subject, body); };
    }
    var copy = document.getElementById(copyId);
    if (copy) {
      copy.hidden = false;
      copy.onclick = function () { copyText(body, statusId, epoch); };
    }
    show(statusId,
      t("Черновик готов. Откройте его в почтовом приложении и отправьте вручную или скопируйте текст.",
        "The draft is ready. Open it in your email app and send it yourself, or copy the text.",
        "草稿已生成。请在邮件应用中打开草稿并自行发送，或复制文本。")
    );
  }

  function invalidateMailOnEdit(form, buttonIds, previewId, statusId, outputId) {
    function discard() {
      var draft = document.getElementById(previewId);
      if (!draft || draft.hidden) return;
      nextDraft(statusId);
      var output = outputId ? document.getElementById(outputId) : null;
      if (output) output.value = "";
      else draft.textContent = "";
      draft.hidden = true;
      buttonIds.forEach(function (id) {
        var button = document.getElementById(id);
        if (!button) return;
        button.onclick = null;
        button.hidden = true;
      });
      show(statusId, t("Данные изменились. Подготовьте новый черновик.",
        "The form changed. Prepare a new draft.", "表单已更改。请重新生成草稿。"));
    }
    form.addEventListener("input", discard);
    form.addEventListener("change", discard);
    form.addEventListener("reset", discard);
  }

  /* ---------- Ошибка ---------- */

  var errForm = document.getElementById("fb-error-form");
  if (errForm) {
    invalidateMailOnEdit(errForm, ["fb-error-open", "fb-error-copy"], "fb-error-preview", "fb-error-status");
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
        "\n\n" + t("Контакт для ответа: ", "Contact for reply: ") + (contact || t("не указан", "not specified"));
      show("fb-error-preview", body);
      readyMail("fb-error-open", "fb-error-copy",
        t("[Первая помощь] Ошибка: ", "[First aid] Error: ") + page, body, "fb-error-status");
    });
  }

  /* ---------- Предложение ---------- */

  var sugForm = document.getElementById("fb-suggest-form");
  if (sugForm) {
    invalidateMailOnEdit(sugForm, ["fb-suggest-open", "fb-suggest-copy"], "fb-suggest-preview", "fb-suggest-status");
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
        "\n\n" + t("Контакт: ", "Contact: ") + (contact || t("не указан", "not specified"));
      show("fb-suggest-preview", body);
      readyMail("fb-suggest-open", "fb-suggest-copy",
        t("[Первая помощь] Предложение", "[First aid] Suggestion"), body, "fb-suggest-status");
    });
  }

  /* ---------- Опрос ---------- */

  var survey = document.getElementById("fb-survey-form");
  if (survey) {
    invalidateMailOnEdit(survey, ["fb-survey-mail", "fb-survey-copy", "fb-survey-save"],
      "fb-survey-preview", "fb-survey-status", "fb-survey-out");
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
        t("Комментарий: ", "Comment: ") + (val("fb-survey-comment") || t("нет", "none"));

      var statusId = "fb-survey-status";
      var epoch = nextDraft(statusId);
      var preview = document.getElementById("fb-survey-preview");
      var out = document.getElementById("fb-survey-out");
      if (preview && out) { out.value = text; preview.hidden = false; }

      var mail = document.getElementById("fb-survey-mail");
      if (mail) {
        mail.hidden = false;
        mail.onclick = function () { if (isCurrentDraft(statusId, epoch)) openMail(t("[Первая помощь] Опрос", "[First aid] Survey"), text); };
      }
      var copy = document.getElementById("fb-survey-copy");
      if (copy) {
        copy.hidden = false;
        copy.onclick = function () { copyText(text, statusId, epoch); };
      }
      var save = document.getElementById("fb-survey-save");
      if (save) {
        save.hidden = false;
        save.onclick = function () { if (isCurrentDraft(statusId, epoch)) download(text); };
      }

      show("fb-survey-status",
        t("Черновик опроса готов. Откройте его в почтовом приложении и отправьте вручную или сохраните как TXT.",
          "Your survey draft is ready. Open it in your email app and send it yourself, or save it as a TXT file.",
          "问卷草稿已生成。可在邮件应用中打开并自行发送，也可保存为 TXT 文件。")
      );
    });
  }
})();
