/* This entry point stays outside CORE so an older controller can always
   reach it. It only requests an ordinary in-place update of our own worker.
   The worker still owns signature verification, installation and activation. */
(() => {
  "use strict";
  if (self !== top) return;
  const root = new URL("../", location.href);
  const local = ["localhost","127.0.0.1","[::1]"].includes(root.hostname);
  const $ = id => document.getElementById(id);
  const stored = (() => { try { return localStorage.getItem("pp-lang"); } catch { return null; } })();
  const lang = stored === "zh" ? 2 : stored === "en" ? 1 : stored === "ru" ? 0 : (/^zh/i.test(navigator.language) ? 2 : /^en/i.test(navigator.language) ? 1 : 0);
  const t = (...labels) => labels[lang];
  const version = /^\d{4}\.\d{2}\.\d{2}\.\d{1,4}$/;
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  const unknown = t("Не определена","Unknown","未知");
  const progress = $("progress");
  document.documentElement.lang = ["ru","en","zh"][lang];
  $("brand").textContent = t("Первая помощь","First aid","急救");
  document.title = t("Обновление","Update","更新") + " · " + $("brand").textContent;
  $("local-label").textContent = t("В браузере","In this browser","浏览器版本");
  $("target-label").textContent = t("На сайте","On the site","网站版本");
  $("retry").textContent = t("Повторить проверку","Check again","重新检查");
  $("open").textContent = t("Открыть текущую копию","Open current copy","打开当前版本");
  $("note").textContent = t("Журнал и результаты останутся в этом браузере. Очищать данные сайта не нужно.",
    "Your journal and results stay in this browser. You do not need to clear site data.",
    "日志和成绩保留在此浏览器中。无需清除网站数据。");

  function show(heading, message) {
    $("heading").textContent = heading;
    $("status").textContent = message;
  }
  async function bytes(url) {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 15000);
    try {
      const response = await fetch(url, {cache:"no-store", mode:"same-origin", credentials:"omit", redirect:"error", signal:abort.signal});
      if (response.status !== 200 || response.redirected) throw Error("Unavailable");
      return await response.arrayBuffer();
    } finally { clearTimeout(timer); }
  }
  const parse = data => JSON.parse(new TextDecoder().decode(data));
  async function digest(data) {
    const hash = await crypto.subtle.digest("SHA-256", data);
    return btoa(String.fromCharCode(...new Uint8Array(hash)));
  }
  // An HTTP cache-buster alone cannot bypass the legacy offline controller.
  // Read actual bytes under that controller before deciding to navigate.
  async function ready(target) {
    const manifest = await bytes(new URL("release.json", root));
    const current = parse(manifest).payload?.version;
    $("local").textContent = version.test(current) ? current : unknown;
    if (current !== target.version || await digest(manifest) !== target.manifest) return false;
    const home = new URL("index.html", root);
    if (!navigator.serviceWorker?.controller) home.searchParams.set("v",current);
    if (await digest(await bytes(home)) !== target.index) return false;
    $("open").href = home.href;
    $("open").classList.add("ready");
    $("open").textContent = t("Открыть сайт","Open site","打开网站");
    show(t("Версия готова","Ready","已就绪"), t("Открываем главную страницу…","Opening the home page…","正在打开首页…"));
    progress.max = 1;
    progress.value = 1;
    await pause(500);
    location.replace(home.href);
    return true;
  }
  // Read-only samples of the target batch. Never open, change or remove
  // a cache. Milestones describe completed batches, never readiness.
  async function measure(target, step) {
    try {
      const cacheName = target.prefix + "-first-aid-" + root.pathname + "-" + target.keyTag;
      while (step < target.samples.length) {
        const name = target.samples[step];
        if (!/^[a-z0-9._/-]+$/.test(name) || name.includes("..") || name.startsWith("/")) break;
        if (!await caches.match(new URL(name,root), {cacheName})) break;
        step++;
      }
      if (step) {
        progress.max = target.samples.length + 1;
        progress.value = step;
      }
    } catch { /* Storage observation is optional. */ }
    return step;
  }
  let busy = false;
  async function check() {
    if (busy) return;
    busy = true;
    progress.hidden = false;
    $("retry").hidden = true;
    progress.removeAttribute("value");
    show(t("Проверяем версию","Checking version","正在检查版本"),
      t("Сравниваем открытую копию с опубликованной.","Comparing this copy with the published site.","正在与网站版本进行比较。"));
    try {
      if (!local && root.href !== "https://clashroalartemon-max.github.io/first-aid-multitool/") throw Error("Scope");
      const target = parse(await bytes("target.json?check=" + Date.now()));
      if (!version.test(target.version) || !Array.isArray(target.samples)) throw Error("No target");
      $("target").textContent = target.version;
      if (await ready(target).catch(() => false)) return;
      const sw = navigator.serviceWorker;
      const registration = await sw?.getRegistration(root.href);
      if (!registration || registration.scope !== root.href ||
          registration.active?.scriptURL !== new URL("sw.js",root).href) throw Error("Registration");
      const initial = sw.controller;
      const start = Date.now();
      let done = false, failed = false, step = 0, announced = false, lastProgress = start;
      if (!registration.installing && !registration.waiting && registration.active.state !== "activating") {
        registration.update().then(() => { done = true; }, () => { failed = true; });
      } else done = true;
      for (;;) {
        if (sw.controller && sw.controller !== initial && sw.controller.state === "activated") break;
        const loading = registration.installing || registration.waiting || registration.active?.state === "activating";
        if (failed || (done && !loading && Date.now() - start > 2400)) break;
        if (!announced && loading) {
          announced = true;
          show(t("Обновляем сайт","Updating the site","正在更新网站"),
            t("Браузер загружает и проверяет файлы. Оставьте страницу открытой. Главная откроется автоматически.",
              "Keep this page open while the browser downloads and checks the files. The home page will open automatically.",
              "浏览器正在下载并检查文件。请保持页面打开，完成后会自动进入首页。"));
        }
        if (Date.now() - lastProgress > 180000) break;
        if (loading) {
          const next = await measure(target, step);
          if (next > step) lastProgress = Date.now();
          step = next;
        }
        await pause(900);
      }
      if (await ready(target)) return;
      throw Error("Pending");
    } catch {
      busy = false;
      progress.hidden = true;
      $("retry").hidden = false;
      if ($("local").textContent === "…") $("local").textContent = unknown;
      if ($("target").textContent === "…") $("target").textContent = unknown;
      show(t("Обновление не подтверждено","Update not confirmed","暂时无法确认更新"),
        t("Проверьте подключение и повторите проверку. Если загрузка прерывается, откройте эту ссылку в другом браузере. Там будет отдельный журнал.",
          "Check your connection and try again. You can also open this link in another browser. Each browser has a separate journal.",
          "请检查网络连接并重试，也可以在其他浏览器中打开此链接。各浏览器的日志相互独立。"));
    }
  }
  $("retry").addEventListener("click",check);
  window.addEventListener("online",check);
  navigator.serviceWorker?.addEventListener("controllerchange",check);
  check();
})();
