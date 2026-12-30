/* Страница «Мой прогресс» */
(function () {
  "use strict";
  var root = document.getElementById("pp-progress-root");
  if (!root || !window.PP_PROGRESS) return;

  function render() {
    window.PP_PROGRESS.renderInto(root);
  }

  document.addEventListener("pp:progress-update", render);
  document.addEventListener("pp:progress-recheck", render);
  document.addEventListener("pp:progress-core-recheck", render);
  render();
})();
