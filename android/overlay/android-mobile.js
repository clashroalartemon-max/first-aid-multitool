(function () {
  'use strict';
  if (window.__firstAidAndroidNavInstalled) return;
  window.__firstAidAndroidNavInstalled = true;

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cleanPath = value => (value || '').split('#')[0].split('?')[0].split('/').pop().toLowerCase();
  const current = cleanPath(location.pathname) || 'index.html';
  // The teacher's existing handler builds the worksheet before this bubbling listener.
  // Android handles only this one main-frame navigation; browser assets stay unchanged.
  if (current === 'teachers.html') {
    document.addEventListener('click', event => {
      if (!(event.target instanceof Element) || !event.target.closest('#pc-print')) return;
      const worksheet = document.getElementById('pc-print-area');
      if (!worksheet || !worksheet.querySelector('tr')) return;
      location.assign(new URL('__print_classroom_worksheet', location.href));
    });
  }

  // Only the APK uses this native action. Ordinary web printing keeps window.print().
  if (current === 'teachers.html') {
    document.addEventListener('click', event => {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const button = event.target.closest('#tl-print');
      if (!(button instanceof HTMLButtonElement) || button.disabled) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      location.assign(new URL('__print_lesson_plan', location.href));
    }, true);
  }

  // Scope each Save As to an existing trusted button, filename and bundled page.
  // The accessor only reads the short-lived captured Blob; it grants no native capability.
  const assessmentLimit = 256 * 1024;
  const exportsByPage = {
    'teachers.html': [
      ['#pc-export-json', /^zhurnal-praktiki-backup\.json$/, '__save_classroom_journal', 1000000],
      ['#pc-live-run button[data-report="assignment"]', /^zadanie-kursantu-[^/\\]{1,120}\.json$/, '__save_classroom_assignment', 1000000],
      ['#ca-download-assignment', /^assessment-a-[a-f0-9]{32}\.json$/, '__save_custom_assessment', assessmentLimit],
      ['#ca-download-key', /^teacher-key-a-[a-f0-9]{32}\.json$/, '__save_custom_assessment_key', assessmentLimit],
      ['#ca-download-journal', /^assessment-gradebook\.json$/, '__save_custom_assessment_gradebook', assessmentLimit]
    ],
    'scenarios.html': [
      ['.learner-result-export button[data-mission-export="1"]', /^otchet-missii-[^/\\]{1,36}\.json$/, '__save_learner_mission_report', 1000000]
    ],
    'learner.html': [
      ['#cal-download', /^assessment-report\.json$/, '__save_custom_assessment_report', assessmentLimit]
    ]
  };
  const pageExports = Object.prototype.hasOwnProperty.call(exportsByPage, current) ? exportsByPage[current] : null;
  if (pageExports) {
    let pending = null;
    window.__firstAidJournalRead = (operation, offset) => {
      const job = pending;
      if (operation === 'clear') {
        pending = null;
        return null;
      }
      if (!job) return null;
      if (operation === 'metadata') return job.error ? -1 : job.bytes ? job.bytes.length : 'waiting';
      if (operation !== 'chunk' || !job.bytes || !Number.isInteger(offset) || offset < 0 ||
          offset >= job.bytes.length || offset % 16384 !== 0) return null;
      const slice = job.bytes.subarray(offset, Math.min(job.bytes.length, offset + 16384));
      let binary = '';
      for (const byte of slice) binary += String.fromCharCode(byte);
      return btoa(binary);
    };
    document.addEventListener('click', event => {
      if (!event.isTrusted || !(event.target instanceof Element) || pending) return;
      const selected = pageExports.find(([selector]) => {
        const button = event.target.closest(selector);
        return button && !button.disabled && !button.hidden;
      });
      if (!selected) return;
      const [, filename, action, max] = selected;
      const original = URL.createObjectURL;
      let candidate = null;
      let objectUrl = null;
      let captured = null;
      const wrapCreate = function (blob) {
        const url = original.call(this, blob);
        if (!candidate && blob instanceof Blob &&
            blob.type === 'application/json;charset=utf-8') {
          candidate = blob;
          objectUrl = url;
        }
        return url;
      };
      URL.createObjectURL = wrapCreate;
      const download = nested => {
        const link = nested.target instanceof HTMLAnchorElement && nested.target;
        const correctFile = link && filename.test(link.download);
        if (!captured && link && candidate && correctFile && link.href === objectUrl) {
          nested.preventDefault();
          captured = candidate;
        }
      };
      const restore = () => {
        if (URL.createObjectURL === wrapCreate) URL.createObjectURL = original;
        document.removeEventListener('click', download, true);
        document.removeEventListener('click', complete);
      };
      const complete = outer => {
        if (outer !== event) return;
        restore();
        if (!captured) return;
        const blob = captured;
        const job = pending = { bytes: null, error: false };
        setTimeout(() => { if (pending === job) pending = null; }, 15000);
        if (blob.size < 1 || blob.size > max) {
          job.error = true;
        } else {
          blob.arrayBuffer().then(buffer => {
            if (pending !== job) return;
            if (buffer.byteLength !== blob.size) job.error = true;
            else job.bytes = new Uint8Array(buffer);
          }, () => { if (pending === job) job.error = true; });
        }
        location.assign(new URL(action, location.href));
      };
      document.addEventListener('click', download, true);
      // The assignment handler delegates to the classroom container. Wait for
      // the original trusted click to reach document after that handler ran.
      document.addEventListener('click', complete);
      setTimeout(restore, 0);
    }, true);
  }

  const primary = [
    { href:'index.html', label:'Главная', icon:'⌂' },
    { href:'alg.html', label:'Алгоритм', icon:'＋' },
    { href:'scenarios.html', label:'Ситуации', icon:'◎' },
    { href:'tests.html', label:'Тесты', icon:'✓' }
  ];

  const progress = document.createElement('div');
  progress.className = 'android-progress';
  progress.setAttribute('aria-hidden','true');

  const nav = document.createElement('nav');
  nav.className = 'android-bottom-nav';
  nav.setAttribute('aria-label','Быстрая навигация');
  primary.forEach(item => {
    const a = document.createElement('a');
    a.href = item.href;
    a.innerHTML = '<span class="android-nav-icon" aria-hidden="true"></span><span></span>';
    a.querySelector('.android-nav-icon').textContent = item.icon;
    a.querySelector('span:last-child').textContent = item.label;
    if (item.href === current) {
      a.classList.add('is-active');
      a.setAttribute('aria-current','page');
    }
    nav.appendChild(a);
  });

  const moreButton = document.createElement('button');
  moreButton.type = 'button';
  moreButton.innerHTML = '<span class="android-nav-icon" aria-hidden="true">☰</span><span>Ещё</span>';
  moreButton.setAttribute('aria-expanded','false');
  moreButton.setAttribute('aria-controls','android-more-panel');
  moreButton.setAttribute('aria-haspopup','dialog');
  if (!primary.some(item => item.href === current)) moreButton.classList.add('is-active');
  nav.appendChild(moreButton);

  const backdrop = document.createElement('div');
  backdrop.className = 'android-more-backdrop';
  backdrop.hidden = true;
  const panel = document.createElement('section');
  panel.className = 'android-more-panel';
  panel.id = 'android-more-panel';
  panel.hidden = true;
  panel.setAttribute('role','dialog');
  panel.setAttribute('aria-modal','true');
  panel.setAttribute('aria-labelledby','android-more-heading');
  const heading = document.createElement('h2');
  heading.id = 'android-more-heading';
  heading.textContent = 'Все разделы';
  const grid = document.createElement('div');
  grid.className = 'android-more-grid';

  const links = new Map();
  document.querySelectorAll('.nav a[href],.quick-tile[href],.site-footer a[href]').forEach(a => {
    const href = a.getAttribute('href');
    if (!href || /^(https?:|mailto:|tel:|#)/i.test(href)) return;
    const file = cleanPath(href);
    if (!file || links.has(file)) return;
    const labelNode = a.querySelector('.qt-title') || a.querySelector('.qt-body') || a;
    const label = (labelNode.textContent || a.textContent || file).replace(/\s+/g,' ').trim();
    if (label) links.set(file,{href,label});
  });
  [
    ['teachers.html','Преподавателю'],['progress.html','Мой прогресс'],
    ['glossary.html','Глоссарий'],['search.html','Поиск'],
    ['faq.html','Вопросы и ответы'],['feedback.html','Обратная связь'],
    ['about.html','О ресурсе']
  ].forEach(([href,label]) => { if (!links.has(href)) links.set(href,{href,label}); });

  links.forEach((item,file) => {
    const a = document.createElement('a');
    a.href = item.href;
    a.textContent = item.label;
    if (file === current) a.setAttribute('aria-current','page');
    a.addEventListener('click',() => setOpen(false));
    grid.appendChild(a);
  });
  panel.append(heading,grid);

  function setOpen(open) {
    panel.hidden = !open;
    backdrop.hidden = !open;
    document.body.classList.toggle('android-menu-open',open);
    moreButton.setAttribute('aria-expanded',String(open));
    if (open) {
      const active = panel.querySelector('[aria-current=page]');
      (active || panel.querySelector('a'))?.focus();
    }
  }
  moreButton.addEventListener('click',() => setOpen(panel.hidden));
  backdrop.addEventListener('click',() => { setOpen(false); moreButton.focus(); });
  document.addEventListener('keydown',event => {
    if (panel.hidden) return;
    if (event.key === 'Escape') { setOpen(false); moreButton.focus(); return; }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(panel.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])'));
    if (!focusable.length) { event.preventDefault(); panel.focus(); return; }
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
      event.preventDefault(); first.focus();
    }
  });

  document.body.append(progress,backdrop,panel,nav);
  if (!reduceMotion) {
    requestAnimationFrame(() => document.body.classList.add('android-page-enter'));
    const revealTargets = document.querySelectorAll('main .card,main .quick-tile,main .notice,main .section-title,main .pp-section,main .tp-builder,main .tp-protocol,main .pc-panel');
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('android-reveal','is-visible');
          observer.unobserve(entry.target);
        }
      }),{rootMargin:'0px 0px -36px 0px',threshold:.04});
      revealTargets.forEach((element,index) => {
        element.classList.add('android-reveal');
        element.style.transitionDelay = Math.min(index % 4,3) * 45 + 'ms';
        observer.observe(element);
      });
    } else revealTargets.forEach(element => element.classList.add('is-visible'));
  }

  document.addEventListener('click',event => {
    const link = event.target.closest('a[href]');
    if (!link || reduceMotion || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        link.target || link.hasAttribute('download')) return;
    const raw = link.getAttribute('href');
    if (!raw || raw.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(raw)) return;
    let destination;
    try { destination = new URL(raw,location.href); } catch (_) { return; }
    if (destination.origin !== location.origin || destination.pathname === location.pathname ||
        !/\.html?$/i.test(destination.pathname)) return;
    event.preventDefault();
    setOpen(false);
    progress.classList.remove('is-running');
    void progress.offsetWidth;
    progress.classList.add('is-running');
    document.body.classList.add('android-page-leave');
    window.setTimeout(() => { location.href = destination.href; },110);
  },true);

  document.addEventListener('focusin',event => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) document.body.classList.add('android-keyboard-open');
  });
  document.addEventListener('focusout',() => window.setTimeout(() => {
    if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) document.body.classList.remove('android-keyboard-open');
  },100));
})();