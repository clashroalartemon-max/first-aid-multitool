(function () {
  'use strict';
  function init() {
    const root = document.getElementById('custom-assessment-learner');
    const api = window.PP_CUSTOM_ASSESSMENT;
    if (!root || !api) return;
    const words = [
      ['Контрольная преподавателя','Выберите JSON-файл (до 256 КБ)','Код от преподавателя (не имя)','Начать','Назад','Далее','Завершить','Скачать отчёт','После перезагрузки в той же вкладке обычно можно продолжить. Перед закрытием скачайте отчёт. Код не подтверждает личность; защиты от списывания и автоматической оценки нет.','Не удалось открыть задание. Проверьте формат и размер файла.','Время, мин: ','Осталось: ','Завершить и зафиксировать ответы?','Попытка завершена. Скачайте отчёт перед уходом.','Время истекло. Скачайте отчёт перед уходом.','Не удалось подготовить отчёт.','Код: до 24 букв, цифр, точек, дефисов или подчёркиваний.','Открыть другую контрольную','Браузер не разрешил восстановление. Не перезагружайте вкладку.','Сбросить текущую контрольную и отчёт? Сначала скачайте отчёт.'],
      ['Teacher assessment','Choose a JSON file (up to 256 KB)','Instructor-issued code (not a name)','Start','Previous','Next','Finish','Download report','A reload in the same tab can usually resume the attempt. Download the report before closing. The code does not verify identity. No anti-cheat protection or automatic grade.','Could not open the assignment. Check the file format and size.','Minutes: ','Time left: ','Finish and lock your responses?','Attempt complete. Download the report before leaving.','Time expired. Download the report before leaving.','Could not prepare the report.','Enter up to 24 letters, numbers, periods, hyphens or underscores.','Open another assessment','This browser did not allow recovery. Do not reload the tab.','Clear this assessment and report? Download the report first.'],
      ['教师测验','选择 JSON 文件（不超过 256 KB）','教师提供的代码（不要填写姓名）','开始','上一题','下一题','交卷','下载报告','通常可在同一标签页刷新后继续。关闭前请下载报告。代码不验证身份，本测验不提供防作弊保护或自动评分。','无法打开任务，请检查文件格式和大小。','时限（分钟）：','剩余时间：','确认交卷并锁定答案？','已交卷，请在离开前下载报告。','时间已到，请在离开前下载报告。','无法生成报告。','请使用至多 24 个字母、数字、点、连字符或下划线。','打开另一份测验','当前浏览器不支持恢复，请不要刷新标签页。','清除本次测验及报告吗？请先下载报告。']
    ];
    const t = () => /^zh/i.test(window.PP.getLang()) ? words[2] : /^en/i.test(window.PP.getLang()) ? words[1] : words[0];
    const by = id => document.getElementById('cal-' + id);
    const file = by('file'), code = by('code'), setup = by('setup'), start = by('start');
    const panel = by('attempt'), choices = by('choices'), legend = by('question');
    const status = by('status'), preview = by('preview'), clock = by('clock');
    const back = by('prev'), next = by('next'), finish = by('finish'), download = by('download'), reset = by('reset');
    const storageKey = 'pp-custom-assessment-attempt-v1';
    let recoveryBlocked = false;
    let assignment, report, attempt, timer, fileToken = 0, index = 0, message = -1, invalidFile = false;
    function refreshLabels() {
      const w = t();
      ['title','file','code','start','prev','next','finish','download','note'].forEach((id, i) => {
        (i === 1 || i === 2 ? root.querySelector('label[for="cal-' + id + '"]') : by(id)).textContent = w[i];
      });
      preview.textContent = invalidFile ? w[9] : assignment ? assignment.title + ' · ' + w[10] + assignment.minutes : '';
      reset.textContent = w[17];
      status.textContent = message < 0 ? (recoveryBlocked ? w[18] : '') : w[message];
      if (attempt && !attempt.done) tick();
    }
    function render(focus) {
      const question = assignment.questions[index];
      legend.textContent = (index + 1) + ' / ' + assignment.questions.length + ' · ' + question.text;
      choices.replaceChildren(legend);
      question.options.forEach(option => {
        const label = document.createElement('label');
        const radio = document.createElement('input');
        radio.type = 'radio';
        radio.name = 'cal-choice';
        radio.checked = attempt.answers[question.id] === option.id;
        radio.addEventListener('change', () => {
          if (!tick() || !radio.checked) return;
          attempt.answers[question.id] = option.id;
          remember();
        });
        label.append(radio, document.createTextNode(' ' + option.text));
        const row = document.createElement('div');
        row.append(label);
        choices.append(row);
      });
      back.disabled = index === 0;
      next.disabled = index === assignment.questions.length - 1;
      if (focus) legend.focus();
    }
    function remember() {
      if (!attempt) return;
      try {
        sessionStorage.setItem(storageKey, JSON.stringify({
          assignment, index, code: attempt.code, startedAt: attempt.startedAt,
          answers: attempt.answers, report: report || null
        }));
      } catch (_) {
        recoveryBlocked = true;
        if (!attempt.done && message < 0) status.textContent = t()[18];
      }
    }
    function beginTicker() {
      if (!attempt.done) {
        timer = window.setInterval(tick, 250);
        document.addEventListener('visibilitychange', tick);
      }
    }
    function restore() {
      try {
        const raw = sessionStorage.getItem(storageKey);
        if (!raw) return;
        if (raw.length > 256 * 1024) throw new Error('size');
        const saved = JSON.parse(raw);
        const work = api.parseAssignment(saved.assignment);
        const now = Date.now(), limit = work.minutes * 60_000;
        const finished = saved.report ? api.parseReport(saved.report) : null;
        if (saved.startedAt > now || (finished && (finished.assignmentId !== work.id ||
            finished.code !== saved.code || finished.startedAt !== saved.startedAt ||
            finished.finishedAt > now))) throw new Error('mismatch');
        const validated = api.makeReport(work, {
          code: saved.code, startedAt: saved.startedAt,
          finishedAt: finished ? finished.finishedAt : Math.min(Math.max(now, saved.startedAt), saved.startedAt + limit),
          status: finished ? finished.status : 'completed', answers: finished ? finished.answers : saved.answers
        });
        assignment = work;
        attempt = {code: validated.code, startedAt: validated.startedAt, deadline: validated.startedAt + limit,
          answers: Object.assign(Object.create(null), validated.answers), done: !!finished};
        index = Number.isInteger(saved.index) && saved.index >= 0 && saved.index < work.questions.length ? saved.index : 0;
        setup.hidden = true;
        if (finished) {
          report = validated;
          message = report.status === 'expired' ? 14 : 13;
          download.hidden = reset.hidden = false;
        } else {
          panel.hidden = false;
          if (tick()) {
            render(false);
            beginTicker();
          }
        }
      } catch (_) {
        // An unavailable or malformed checkpoint must not replace the ordinary file picker.
        recoveryBlocked = true;
      }
    }
    function finalize(state, finishedAt) {
      if (!attempt || attempt.done) return;
      attempt.done = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      panel.hidden = true;
      try {
        report = api.makeReport(assignment, {
          code: attempt.code, startedAt: attempt.startedAt, finishedAt, status: state, answers: attempt.answers
        });
        message = state === 'expired' ? 14 : 13;
        download.hidden = false;
        remember();
      } catch (_) {
        message = 15;
      }
      reset.hidden = false;
      refreshLabels();
      if (report) download.focus();
    }
    function tick() {
      if (!attempt || attempt.done) return false;
      const left = attempt.deadline - Date.now();
      if (left <= 0) {
        finalize('expired', attempt.deadline);
        return false;
      }
      const seconds = Math.ceil(left / 1000);
      clock.textContent = t()[11] + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
      return true;
    }
    file.addEventListener('change', async () => {
      const token = ++fileToken;
      const selected = file.files[0];
      assignment = null;
      invalidFile = false;
      start.disabled = true;
      refreshLabels();
      if (!selected || attempt) return;
      try {
        if (selected.size > 256 * 1024) throw new Error();
        const parsed = api.parseAssignment(JSON.parse(await selected.text()));
        if (token !== fileToken) return;
        assignment = parsed;
        start.disabled = false;
      } catch (_) {
        if (token !== fileToken) return;
        invalidFile = true;
      }
      refreshLabels();
    });
    setup.addEventListener('submit', event => {
      event.preventDefault();
      if (!assignment || attempt) return;
      if (!/^[\p{L}\p{N}._-]{1,24}$/u.test(code.value.trim())) {
        message = 16;
        refreshLabels();
        code.focus();
        return;
      }
      const startedAt = Date.now();
      attempt = { code: code.value.trim(), startedAt, deadline: startedAt + assignment.minutes * 60_000,
        answers: Object.create(null), done: false };
      code.value = '';
      file.value = '';
      message = -1;
      setup.hidden = true;
      panel.hidden = false;
      render(true);
      refreshLabels();
      remember();
      beginTicker();
    });
    back.addEventListener('click', () => { if (index && tick()) { index--; render(true); remember(); } });
    next.addEventListener('click', () => { if (index + 1 < assignment.questions.length && tick()) { index++; render(true); remember(); } });
    reset.addEventListener('click', () => {
      if (!attempt || !attempt.done || !window.confirm(t()[19])) return;
      try { sessionStorage.removeItem(storageKey); }
      catch (_) { recoveryBlocked = true; }
      assignment = report = attempt = null;
      index = 0;
      file.value = code.value = '';
      message = -1;
      start.disabled = true;
      setup.hidden = false;
      panel.hidden = download.hidden = reset.hidden = true;
      refreshLabels();
      file.focus();
    });
    finish.addEventListener('click', () => {
      if (!tick() || !window.confirm(t()[12])) return;
      const now = Date.now();
      if (now >= attempt.deadline) finalize('expired', attempt.deadline);
      else finalize('completed', now);
    });
    download.addEventListener('click', () => {
      if (!report) return;
      try {
        const blob = new Blob([JSON.stringify(report, null, 2)], {type: 'application/json;charset=utf-8'});
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = 'assessment-report.json';
        anchor.hidden = true;
        root.append(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 3000);
      } catch (_) {
        message = 15;
        refreshLabels();
      }
    });
    new MutationObserver(refreshLabels).observe(document.documentElement, {attributes: true, attributeFilter: ['lang']});
    restore();
    refreshLabels();
    root.hidden = false;
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, {once: true});
  else init();
})();
