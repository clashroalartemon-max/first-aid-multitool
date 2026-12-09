(function () {
  "use strict";

  /* ---------- Метроном СЛР ---------- */

  var BPM = 110;
  var interval = Math.round(60000 / BPM);
  var metRunning = false;
  var metTimer = null;
  var compressions = 0;
  var cycles = 0;
  var audioCtx = null;
  var lastCycleNote = 0;

  var btn = document.getElementById("met-btn");
  var startBtn = document.getElementById("met-start");
  var resetBtn = document.getElementById("met-reset");
  var countEl = document.getElementById("met-count");
  var cyclesEl = document.getElementById("met-cycles");
  var phaseEl = document.getElementById("met-phase");
  var stateEl = document.getElementById("met-state");
  var hintEl = document.getElementById("met-hint");

  function audio() {
    if (!audioCtx) {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function click(freq, gainValue, duration) {
    var ctx = audio();
    if (!ctx) return;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(gainValue, ctx.currentTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.02);
  }

  function pulse() {
    if (!btn) return;
    btn.classList.remove("tick");
    void btn.offsetWidth;
    btn.classList.add("tick");
  }

  function renderMet() {
    if (countEl) countEl.textContent = String(compressions);
    if (cyclesEl) cyclesEl.textContent = String(cycles);
    if (phaseEl) phaseEl.textContent = metRunning ? "30:2" : "—";
  }

  function tick() {
    compressions += 1;
    pulse();
    if (compressions % 30 === 0) {
      cycles += 1;
      click(880, 0.22, 0.09);
      if (stateEl) stateEl.textContent = "2 вдоха";
      if (hintEl) hintEl.textContent = "Цикл " + cycles + ": 30 надавливаний выполнены, сделайте 2 вдоха и продолжайте.";
      renderMet();
      window.setTimeout(function () {
        if (metRunning && stateEl) stateEl.textContent = "Работа";
      }, 2600);
      return;
    }
    click(440, 0.13, 0.05);
    if (stateEl) stateEl.textContent = "Работа";
    renderMet();
  }

  function startMet() {
    if (metRunning) return;
    metRunning = true;
    if (btn) btn.setAttribute("aria-pressed", "true");
    if (startBtn) startBtn.textContent = "Пауза";
    if (stateEl) stateEl.textContent = "Работа";
    if (hintEl) hintEl.textContent = "Темп 110 в минуту. Считайте надавливания, после 30 — два вдоха.";
    tick();
    metTimer = window.setInterval(tick, interval);
  }

  function stopMet() {
    metRunning = false;
    if (metTimer) window.clearInterval(metTimer);
    metTimer = null;
    if (btn) btn.setAttribute("aria-pressed", "false");
    if (startBtn) startBtn.textContent = "Начать";
    if (stateEl) stateEl.textContent = "Пауза";
    if (phaseEl) phaseEl.textContent = "—";
  }

  function resetMet() {
    stopMet();
    compressions = 0;
    cycles = 0;
    if (stateEl) stateEl.textContent = "Старт";
    if (phaseEl) phaseEl.textContent = "—";
    if (hintEl) hintEl.textContent = "Звук включается после нажатия кнопки. Громкость регулируется системная.";
    renderMet();
  }

  if (startBtn)
    startBtn.addEventListener("click", function () {
      if (metRunning) stopMet();
      else startMet();
    });
  if (btn)
    btn.addEventListener("click", function () {
      if (metRunning) stopMet();
      else startMet();
    });
  if (resetBtn) resetBtn.addEventListener("click", resetMet);

  document.addEventListener("keydown", function (e) {
    if (e.key === " " && document.activeElement && document.activeElement.closest(".metronome")) {
      e.preventDefault();
      if (metRunning) stopMet();
      else startMet();
    }
  });

  /* ---------- Таймер жгута ---------- */

  var tqStart = null;
  var tqTimer = null;
  var tqClock = document.getElementById("tq-clock");
  var tqNote = document.getElementById("tq-note");
  var tqPanel = document.getElementById("tq-panel");
  var tqStatus = document.getElementById("tq-status-text");
  var tqStartBtn = document.getElementById("tq-start");
  var tqResetBtn = document.getElementById("tq-reset");

  function two(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function renderTq() {
    if (!tqClock) return;
    if (!tqStart) {
      tqClock.textContent = "00:00";
      if (tqStatus) tqStatus.textContent = "Таймер не запущен";
      if (tqNote) tqNote.textContent = "Нажмите «Жгут наложен», чтобы зафиксировать время.";
      return;
    }
    var sec = Math.floor((Date.now() - tqStart) / 1000);
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    tqClock.textContent = two(m) + ":" + two(s);
    if (tqStatus) tqStatus.textContent = "Идёт отсчёт";
    if (tqNote) {
      var hh = Math.floor(m / 60);
      var mm = m % 60;
      var elapsed = hh
        ? hh + " ч " + mm + " мин"
        : m > 0
        ? mm + " мин " + s + " с"
        : s + " с";
      tqNote.textContent =
        "Наложен в " +
        new Date(tqStart).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) +
        " · прошло " +
        elapsed;
    }
  }

  function startTq() {
    tqStart = Date.now();
    if (tqPanel) tqPanel.classList.add("is-running");
    if (tqTimer) window.clearInterval(tqTimer);
    tqTimer = window.setInterval(renderTq, 1000);
    renderTq();
  }

  function resetTq() {
    tqStart = null;
    if (tqTimer) window.clearInterval(tqTimer);
    tqTimer = null;
    if (tqPanel) tqPanel.classList.remove("is-running");
    renderTq();
  }

  if (tqStartBtn)
    tqStartBtn.addEventListener("click", function () {
      startTq();
      tqStartBtn.textContent = "Отметить заново";
    });
  if (tqResetBtn) tqResetBtn.addEventListener("click", function () {
    resetTq();
    if (tqStartBtn) tqStartBtn.textContent = "Жгут наложен";
  });

  /* ---------- Чек-лист ---------- */

  var checks = Array.prototype.slice.call(document.querySelectorAll("#checklist input[type=checkbox]"));
  var bar = document.getElementById("cl-bar");
  var progress = document.getElementById("cl-progress");
  var clReset = document.getElementById("cl-reset");

  function renderChecklist() {
    var done = checks.filter(function (c) {
      return c.checked;
    }).length;
    var pct = checks.length ? Math.round((done / checks.length) * 100) : 0;
    if (bar) bar.style.width = pct + "%";
    if (progress) progress.textContent = "Выполнено " + done + " из " + checks.length;
    checks.forEach(function (c) {
      var li = c.closest("li");
      if (li) li.classList.toggle("done", c.checked);
    });
  }

  checks.forEach(function (c) {
    c.addEventListener("change", renderChecklist);
  });
  if (clReset)
    clReset.addEventListener("click", function () {
      checks.forEach(function (c) {
        c.checked = false;
      });
      renderChecklist();
    });

  renderChecklist();
  renderMet();
})();
