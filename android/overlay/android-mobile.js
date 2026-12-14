(function () {
  'use strict';
  if (window.__firstAidAndroidNavInstalled) return;
  window.__firstAidAndroidNavInstalled = true;

  const cleanPath = value => (value || '').split('#')[0].split('?')[0].split('/').pop().toLowerCase();
  const current = cleanPath(location.pathname) || 'index.html';
  const primary = [
    { href:'index.html', label:'Главная', icon:'⌂' },
    { href:'alg.html', label:'Алгоритм', icon:'＋' },
    { href:'scenarios.html', label:'Ситуации', icon:'◎' },
    { href:'tests.html', label:'Тесты', icon:'✓' }
  ];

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
  if (!primary.some(item => item.href === current)) moreButton.classList.add('is-active');
  nav.appendChild(moreButton);

  const backdrop = document.createElement('div');
  backdrop.className = 'android-more-backdrop';
  backdrop.hidden = true;
  const panel = document.createElement('section');
  panel.className = 'android-more-panel';
  panel.id = 'android-more-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label','Все разделы');
  const heading = document.createElement('h2');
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
    moreButton.setAttribute('aria-expanded',String(open));
    if (open) {
      const active = panel.querySelector('[aria-current=page]');
      (active || panel.querySelector('a'))?.focus();
    }
  }
  moreButton.addEventListener('click',() => setOpen(panel.hidden));
  backdrop.addEventListener('click',() => { setOpen(false); moreButton.focus(); });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && !panel.hidden) { setOpen(false); moreButton.focus(); }
  });

  document.body.append(backdrop,panel,nav);
  document.addEventListener('focusin',event => {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) document.body.classList.add('android-keyboard-open');
  });
  document.addEventListener('focusout',() => window.setTimeout(() => {
    if (!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) document.body.classList.remove('android-keyboard-open');
  },100));
})();