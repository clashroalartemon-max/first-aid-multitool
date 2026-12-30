/* Atomic, opt-in locale switching for the two knowledge catalogues. */
(function () {
  "use strict";

  function createSwitch(options) {
    var generation = 0;
    var active = options.initial;
    var switching = false;
    function request(next) {
      if (["ru", "en", "zh"].indexOf(next) === -1) return Promise.resolve(false);
      var id = ++generation;
      switching = next !== active;
      options.pending(next, active);
      if (!switching) return Promise.resolve(true);
      return Promise.resolve().then(function () {
        return options.prepare(next);
      }).then(function (snapshot) {
        if (id !== generation) return false;
        switching = false;
        // A failed storage write leaves the old locale and DOM intact.
        try { options.persist(next); }
        catch (error) {
          options.failed(active);
          return false;
        }
        active = next;
        options.commit(next, snapshot);
        return true;
      }, function () {
        if (id === generation) {
          switching = false;
          options.failed(active);
        }
        return false;
      });
    }

    request.retryActive = function (render) {
      // Retrying the current catalogue must neither cancel nor race a locale change.
      if (switching) return Promise.resolve();
      var id = generation;
      var lang = active;
      return Promise.resolve().then(function () {
        return options.prepare(lang);
      }).then(function (snapshot) {
        if (id === generation) render(snapshot);
      }, function () {
        // Keep the existing inline error and allow another explicit attempt.
      });
    };
    return request;
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = createSwitch;
    return;
  }
  if (!document.body.matches('[data-page="international"],[data-page="special-conditions"]')) return;

  function localize(lang, scope) {
    scope = scope || document;
    var groups = ["text", "aria-label", "title", "placeholder"];
    groups.forEach(function (name) {
      var stem = "data-kl-" + (name === "text" ? "" : name + "-");
      scope.querySelectorAll("[" + stem + "ru]").forEach(function (el) {
        var value = el.getAttribute(stem + lang);
        if (value === null) return;
        if (name === "text") {
          if (el.textContent !== value) el.textContent = value;
        } else {
          el.setAttribute(name, value);
        }
      });
    });
    scope.querySelectorAll("[data-atlas-en][data-atlas-zh]").forEach(function (el) {
      if (!el.hasAttribute("data-atlas-ru")) el.setAttribute("data-atlas-ru", el.textContent);
      var value = el.getAttribute("data-atlas-" + lang);
      if (el.textContent !== value) el.textContent = value;
    });
  }

  function replaceCards(root, html, initial) {
    var focus = document.activeElement;
    var oldCard = focus && focus.closest(".knowledge-card");
    var id = oldCard && root.contains(oldCard) ? oldCard.id : "";
    var link = id && focus.matches("a") ? focus.getAttribute("href") : null;
    root.innerHTML = html;
    // Do not steal focus on a language change, but preserve focus when a
    // previously focused card or its link is replaced.
    var target = document.getElementById(id ||
      (initial && focus === document.body ? location.hash.slice(1) : ""));
    if (!target || !root.contains(target)) return;
    if (link) {
      var replacement = Array.from(target.querySelectorAll("a[href]")).find(function (a) {
        return a.getAttribute("href") === link;
      });
      if (replacement) {
        replacement.focus({preventScroll:true});
        return;
      }
    }
    target.tabIndex = -1;
    target.focus({preventScroll:true});
    if (initial) target.scrollIntoView({block:"start",behavior:"instant"});
  }

  function mount(config) {
    var initial = PP.getLang();
    var changed = false;
    var status = document.createElement("p");
    status.id = "knowledge-language-status";
    status.className = "sr-only";
    status.setAttribute("role", "status");
    config.output.before(status);

    var stableBlocks = Array.from(document.querySelectorAll("main .pp-page-head, main .knowledge-warning"));
    var width = document.documentElement.clientWidth;
    window.addEventListener("resize", function () {
      var nextWidth = document.documentElement.clientWidth;
      if (width === nextWidth) return;
      width = nextWidth;
      stableBlocks.forEach(function (el) { el.style.removeProperty("min-height"); });
    });

    function reserveMobileShell(next) {
      if (width > 550) return;
      // Measure the exact destination wording in inert, invisible copies.
      // Reserve these blocks at the user's action rather than shifting earlier
      // content later when a slow catalogue response finally completes.
      var probes = stableBlocks.map(function (el) {
        var box = el.getBoundingClientRect();
        var copy = el.cloneNode(true);
        copy.inert = true;
        copy.setAttribute("aria-hidden", "true");
        copy.lang = next;
        Object.assign(copy.style, {
          position:"absolute", visibility:"hidden", pointerEvents:"none",
          inset:"0 auto auto 0", width:box.width + "px", minHeight:"0",
          boxSizing:"border-box"
        });
        localize(next, copy);
        el.parentNode.appendChild(copy);
        return {el:el, copy:copy, height:box.height};
      });
      var heights = probes.map(function (p) {
        return Math.ceil(Math.max(p.height, p.copy.getBoundingClientRect().height));
      });
      probes.forEach(function (p, index) {
        p.copy.remove();
        p.el.style.minHeight = heights[index] + "px";
      });
    }

    function pending(next, current) {
      if (next !== current) reserveMobileShell(next);
      status.className = "sr-only";
      status.textContent = next === current ? "" : {
        ru: "Загрузка перевода…", en: "Loading translation…", zh: "正在加载译文…"
      }[current];
    }

    var request = createSwitch({
      initial: initial,
      prepare: config.prepare,
      pending: pending,
      persist: function (lang) {
        localStorage.setItem("pp-lang", lang);
        if (localStorage.getItem("pp-lang") !== lang) throw new Error("Language preference not confirmed");
      },
      failed: function (lang) {
        window.PP_SETTINGS.applyLang();
        status.className = "knowledge-language-error";
        status.textContent = {
          ru: "Не удалось загрузить перевод. Язык страницы не изменился.",
          en: "The translation could not be loaded. The page language has not changed.",
          zh: "无法加载译文，页面语言未更改。"
        }[lang];
      },
      commit: function (lang, snapshot) {
        changed = true;
        status.className = "sr-only";
        status.textContent = "";
        document.title = config.titles[lang];
        window.PP_SETTINGS.applyLang(lang);
        config.render(snapshot, false);
        document.dispatchEvent(new CustomEvent("pp:knowledge-locale", {detail: {lang: lang}}));
      }
    });
    document.documentElement.lang = initial;
    document.title = config.titles[initial];
    localize(initial);
    config.prepare(initial).then(function (snapshot) {
      if (!changed) config.render(snapshot, true);
    }).catch(function (error) {
      if (changed) return;
      if (config.categories) config.categories.replaceChildren();
      PP.renderError(config.output, error);
      var messages = {
        ru: ["Повторить загрузку", "Загружаю каталог…", "Проверьте подключение и повторите загрузку."],
        en: ["Retry loading", "Loading the catalogue…", "Check your connection and try loading again."],
        zh: ["重试加载", "正在加载目录…", "请检查网络连接，然后重试加载。"]
      }[initial];
      var notice = config.output.querySelector(".notice.danger");
      var hint = document.createElement("p");
      hint.textContent = messages[2];
      var retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = messages[0];
      notice.append(hint, retry);
      retry.addEventListener("click", function () {
        if (retry.getAttribute("aria-disabled") === "true") return;
        retry.setAttribute("aria-disabled", "true");
        hint.textContent = messages[1];
        request.retryActive(function (snapshot) {
          var restoreFocus = document.activeElement === retry;
          config.render(snapshot, false);
          if (restoreFocus) {
            var target = config.output.querySelector(".knowledge-card h2") || config.output;
            target.tabIndex = -1;
            target.focus();
          }
        }).finally(function () {
          if (!retry.isConnected) return;
          hint.textContent = messages[2];
          retry.removeAttribute("aria-disabled");
        });
      });
    });

    window.PP_KNOWLEDGE_LOCALE.request = request;
  }

  // A missing feature script keeps the existing reload path in settings.
  window.PP_KNOWLEDGE_LOCALE = {localize: localize, mount: mount, replaceCards: replaceCards, request: null};
})();
