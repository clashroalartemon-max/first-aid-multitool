/* Apply only existing static Algorithm page heading labels before body-end settings. */
(function () {
  "use strict";
  if (window.PP_SETTINGS) return;
  var lang;
  try { lang = localStorage.getItem("pp-lang"); }
  catch (error) { return; }
  if (lang !== "en" && lang !== "zh") return;
  if (typeof MutationObserver !== "function") return;

  function translationAllowed(element) {
    for (var current = element; current; current = current.parentElement) {
      var value = current.getAttribute("translate");
      if (value === null) continue;
      value = value.toLowerCase();
      if (value === "no") return false;
      if (value === "yes" || value === "") return true;
    }
    return true;
  }

  var observer = new MutationObserver(applyCompleteHeading);
  function applyCompleteHeading() {
    // If normal settings already started, they own locale state. The optional
    // async acceleration never applies a stale preference after that point.
    if (window.PP_SETTINGS) { observer.disconnect(); return; }
    try {
      if (localStorage.getItem("pp-lang") !== lang) { observer.disconnect(); return; }
    } catch (error) { observer.disconnect(); return; }
    var heading = document.querySelector('body[data-page="alg"] main .page-head');
    // The next block appears only after the heading's original markup is
    // fully parsed. Never replace partially parsed text or other controls.
    if (!heading || !document.querySelector('body[data-page="alg"] main .alg-top')) return;
    observer.disconnect();
    heading.querySelectorAll("[data-atlas-en][data-atlas-zh]").forEach(function (element) {
      if (element.childElementCount || !translationAllowed(element)) return;
      var value = element.getAttribute("data-atlas-" + lang);
      if (value === null) return;
      if (!element.hasAttribute("data-atlas-ru")) element.setAttribute("data-atlas-ru", element.textContent);
      if (element.textContent !== value) element.textContent = value;
      element.lang = lang;
    });
  }
  if (document.readyState === "loading") {
    observer.observe(document.documentElement, {childList: true, subtree: true});
    document.addEventListener("DOMContentLoaded", function () { observer.disconnect(); }, {once:true});
  }
  applyCompleteHeading();
})();
