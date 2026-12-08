(function () {
  "use strict";

  var reduce =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && window.matchMedia("(pointer: fine)").matches;
  if (reduce || !fine) return;

  var scene = document.querySelector(".hero-scene");
  if (!scene) return;

  var stage = scene.querySelector(".scene-stage");
  if (!stage) return;

  var rx = -6;
  var ry = 14;
  var frame = 0;

  function apply() {
    frame = 0;
    stage.style.setProperty("--rx", rx.toFixed(2) + "deg");
    stage.style.setProperty("--ry", ry.toFixed(2) + "deg");
  }

  function schedule() {
    if (frame) return;
    frame = window.requestAnimationFrame(apply);
  }

  scene.addEventListener("pointermove", function (e) {
    var r = scene.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var px = (e.clientX - r.left) / r.width - 0.5;
    var py = (e.clientY - r.top) / r.height - 0.5;
    rx = -6 - py * 10;
    ry = 14 + px * 16;
    schedule();
  });

  scene.addEventListener("pointerleave", function () {
    rx = -6;
    ry = 14;
    schedule();
  });
})();
