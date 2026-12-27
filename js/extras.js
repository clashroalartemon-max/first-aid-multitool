/* Общие дополнения: меню «Ещё», ссылки в подвале, быстрый отчёт об ошибке. */
(function () {
  "use strict";

  var LINKS = [
    { href: "guide.html", title: "Как пользоваться", text: "Карта разделов и режимы" },
    { href: "glossary.html", title: "Глоссарий", text: "Термины первой помощи" },
    { href: "faq.html", title: "Вопросы и ответы", text: "Коротко о частом" },
    { href: "teachers.html", title: "Преподавателю", text: "Планы занятий и печать" },
    { href: "progress.html", title: "Мой прогресс", text: "Баллы и достижения" },
    { href: "feedback.html", title: "Обратная связь", text: "Ошибка, вопрос, отзыв" },
    { href: "about.html", title: "О ресурсе", text: "Паспорт, ИБ, версии" },
    { href: "memo.html", title: "Памятка", text: "Одна страница на выезд" },
    { href: "field.html", title: "Проверка устройства", text: "Чек-лист перед занятием" }
  ];

  function currentFile() {
    return (location.pathname.split("/").pop() || "index.html").toLowerCase();
  }

  var WEB_BUILD = "2026.12.27.2"; // maintained by tools/release.cjs
  var SITE_URL = "https://clashroalartemon-max.github.io/first-aid-multitool/";
  var SITE_QR = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 53 53\" shape-rendering=\"crispEdges\"><rect width=\"53\" height=\"53\" fill=\"#fffdf8\"/><path fill=\"#172033\" d=\"M4 4h7v1H4zM15 4h1v1H15zM19 4h1v1H19zM21 4h1v1H21zM24 4h4v1H24zM29 4h1v1H29zM32 4h4v1H32zM37 4h1v1H37zM40 4h1v1H40zM42 4h7v1H42zM4 5h1v1H4zM10 5h1v1H10zM13 5h1v1H13zM15 5h1v1H15zM17 5h1v1H17zM19 5h1v1H19zM21 5h1v1H21zM23 5h1v1H23zM26 5h1v1H26zM30 5h1v1H30zM32 5h1v1H32zM34 5h1v1H34zM36 5h1v1H36zM39 5h1v1H39zM42 5h1v1H42zM48 5h1v1H48zM4 6h1v1H4zM6 6h3v1H6zM10 6h1v1H10zM15 6h1v1H15zM17 6h1v1H17zM20 6h1v1H20zM23 6h1v1H23zM25 6h1v1H25zM27 6h2v1H27zM30 6h5v1H30zM39 6h1v1H39zM42 6h1v1H42zM44 6h3v1H44zM48 6h1v1H48zM4 7h1v1H4zM6 7h3v1H6zM10 7h1v1H10zM13 7h2v1H13zM16 7h1v1H16zM18 7h3v1H18zM23 7h2v1H23zM26 7h1v1H26zM30 7h1v1H30zM32 7h1v1H32zM37 7h1v1H37zM39 7h2v1H39zM42 7h1v1H42zM44 7h3v1H44zM48 7h1v1H48zM4 8h1v1H4zM6 8h3v1H6zM10 8h1v1H10zM12 8h1v1H12zM14 8h1v1H14zM16 8h2v1H16zM19 8h1v1H19zM22 8h8v1H22zM33 8h1v1H33zM35 8h6v1H35zM42 8h1v1H42zM44 8h3v1H44zM48 8h1v1H48zM4 9h1v1H4zM10 9h1v1H10zM13 9h1v1H13zM18 9h1v1H18zM22 9h1v1H22zM24 9h1v1H24zM28 9h1v1H28zM30 9h1v1H30zM34 9h2v1H34zM42 9h1v1H42zM48 9h1v1H48zM4 10h7v1H4zM12 10h1v1H12zM14 10h1v1H14zM16 10h1v1H16zM18 10h1v1H18zM20 10h1v1H20zM22 10h1v1H22zM24 10h1v1H24zM26 10h1v1H26zM28 10h1v1H28zM30 10h1v1H30zM32 10h1v1H32zM34 10h1v1H34zM36 10h1v1H36zM38 10h1v1H38zM40 10h1v1H40zM42 10h7v1H42zM12 11h1v1H12zM19 11h3v1H19zM23 11h2v1H23zM28 11h2v1H28zM32 11h3v1H32zM37 11h2v1H37zM40 11h1v1H40zM6 12h2v1H6zM10 12h3v1H10zM15 12h1v1H15zM19 12h1v1H19zM23 12h6v1H23zM32 12h2v1H32zM37 12h1v1H37zM40 12h3v1H40zM44 12h1v1H44zM6 13h3v1H6zM16 13h2v1H16zM22 13h1v1H22zM24 13h1v1H24zM26 13h1v1H26zM29 13h2v1H29zM32 13h4v1H32zM37 13h1v1H37zM39 13h3v1H39zM43 13h1v1H43zM45 13h1v1H45zM48 13h1v1H48zM5 14h4v1H5zM10 14h1v1H10zM12 14h2v1H12zM15 14h2v1H15zM18 14h3v1H18zM23 14h4v1H23zM28 14h2v1H28zM31 14h1v1H31zM33 14h3v1H33zM38 14h1v1H38zM43 14h1v1H43zM45 14h1v1H45zM47 14h2v1H47zM4 15h3v1H4zM8 15h2v1H8zM16 15h1v1H16zM19 15h1v1H19zM23 15h1v1H23zM26 15h3v1H26zM30 15h1v1H30zM33 15h9v1H33zM43 15h1v1H43zM45 15h1v1H45zM48 15h1v1H48zM4 16h1v1H4zM9 16h2v1H9zM12 16h2v1H12zM17 16h1v1H17zM21 16h2v1H21zM24 16h1v1H24zM28 16h2v1H28zM32 16h4v1H32zM37 16h1v1H37zM45 16h1v1H45zM47 16h2v1H47zM4 17h1v1H4zM7 17h2v1H7zM11 17h4v1H11zM16 17h1v1H16zM20 17h1v1H20zM22 17h1v1H22zM24 17h1v1H24zM26 17h1v1H26zM28 17h1v1H28zM30 17h3v1H30zM37 17h1v1H37zM41 17h2v1H41zM44 17h3v1H44zM4 18h1v1H4zM7 18h2v1H7zM10 18h2v1H10zM15 18h2v1H15zM18 18h3v1H18zM22 18h1v1H22zM24 18h5v1H24zM31 18h4v1H31zM36 18h1v1H36zM42 18h1v1H42zM44 18h1v1H44zM5 19h3v1H5zM11 19h1v1H11zM13 19h1v1H13zM16 19h1v1H16zM21 19h1v1H21zM25 19h1v1H25zM27 19h1v1H27zM29 19h1v1H29zM31 19h3v1H31zM36 19h12v1H36zM6 20h1v1H6zM8 20h1v1H8zM10 20h2v1H10zM19 20h1v1H19zM23 20h1v1H23zM27 20h1v1H27zM30 20h7v1H30zM40 20h1v1H40zM42 20h2v1H42zM46 20h2v1H46zM4 21h1v1H4zM6 21h1v1H6zM8 21h2v1H8zM11 21h1v1H11zM13 21h1v1H13zM16 21h1v1H16zM18 21h1v1H18zM20 21h1v1H20zM32 21h3v1H32zM36 21h4v1H36zM48 21h1v1H48zM6 22h2v1H6zM9 22h3v1H9zM13 22h3v1H13zM17 22h2v1H17zM20 22h1v1H20zM34 22h3v1H34zM38 22h1v1H38zM42 22h1v1H42zM44 22h1v1H44zM47 22h1v1H47zM7 23h1v1H7zM12 23h2v1H12zM16 23h1v1H16zM18 23h1v1H18zM32 23h2v1H32zM39 23h1v1H39zM41 23h2v1H41zM44 23h1v1H44zM48 23h1v1H48zM5 24h8v1H5zM14 24h1v1H14zM16 24h2v1H16zM19 24h2v1H19zM33 24h1v1H33zM37 24h2v1H37zM40 24h5v1H40zM46 24h3v1H46zM5 25h1v1H5zM8 25h1v1H8zM12 25h6v1H12zM34 25h1v1H34zM39 25h2v1H39zM44 25h1v1H44zM46 25h1v1H46zM48 25h1v1H48zM4 26h1v1H4zM8 26h1v1H8zM10 26h1v1H10zM12 26h4v1H12zM17 26h1v1H17zM19 26h2v1H19zM32 26h1v1H32zM35 26h1v1H35zM38 26h3v1H38zM42 26h1v1H42zM44 26h1v1H44zM47 26h2v1H47zM4 27h5v1H4zM12 27h2v1H12zM17 27h1v1H17zM32 27h1v1H32zM34 27h2v1H34zM37 27h1v1H37zM40 27h1v1H40zM44 27h2v1H44zM48 27h1v1H48zM4 28h1v1H4zM6 28h1v1H6zM8 28h6v1H8zM15 28h3v1H15zM34 28h3v1H34zM38 28h1v1H38zM40 28h6v1H40zM48 28h1v1H48zM6 29h3v1H6zM12 29h9v1H12zM41 29h1v1H41zM43 29h1v1H43zM5 30h2v1H5zM10 30h1v1H10zM18 30h2v1H18zM33 30h1v1H33zM36 30h1v1H36zM38 30h2v1H38zM43 30h2v1H43zM46 30h1v1H46zM4 31h1v1H4zM6 31h1v1H6zM8 31h2v1H8zM11 31h1v1H11zM13 31h2v1H13zM16 31h2v1H16zM33 31h2v1H33zM36 31h1v1H36zM38 31h2v1H38zM42 31h2v1H42zM45 31h3v1H45zM5 32h1v1H5zM9 32h2v1H9zM12 32h1v1H12zM14 32h1v1H14zM16 32h1v1H16zM22 32h1v1H22zM24 32h2v1H24zM30 32h2v1H30zM33 32h1v1H33zM36 32h5v1H36zM42 32h7v1H42zM4 33h1v1H4zM6 33h4v1H6zM11 33h4v1H11zM19 33h1v1H19zM24 33h4v1H24zM29 33h2v1H29zM32 33h2v1H32zM35 33h1v1H35zM37 33h4v1H37zM42 33h4v1H42zM47 33h2v1H47zM6 34h1v1H6zM10 34h2v1H10zM15 34h2v1H15zM18 34h3v1H18zM24 34h1v1H24zM26 34h7v1H26zM35 34h1v1H35zM37 34h5v1H37zM43 34h1v1H43zM46 34h1v1H46zM4 35h1v1H4zM7 35h1v1H7zM11 35h2v1H11zM15 35h2v1H15zM18 35h2v1H18zM22 35h1v1H22zM28 35h1v1H28zM30 35h2v1H30zM33 35h1v1H33zM37 35h1v1H37zM41 35h1v1H41zM43 35h1v1H43zM47 35h1v1H47zM6 36h1v1H6zM8 36h4v1H8zM14 36h1v1H14zM17 36h4v1H17zM24 36h1v1H24zM26 36h3v1H26zM31 36h3v1H31zM35 36h1v1H35zM37 36h2v1H37zM42 36h2v1H42zM46 36h1v1H46zM48 36h1v1H48zM8 37h1v1H8zM11 37h3v1H11zM17 37h1v1H17zM19 37h4v1H19zM24 37h1v1H24zM26 37h2v1H26zM29 37h1v1H29zM31 37h1v1H31zM33 37h2v1H33zM36 37h1v1H36zM41 37h2v1H41zM45 37h2v1H45zM48 37h1v1H48zM8 38h1v1H8zM10 38h1v1H10zM12 38h5v1H12zM18 38h1v1H18zM21 38h1v1H21zM23 38h1v1H23zM27 38h2v1H27zM30 38h3v1H30zM34 38h1v1H34zM36 38h1v1H36zM38 38h6v1H38zM45 38h1v1H45zM47 38h2v1H47zM5 39h4v1H5zM11 39h2v1H11zM14 39h1v1H14zM18 39h1v1H18zM20 39h4v1H20zM29 39h1v1H29zM34 39h9v1H34zM45 39h1v1H45zM4 40h1v1H4zM7 40h2v1H7zM10 40h5v1H10zM16 40h1v1H16zM19 40h1v1H19zM22 40h1v1H22zM24 40h8v1H24zM35 40h1v1H35zM40 40h6v1H40zM47 40h2v1H47zM12 41h1v1H12zM16 41h1v1H16zM24 41h1v1H24zM28 41h3v1H28zM33 41h1v1H33zM35 41h3v1H35zM40 41h1v1H40zM44 41h1v1H44zM46 41h1v1H46zM4 42h7v1H4zM12 42h1v1H12zM15 42h3v1H15zM19 42h1v1H19zM21 42h1v1H21zM24 42h1v1H24zM26 42h1v1H26zM28 42h1v1H28zM32 42h1v1H32zM34 42h1v1H34zM36 42h1v1H36zM40 42h1v1H40zM42 42h1v1H42zM44 42h3v1H44zM4 43h1v1H4zM10 43h1v1H10zM13 43h2v1H13zM16 43h1v1H16zM18 43h1v1H18zM20 43h1v1H20zM22 43h3v1H22zM28 43h1v1H28zM31 43h2v1H31zM34 43h1v1H34zM36 43h3v1H36zM40 43h1v1H40zM44 43h5v1H44zM4 44h1v1H4zM6 44h3v1H6zM10 44h1v1H10zM15 44h3v1H15zM19 44h4v1H19zM24 44h5v1H24zM33 44h5v1H33zM40 44h7v1H40zM48 44h1v1H48zM4 45h1v1H4zM6 45h3v1H6zM10 45h1v1H10zM12 45h2v1H12zM17 45h2v1H17zM20 45h1v1H20zM24 45h1v1H24zM27 45h1v1H27zM30 45h1v1H30zM32 45h1v1H32zM36 45h6v1H36zM43 45h1v1H43zM46 45h1v1H46zM48 45h1v1H48zM4 46h1v1H4zM6 46h3v1H6zM10 46h1v1H10zM12 46h1v1H12zM17 46h1v1H17zM23 46h6v1H23zM30 46h2v1H30zM33 46h1v1H33zM37 46h6v1H37zM46 46h1v1H46zM4 47h1v1H4zM10 47h1v1H10zM16 47h1v1H16zM18 47h2v1H18zM21 47h1v1H21zM23 47h1v1H23zM25 47h1v1H25zM28 47h3v1H28zM32 47h2v1H32zM36 47h1v1H36zM42 47h2v1H42zM45 47h1v1H45zM48 47h1v1H48zM4 48h7v1H4zM14 48h1v1H14zM17 48h2v1H17zM20 48h3v1H20zM25 48h1v1H25zM28 48h1v1H28zM34 48h2v1H34zM38 48h1v1H38zM42 48h1v1H42zM46 48h1v1H46z\"/><g shape-rendering=\"geometricPrecision\"><rect x=\"20.55\" y=\"20.55\" width=\"11.9\" height=\"11.9\" rx=\"1.7\" fill=\"#fffdf8\"/><rect x=\"22.05\" y=\"22.05\" width=\"8.9\" height=\"8.9\" rx=\"1.2\" fill=\"currentColor\"/><path fill=\"#fffdf8\" d=\"M23.2 24.15H23.2V29.15L26.5 28.15L29.8 29.15V24.15L26.5 25.05Z\"/><path stroke=\"currentColor\" stroke-width=\"0.28\" stroke-linecap=\"round\" d=\"M26.5 25.05V28.15\"/></g></svg>";

  function mountPassport(footer) {
    if (!footer || footer.querySelector(".footer-qr-card")) return;
    var stage = document.createElement("div");
    stage.className = "footer-stage";
    var card = document.createElement("a");
    card.className = "footer-qr-card";
    card.href = SITE_URL;
    card.rel = "noopener noreferrer";
    card.innerHTML =
      '<span class="footer-qr-plate" aria-hidden="true">' + SITE_QR +
        "<i></i><i></i><i></i><i></i></span>" +
      '<span class="footer-qr-copy">' +
        '<span class="footer-qr-kicker" data-atlas-en="Official address" data-atlas-zh="官方地址">Официальный адрес</span>' +
        '<strong class="footer-qr-title" data-atlas-en="Open on a phone" data-atlas-zh="在手机上打开">Открыть на телефоне</strong>' +
        '<span class="footer-qr-url">clashroalartemon-max.github.io/first-aid-multitool</span>' +
        '<span class="footer-qr-hint" data-atlas-en="Point a camera at the code to open this guide. Check the address in the browser bar." data-atlas-zh="将相机对准二维码，即可打开本手册。请核对浏览器地址栏。">Наведите камеру — откроется этот справочник. Сверьте адрес в строке браузера.</span>' +
      "</span>";
    stage.appendChild(card);
    var cols = footer.querySelector(".footer-cols");
    if (cols) stage.appendChild(cols);
    footer.insertBefore(stage, footer.firstChild);
  }

  function mountParaMark(footer) {
    if (!footer || footer.querySelector(".footer-para-mark")) return;
    var brand = document.createElement("div");
    brand.className = "footer-para-mark";
    brand.setAttribute("role", "group");
    brand.style.cssText = "display:flex;align-items:center;gap:8px;margin:12px 0 4px;max-width:180px;color:inherit";
    brand.innerHTML = '<span style="display:inline-flex;width:52px;height:34px;flex:none" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="52" height="34" viewBox="0 0 300 192" aria-hidden="true" focusable="false"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path stroke="#2459CD" d="M37 121V84a59 59 0 0 1 59-59h11"/><path stroke="#2459CD" d="M51 148V84a45 45 0 0 1 45-45h6"/><path stroke="#2459CD" d="M65 160V84a31 31 0 0 1 31-31h4"/><path stroke="#2459CD" d="M79 163V84a17 17 0 0 1 17-17"/><path stroke="#007D81" d="M107 25 127 45h23M102 39l25 25h23M100 53l15 15v20h35M96 67v47l25 25h29"/><path stroke="#007D81" d="M96 85v51l13 13v13"/></g><circle cx="96" cy="85" r="7" fill="#2459CD"/><g transform="translate(300 0) scale(-1 1)"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path stroke="#007D81" d="M37 121V84a59 59 0 0 1 59-59h11"/><path stroke="#007D81" d="M51 148V84a45 45 0 0 1 45-45h6"/><path stroke="#007D81" d="M65 160V84a31 31 0 0 1 31-31h4"/><path stroke="#007D81" d="M79 163V84a17 17 0 0 1 17-17"/><path stroke="#2459CD" d="M107 25 127 45h23M102 39l25 25h23M100 53l15 15v20h35M96 67v47l25 25h29"/><path stroke="#2459CD" d="M96 85v51l13 13v13"/></g><circle cx="96" cy="85" r="7" fill="#007D81"/></g></svg></span><span data-atlas-en="Para traces" data-atlas-zh="双足迹" style="font-size:.78rem;line-height:1.2;opacity:.82">Пара следов</span>';
    footer.appendChild(brand);
  }

  function buildFooter() {
    var footer = document.querySelector(".site-footer .container");
    if (!footer) return;
    if (footer.querySelector(".footer-extra")) { mountParaMark(footer); return; }
    mountPassport(footer);
    var here = currentFile();
    var row = document.createElement("div");
    row.className = "footer-extra";
    var knowledge = window.PP_KNOWLEDGE_LOCALE;
    var en = ["How to use", "Glossary", "FAQ", "For teachers", "My progress", "Feedback", "About", "Field card", "Device check"];
    var zh = ["使用说明", "术语表", "问答", "教师专区", "我的进度", "反馈", "关于本站", "现场卡片", "设备检查"];
    row.innerHTML = LINKS.map(function (l, i) {
      var on = l.href === here ? ' class="is-here"' : "";
      var locale = knowledge ? ' data-atlas-en="' + en[i] + '" data-atlas-zh="' + zh[i] + '"' : "";
      return '<a href="' + l.href + '"' + on + locale + ">" + l.title + "</a>";
    }).join("");
    var note = footer.querySelector(".footer-note");
    if (note) footer.insertBefore(row, note);
    else footer.appendChild(row);
    mountParaMark(footer);

    if (note && !footer.querySelector(".footer-version")) {
      var v = document.createElement("p");
      v.className = "footer-note footer-version";
      v.style.opacity = ".8";
      v.innerHTML = '<span class="footer-build"></span> · <a href="about.html#versions" class="footer-version-link"></a>';
      footer.appendChild(v);
    }
  }

  // Distinguish the technical web bundle from the handbook's study edition.
  // This version is signed with the same locally cached script, so an old or
  // offline bundle never claims to be the newest server deployment.
  function updateFooterVersion() {
    var version = document.querySelector(".footer-build");
    var link = document.querySelector(".footer-version-link");
    if (!version || !link) return;
    var lang = document.documentElement.getAttribute("lang") || "ru";
    var versionText = (/^zh/i.test(lang) ? "网页技术版本 " : /^en/i.test(lang) ? "Web build " : "Техническая версия сайта ") + WEB_BUILD;
    var linkText = /^zh/i.test(lang) ? "学习版与版本记录" : /^en/i.test(lang) ? "Study edition and version history" : "Редакция справочника и история версий";
    // Avoid feeding the shared language translation observer with identical nodes.
    if (version.textContent !== versionText) version.textContent = versionText;
    if (link.textContent !== linkText) link.textContent = linkText;
  }

  var CONTENT_RU = {};

  function updateLangNote() {
    var main = document.querySelector("main");
    if (!main) return;
    var file = currentFile();
    var en = document.documentElement.getAttribute("lang") === "en";
    var need = en && CONTENT_RU[file];
    var note = main.querySelector(".pp-lang-note");
    if (!need) { if (note) note.remove(); return; }
    if (note) return;
    note = document.createElement("div");
    note.className = "pp-lang-note";
    note.textContent = "Navigation is translated; reference and training materials are in Russian.";
    main.insertBefore(note, main.firstChild);
  }

  function watchLang() {
    updateLangNote();
    updateFooterVersion();
    if (typeof MutationObserver !== "undefined") {
      new MutationObserver(function () { updateLangNote(); updateFooterVersion(); }).observe(document.documentElement, {
        attributes: true, attributeFilter: ["lang"]
      });
    }
  }

  function init() {
    var searchBtn = document.querySelector(".search-jump button");
    if (searchBtn) searchBtn.title = "Поиск по сайту (Ctrl+K)";
    buildFooter();
    if (window.PP_SETTINGS && window.PP_SETTINGS.applyLang) {
      try { window.PP_SETTINGS.applyLang(); } catch (e) {}
    }
    watchLang();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
