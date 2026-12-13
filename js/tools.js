(function () {
  "use strict";

  function lang() {
    return window.PP && PP.getLang ? PP.getLang() : "ru";
  }

  function L(ru, en, zh) {
    var l = lang();
    return l === "en" ? en : l === "zh" ? zh : ru;
  }

  /* ---------- Метроном СЛР ---------- */

  var BPM = 110;
  var interval = Math.round(60000 / BPM);
  var metRunning = false;
  var metTimer = null;
  var compressions = 0;
  var cycles = 0;
  var audioCtx = null;
  var inBreath = false;
  var breathTimer = null;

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
    if (phaseEl) phaseEl.textContent = inBreath ? L("2 вдоха", "2 breaths", "2 次人工呼吸") : metRunning ? "30:2" : "—";
  }

  function scheduleMetTick(delay) {
    if (!metRunning || inBreath || document.hidden) return;
    if (metTimer) window.clearTimeout(metTimer);
    metTimer = window.setTimeout(function () {
      metTimer = null;
      tick();
      if (metRunning && !inBreath) scheduleMetTick(interval);
    }, delay == null ? interval : delay);
  }

  function finishBreath() {
    if (!metRunning || !inBreath) return;
    if (breathTimer) window.clearTimeout(breathTimer);
    breathTimer = null;
    breathDeadline = null;
    inBreath = false;
    if (stateEl) stateEl.textContent = L("Работа", "Running", "运行中");
    renderMet();
    scheduleMetTick(interval);
  }

  var breathDeadline = null;

  function tick() {
    if (inBreath) return;
    compressions += 1;
    pulse();
    if (compressions % 30 === 0) {
      cycles += 1;
      inBreath = true;
      click(880, 0.22, 0.09);
      if (stateEl) stateEl.textContent = L("2 вдоха", "2 breaths", "2 次人工呼吸");
      if (hintEl) hintEl.textContent = L(
        "Цикл " + cycles + ": 30 надавливаний выполнены, сделайте 2 вдоха и продолжайте.",
        "Cycle " + cycles + ": 30 compressions done, give 2 breaths and continue.",
        "第 " + cycles + " 轮：已完成 30 次按压，进行 2 次人工呼吸后继续。"
      );
      renderMet();
      // Stop the cadence timer during the breathing pause. The old interval
      // kept firing (and being ignored) throughout this phase.
      if (metTimer) {
        window.clearInterval(metTimer);
        metTimer = null;
      }
      if (breathTimer) window.clearTimeout(breathTimer);
      breathDeadline = Date.now() + 2600;
      if (!document.hidden) breathTimer = window.setTimeout(finishBreath, 2600);
      return;
    }
    click(440, 0.13, 0.05);
    if (stateEl) stateEl.textContent = L("Работа", "Running", "运行中");
    renderMet();
  }

  function startMet() {
    if (metRunning) return;
    metRunning = true;
    inBreath = false;
    if (breathTimer) { window.clearTimeout(breathTimer); breathTimer = null; }
    breathDeadline = null;
    if (btn) btn.setAttribute("aria-pressed", "true");
    if (startBtn) startBtn.textContent = L("Пауза", "Pause", "暂停");
    if (stateEl) stateEl.textContent = L("Работа", "Running", "运行中");
    if (hintEl) hintEl.textContent = L(
      "Темп 110 в минуту. Считайте надавливания, после 30 — два вдоха.",
      "Rate 110 per minute. Count compressions; after 30, give two breaths.",
      "频率为每分钟 110 次。计数按压，每 30 次后进行两次人工呼吸。"
    );
    tick();
    if (!inBreath) scheduleMetTick(interval);
  }

  function stopMet() {
    metRunning = false;
    inBreath = false;
    if (breathTimer) { window.clearTimeout(breathTimer); breathTimer = null; }
    breathDeadline = null;
    if (metTimer) window.clearTimeout(metTimer);
    metTimer = null;
    if (btn) btn.setAttribute("aria-pressed", "false");
    if (startBtn) startBtn.textContent = L("Начать", "Start", "开始");
    if (stateEl) stateEl.textContent = L("Пауза", "Paused", "已暂停");
    if (phaseEl) phaseEl.textContent = "—";
  }

  function resetMet() {
    stopMet();
    compressions = 0;
    cycles = 0;
    if (stateEl) stateEl.textContent = L("Старт", "Start", "开始");
    if (phaseEl) phaseEl.textContent = "—";
    if (hintEl) hintEl.textContent = L(
      "Звук включается после нажатия кнопки. Громкость регулируется системная.",
      "Sound starts after pressing the button. Volume is controlled by the system.",
      "按下按钮后开始发声。音量由系统控制。"
    );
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

  // Pause cadence while the page is hidden: throttled browser timers must not
  // create irregular ticks or a burst of missed beats when the page returns.
  document.addEventListener("visibilitychange", function () {
    if (!metRunning) return;
    if (document.hidden) {
      if (metTimer) window.clearTimeout(metTimer);
      metTimer = null;
      if (breathTimer) window.clearTimeout(breathTimer);
      breathTimer = null;
      if (stateEl) stateEl.textContent = L("Пауза: вкладка скрыта", "Paused while hidden", "页面隐藏时已暂停");
      if (hintEl) hintEl.textContent = L(
        "Ритм приостановлен, пока страница скрыта. После возвращения отсчёт продолжится без пропущенных быстрых сигналов.",
        "Cadence pauses while this page is hidden and resumes when you return, without catch-up ticks.",
        "页面隐藏时节拍暂停；返回页面后继续，不会补发积压节拍。"
      );
      return;
    }
    if (inBreath) {
      var remaining = Math.max(0, (breathDeadline || Date.now()) - Date.now());
      if (remaining === 0) finishBreath();
      else breathTimer = window.setTimeout(finishBreath, remaining);
    } else {
      if (stateEl) stateEl.textContent = L("Работа", "Running", "运行中");
      if (hintEl) hintEl.textContent = L(
        "Темп 110 в минуту. Считайте надавливания, после 30 — два вдоха.",
        "Rate 110 per minute. Count compressions; after 30, give two breaths.",
        "频率为每分钟 110 次。计数按压，每 30 次后进行两次人工呼吸。"
      );
      renderMet();
      scheduleMetTick(interval);
    }
  });

  /* ---------- Таймер жгута ---------- */

  // Keep the applied-at timestamp locally so a reload or tab suspension
  // cannot silently reset the elapsed-time display.
  var TQ_STORAGE_KEY = "pp-tourniquet-start-v1";
  var tqStart = null;
  var tqTimer = null;
  var tqClock = document.getElementById("tq-clock");

  function readTqStart() {
    try {
      var raw = window.localStorage.getItem(TQ_STORAGE_KEY);
      if (raw === null) return null;
      var value = Number(raw);
      if (!Number.isFinite(value) || value <= 0 || value > Date.now() + 60000) {
        window.localStorage.removeItem(TQ_STORAGE_KEY);
        return null;
      }
      return value;
    } catch (e) {
      return null;
    }
  }

  function storeTqStart(value) {
    try {
      window.localStorage.setItem(TQ_STORAGE_KEY, String(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function clearStoredTqStart() {
    try {
      window.localStorage.removeItem(TQ_STORAGE_KEY);
    } catch (e) {
      // The visible timer can still be reset if browser storage is unavailable.
    }
  }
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
      if (tqStatus) tqStatus.textContent = L("Таймер не запущен", "Timer is not running", "计时器未启动");
      if (tqNote) tqNote.textContent = L(
        "Нажмите «Жгут наложен», чтобы зафиксировать время.",
        "Press “Tourniquet applied” to record the time.",
        "点击“已绑止血带”以记录时间。"
      );
      return;
    }
    var sec = Math.floor((Date.now() - tqStart) / 1000);
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    tqClock.textContent = two(m) + ":" + two(s);
    if (tqStatus) tqStatus.textContent = L("Идёт отсчёт", "Counting", "正在计时");
    if (tqNote) {
      var hh = Math.floor(m / 60);
      var mm = m % 60;
      var elapsed = hh
        ? L(hh + " ч " + mm + " мин", hh + " h " + mm + " min", hh + " 小时 " + mm + " 分钟")
        : m > 0
        ? L(mm + " мин " + s + " с", mm + " min " + s + " s", mm + " 分 " + s + " 秒")
        : L(s + " с", s + " s", s + " 秒");
      var locale = lang() === "en" ? "en-GB" : lang() === "zh" ? "zh-CN" : "ru-RU";
      tqNote.textContent = L(
        "Наложен в " + new Date(tqStart).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) + " · прошло " + elapsed,
        "Applied at " + new Date(tqStart).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) + " · " + elapsed + " elapsed",
        "于 " + new Date(tqStart).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) + " 绑扎 · 已过 " + elapsed
      );
    }
  }

  function startTq() {
    tqStart = Date.now();
    storeTqStart(tqStart);
    if (tqPanel) tqPanel.classList.add("is-running");
    if (tqTimer) window.clearInterval(tqTimer);
    tqTimer = window.setInterval(renderTq, 1000);
    renderTq();
  }

  function resetTq() {
    tqStart = null;
    clearStoredTqStart();
    if (tqTimer) window.clearInterval(tqTimer);
    tqTimer = null;
    if (tqPanel) tqPanel.classList.remove("is-running");
    renderTq();
  }

  // Restore an active timer after reload. The display is based on the
  // timestamp, not interval tick count, so background throttling is harmless.
  tqStart = readTqStart();
  if (tqStart) {
    if (tqPanel) tqPanel.classList.add("is-running");
    if (tqStartBtn) tqStartBtn.textContent = L("Отметить заново", "Mark again", "重新标记");
    tqTimer = window.setInterval(renderTq, 1000);
  }
  renderTq();
  document.addEventListener("visibilitychange", renderTq);

  if (tqStartBtn)
    tqStartBtn.addEventListener("click", function () {
      startTq();
      tqStartBtn.textContent = L("Отметить заново", "Mark again", "重新标记");
    });
  if (tqResetBtn) tqResetBtn.addEventListener("click", function () {
    resetTq();
    if (tqStartBtn) tqStartBtn.textContent = L("Жгут наложен", "Tourniquet applied", "已绑止血带");
  });

  /* ---------- Чек-лист ---------- */

  var CHECKLIST_STORAGE_KEY = "pp-first-aid-checklist-v1";
  var checks = Array.prototype.slice.call(document.querySelectorAll("#checklist input[type=checkbox]"));
  function readChecklist() {
    try {
      var raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(function (id) { return typeof id === "string" && checks.some(function (c) { return c.getAttribute("data-check") === id; }); });
    } catch (e) { return []; }
  }
  function saveChecklist() {
    try {
      var selected = checks.filter(function (c) { return c.checked; }).map(function (c) { return c.getAttribute("data-check"); }).filter(Boolean);
      window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(selected));
    } catch (e) { /* Keep the checklist usable for this session. */ }
  }
  var bar = document.getElementById("cl-bar");
  var progress = document.getElementById("cl-progress");
  var clReset = document.getElementById("cl-reset");

  function renderChecklist() {
    var done = checks.filter(function (c) {
      return c.checked;
    }).length;
    var pct = checks.length ? Math.round((done / checks.length) * 100) : 0;
    if (bar) bar.style.width = pct + "%";
    if (progress) progress.textContent = L(
      "Выполнено " + done + " из " + checks.length,
      "Completed " + done + " of " + checks.length,
      "已完成 " + done + " / " + checks.length
    );
    checks.forEach(function (c) {
      var li = c.closest("li");
      if (li) li.classList.toggle("done", c.checked);
    });
  }

  var savedChecks = readChecklist();
  checks.forEach(function (c) {
    c.checked = savedChecks.indexOf(c.getAttribute("data-check")) !== -1;
    c.addEventListener("change", function () { saveChecklist(); renderChecklist(); });
  });
  if (clReset)
    clReset.addEventListener("click", function () {
      checks.forEach(function (c) {
        c.checked = false;
      });
      saveChecklist();
      renderChecklist();
    });

  renderChecklist();
  renderMet();
})();
