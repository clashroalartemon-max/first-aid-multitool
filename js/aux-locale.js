/* Language switch for Plan II and lab pages, which do not load the main settings shell. */
(function () {
  "use strict";
  var KEY = "pp-lang";
  function lang() {
    try {
      var v = localStorage.getItem(KEY);
      return v === "en" || v === "zh" ? v : "ru";
    } catch (e) {
      return "ru";
    }
  }
  function setLang(next) {
    try { localStorage.setItem(KEY, next); } catch (e) {}
    location.reload();
  }
  var dict = window.PP_AUX_LOCALE || { en: {}, zh: {} };
  var current = lang();
  document.documentElement.lang = current;
  function translate(text) {
    if (current === "ru") return text;
    var table = dict[current] || {};
    var key = String(text || "").replace(/\s+/g, " ").trim();
    return table[key] || text;
  }
  function walk(node) {
    if (!node) return;
    if (node.nodeType === 3) {
      var raw = node.nodeValue;
      if (!raw || !/[А-Яа-яЁё]/.test(raw)) return;
      var lead = raw.match(/^\s*/)[0];
      var tail = raw.match(/\s*$/)[0];
      var out = translate(raw);
      if (out !== raw.replace(/^\s+|\s+$/g, "")) node.nodeValue = lead + out + tail;
      return;
    }
    if (node.nodeType !== 1) return;
    if (node.closest && node.closest("[data-aux-locale-skip]")) return;
    var tag = node.tagName;
    if (tag === "SCRIPT" || tag === "STYLE") return;
    ["placeholder", "aria-label", "title", "alt"].forEach(function (name) {
      var value = node.getAttribute && node.getAttribute(name);
      if (value && /[А-Яа-яЁё]/.test(value)) node.setAttribute(name, translate(value));
    });
    for (var child = node.firstChild; child; child = child.nextSibling) walk(child);
  }
  function mountSwitch() {
    if (document.querySelector("[data-aux-lang]")) return;
    var bar = document.createElement("div");
    bar.setAttribute("data-aux-locale-skip", "1");
    bar.className = "aux-locale-bar";
    var label = document.createElement("label");
    label.textContent = current === "zh" ? "语言" : current === "en" ? "Language" : "Язык";
    var select = document.createElement("select");
    select.setAttribute("data-aux-lang", "1");
    select.setAttribute("aria-label", label.textContent);
    [["ru", "РУ"], ["en", "EN"], ["zh", "中文"]].forEach(function (pair) {
      var opt = document.createElement("option");
      opt.value = pair[0];
      opt.textContent = pair[1];
      select.appendChild(opt);
    });
    select.value = current;
    select.addEventListener("change", function () { setLang(select.value); });
    label.appendChild(select);
    bar.appendChild(label);
    document.body.insertBefore(bar, document.body.firstChild);
  }
  function apply() {
    mountSwitch();
    if (current !== "ru") walk(document.body);
    var title = translate(document.title);
    if (title) document.title = title;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply);
  else apply();
  var observer = new MutationObserver(function (records) {
    if (current === "ru") return;
    records.forEach(function (record) {
      record.addedNodes.forEach(function (node) { walk(node); });
    });
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
