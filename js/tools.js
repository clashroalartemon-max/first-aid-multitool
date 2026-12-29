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

  function setMetState(value) {
    if (stateEl && stateEl.textContent !== value) stateEl.textContent = value;
  }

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
    var phase = inBreath ? L("2 вдоха", "2 breaths", "2 次人工呼吸") : metRunning ? "30:2" : "—";
    if (phaseEl && phaseEl.textContent !== phase) phaseEl.textContent = phase;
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
    setMetState(L("Работа", "Running", "运行中"));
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
      setMetState(L("2 вдоха", "2 breaths", "2 次人工呼吸"));
      if (hintEl) hintEl.textContent = L(
        "Цикл " + cycles + ": 30 надавливаний выполнены, сделайте 2 вдоха и продолжайте.",
        "Cycle " + cycles + ": 30 compressions done, give 2 breaths and continue.",
        "第 " + cycles + " 轮：已完成 30 次按压，进行 2 次人工呼吸后继续。"
      );
      renderMet();
      // Stop the cadence timer during the breathing pause. The old interval
      // kept firing (and being ignored) throughout this phase.
      if (metTimer) {
        window.clearTimeout(metTimer);
        metTimer = null;
      }
      if (breathTimer) window.clearTimeout(breathTimer);
      breathDeadline = Date.now() + 2600;
      if (!document.hidden) breathTimer = window.setTimeout(finishBreath, 2600);
      return;
    }
    click(440, 0.13, 0.05);
    setMetState(L("Работа", "Running", "运行中"));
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
    setMetState(L("Работа", "Running", "运行中"));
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
    setMetState(L("Пауза", "Paused", "已暂停"));
    if (phaseEl) phaseEl.textContent = "—";
  }

  function resetMet() {
    stopMet();
    compressions = 0;
    cycles = 0;
    setMetState(L("Старт", "Start", "开始"));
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
      setMetState(L("Пауза: вкладка скрыта", "Paused while hidden", "页面隐藏时已暂停"));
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
      setMetState(L("Работа", "Running", "运行中"));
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
  var tqLastSeconds = null;
  var tqStorageFault = "";
  var tqClock = document.getElementById("tq-clock");
  var tqNote = document.getElementById("tq-note");
  var tqPanel = document.getElementById("tq-panel");
  var tqStatus = document.getElementById("tq-status-text");
  var tqStartBtn = document.getElementById("tq-start");
  var tqResetBtn = document.getElementById("tq-reset");
  var tqWarning = document.getElementById("tq-storage-warning");

  function updateWarning(element, text) {
    if (!element) return;
    if (element.textContent !== text) element.textContent = text;
    element.hidden = !text;
  }

  function renderTqStorageWarning() {
    var message = tqStorageFault === "start" ? L(
      "Отметка не сохранена в браузере. После перезагрузки текущий отсчёт может быть утрачен.",
      "The timestamp was not saved in this browser. The current elapsed-time display may be lost after reload.",
      "时间标记未保存到浏览器。重新加载后当前计时可能丢失。"
    ) : tqStorageFault === "reset" ? L(
      "Не удалось удалить сохранённую отметку. После перезагрузки прежняя отметка может восстановиться.",
      "Could not remove the stored timestamp. The previous timestamp may return after reload.",
      "无法删除已保存的时间标记。重新加载后旧标记可能恢复。"
    ) : tqStorageFault === "read" ? L(
      "Не удалось прочитать сохранённую отметку времени.",
      "Could not read the stored timestamp.",
      "无法读取已保存的时间标记。"
    ) : "";
    updateWarning(tqWarning, message);
  }

  function readTqStart() {
    try {
      var raw = window.localStorage.getItem(TQ_STORAGE_KEY);
      if (raw === null) return { ok: true, value: null };
      var value = Number(raw);
      // A valid timestamp can be in the future after a wall-clock change.
      // Keep that recorded value; the elapsed display is explicitly uncertain.
      if (!Number.isFinite(value) || value <= 0 || value > 8640000000000000) {
        window.localStorage.removeItem(TQ_STORAGE_KEY);
        return { ok: true, value: null };
      }
      return { ok: true, value: value };
    } catch (e) {
      return { ok: false, value: null };
    }
  }

  function storeTqStart(value) {
    try {
      window.localStorage.setItem(TQ_STORAGE_KEY, String(value));
      return window.localStorage.getItem(TQ_STORAGE_KEY) === String(value);
    } catch (e) {
      return false;
    }
  }

  function clearStoredTqStart() {
    try {
      window.localStorage.removeItem(TQ_STORAGE_KEY);
      return window.localStorage.getItem(TQ_STORAGE_KEY) === null;
    } catch (e) {
      return false;
    }
  }

  function two(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function renderTq() {
    if (!tqClock) return;
    renderTqStorageWarning();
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
    if (!Number.isFinite(sec) || sec < 0 || (tqLastSeconds !== null && sec < tqLastSeconds)) {
      tqClock.textContent = "--:--";
      if (tqStatus) tqStatus.textContent = L("Отсчёт недоступен: часы изменились", "Elapsed time unavailable: clock changed", "无法计时：设备时钟已更改");
      if (tqNote) tqNote.textContent = L(
        "Отметка времени сохранена в текущем состоянии; часы устройства не позволяют вычислить интервал.",
        "The timestamp remains in the current state; the device clock does not allow the interval to be calculated.",
        "当前状态仍保留时间标记；设备时钟无法用于计算时间间隔。"
      );
      return;
    }
    tqLastSeconds = sec;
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

  function setTqState(start) {
    tqStart = start;
    tqLastSeconds = null;
    if (tqTimer) window.clearInterval(tqTimer);
    tqTimer = null;
    if (tqPanel) {
      if (tqStart) tqPanel.classList.add("is-running");
      else tqPanel.classList.remove("is-running");
    }
    if (tqStartBtn) tqStartBtn.textContent = tqStart
      ? L("Отметить заново", "Mark again", "重新标记")
      : L("Жгут наложен", "Tourniquet applied", "已绑止血带");
    if (tqStart) tqTimer = window.setInterval(renderTq, 1000);
    renderTq();
  }

  function startTq() {
    var start = Date.now();
    tqStorageFault = storeTqStart(start) ? "" : "start";
    setTqState(start);
  }

  function resetTq() {
    tqStorageFault = clearStoredTqStart() ? "" : "reset";
    setTqState(null);
  }

  // Restore an active timer after reload without mistaking clock rollback for reset.
  var savedTq = readTqStart();
  if (!savedTq.ok) tqStorageFault = "read";
  setTqState(savedTq.value);
  document.addEventListener("visibilitychange", renderTq);
  if (tqStartBtn) tqStartBtn.addEventListener("click", startTq);
  if (tqResetBtn) tqResetBtn.addEventListener("click", resetTq);

  /* ---------- Чек-лист ---------- */

  var CHECKLIST_STORAGE_KEY = "pp-first-aid-checklist-v1";
  var CHECKLIST_LOCK = "pp-first-aid-checklist-v1-lock";
  var checks = Array.prototype.slice.call(document.querySelectorAll("#checklist input[type=checkbox]"));
  var checklistFault = "";
  var checklistQueue = [];
  var checklistBusy = false;
  var bar = document.getElementById("cl-bar");
  var progress = document.getElementById("cl-progress");
  var clReset = document.getElementById("cl-reset");
  var clWarning = document.getElementById("cl-storage-warning");

  function readChecklist() {
    try {
      var raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      var parsed = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(parsed)) return { ok: false, reason: "invalid" };
      return { ok: true, raw: raw, selected: checks.map(function(c){return c.getAttribute("data-check");})
        .filter(function(id){return id && parsed.indexOf(id)!==-1;}) };
    } catch (e) {
      return { ok: false, reason: "read" };
    }
  }

  function setChecklist(selected) {
    checks.forEach(function (c) {
      c.checked = selected.indexOf(c.getAttribute("data-check")) !== -1;
    });
  }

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
    updateWarning(clWarning, checklistFault ? L(
      "Изменения видны только в этой вкладке и не подтверждены в хранилище. Сохранённые отметки могут отличаться. Чтобы снова сохранить пустой список, используйте кнопку снятия отметок ниже.",
      "Changes are visible only in this tab and are not confirmed in storage. Stored checks may differ. To save an empty list again, use the clear-marks button below.",
      "更改仅在此标签页可见，尚未确认已保存。已保存的勾选可能不同。若要再次保存空列表，请使用下方的取消选中按钮。"
    ) : "");
  }

  // Apply individual checkbox intents to the latest shared state, not a stale
  // screen snapshot. Web Locks serialize supported browsers; the no-lock
  // path checks the raw value again before writing.
  function drainChecklist() {
    if (checklistBusy || !checklistQueue.length) return;
    checklistBusy = true;
    function commit() {
      var pending = checklistQueue.splice(0, checklistQueue.length);
      var resetIndex = -1;
      pending.forEach(function(op,index){if(op.reset) resetIndex=index;});
      if (checklistFault && resetIndex < 0) return;
      var snapshot = resetIndex >= 0 ? { ok: true, selected: [] } : readChecklist();
      if (!snapshot.ok) { checklistFault = snapshot.reason; renderChecklist(); return; }
      var selected = snapshot.selected.slice();
      pending.slice(resetIndex + 1).forEach(function(op){
        selected = selected.filter(function(id){return id!==op.id;});
        if(op.checked) selected.push(op.id);
      });
      // Persist in the stable DOM order and ignore unknown stale IDs.
      selected = checks.map(function(c){return c.getAttribute("data-check");})
        .filter(function(id){return id && selected.indexOf(id)!==-1;});
      var next = JSON.stringify(selected);
      try {
        if (resetIndex < 0 && window.localStorage.getItem(CHECKLIST_STORAGE_KEY)!==snapshot.raw)
          throw new Error("Checklist changed in another tab");
        window.localStorage.setItem(CHECKLIST_STORAGE_KEY,next);
        if (window.localStorage.getItem(CHECKLIST_STORAGE_KEY)!==next) throw new Error("Checklist write not confirmed");
        checklistFault = "";
        setChecklist(selected);
      } catch (e) { checklistFault = "write"; }
      renderChecklist();
    }
    function finish() {
      checklistBusy = false;
      if (checklistQueue.length) { drainChecklist(); return; }
      // A storage event can arrive while a completed lock request is unwinding.
      // Refresh once when idle instead of leaving that final update invisible.
      if (!checklistFault) {
        var latest = readChecklist();
        if (latest.ok) setChecklist(latest.selected);
        else checklistFault = latest.reason;
        renderChecklist();
      }
    }
    var locks = window.navigator && window.navigator.locks;
    if (locks && typeof locks.request === "function") {
      try {
        locks.request(CHECKLIST_LOCK, commit).catch(function(){
          checklistQueue.length=0; checklistFault="write"; renderChecklist();
        }).then(finish);
      } catch (e) { checklistQueue.length=0; checklistFault="write"; renderChecklist(); finish(); }
    } else { commit(); finish(); }
  }

  var savedChecks = readChecklist();
  if (savedChecks.ok) setChecklist(savedChecks.selected);
  else checklistFault = savedChecks.reason;
  checks.forEach(function (c) {
    c.addEventListener("change", function () {
      checklistQueue.push({id:c.getAttribute("data-check"),checked:c.checked});
      renderChecklist(); drainChecklist();
    });
  });
  if (clReset) clReset.addEventListener("click", function () {
    setChecklist([]);
    checklistQueue.push({reset:true});
    renderChecklist(); drainChecklist();
  });

  if (window.addEventListener) window.addEventListener("storage", function(e){
    if ((e.key===CHECKLIST_STORAGE_KEY || e.key===null) && !checklistBusy && !checklistFault) {
      var latest = readChecklist();
      if (latest.ok) setChecklist(latest.selected);
      else checklistFault = latest.reason;
      renderChecklist();
    }
    if ((e.key===TQ_STORAGE_KEY || e.key===null) && !tqStorageFault) {
      var latestTq = readTqStart();
      if (!latestTq.ok) { tqStorageFault="read"; renderTqStorageWarning(); }
      else if (latestTq.value!==tqStart) setTqState(latestTq.value);
    }
  });
  renderChecklist();
  renderMet();
})();
