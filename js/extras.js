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

  // Static QR matrices, error correction M and four modules of quiet zone.
  // Keep the address and its code together. No third-party image request.
  var addresses = [
    {name:"GitHub Pages", url:"https://clashroalartemon-max.github.io/first-aid-multitool/",
     qr:"<svg xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\" focusable=\"false\" viewBox=\"0 0 41 41\" shape-rendering=\"crispEdges\"><rect width=\"41\" height=\"41\" fill=\"#fff\"/><path fill=\"#101a2b\" d=\"M4 4h7v1h-7zM16 4h1v1h-1zM18 4h2v1h-2zM22 4h2v1h-2zM25 4h1v1h-1zM27 4h1v1h-1zM30 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h1v1h-1zM15 5h2v1h-2zM19 5h4v1h-4zM24 5h2v1h-2zM27 5h1v1h-1zM30 5h1v1h-1zM36 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM13 6h2v1h-2zM18 6h2v1h-2zM21 6h2v1h-2zM24 6h1v1h-1zM27 6h2v1h-2zM30 6h1v1h-1zM32 6h3v1h-3zM36 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM14 7h4v1h-4zM22 7h3v1h-3zM26 7h1v1h-1zM30 7h1v1h-1zM32 7h3v1h-3zM36 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM14 8h2v1h-2zM17 8h1v1h-1zM20 8h3v1h-3zM27 8h2v1h-2zM30 8h1v1h-1zM32 8h3v1h-3zM36 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h3v1h-3zM22 9h3v1h-3zM30 9h1v1h-1zM36 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h1v1h-1zM28 10h1v1h-1zM30 10h7v1h-7zM14 11h1v1h-1zM16 11h1v1h-1zM18 11h1v1h-1zM21 11h2v1h-2zM24 11h5v1h-5zM4 12h1v1h-1zM7 12h1v1h-1zM9 12h2v1h-2zM12 12h2v1h-2zM16 12h5v1h-5zM23 12h1v1h-1zM25 12h1v1h-1zM27 12h3v1h-3zM31 12h1v1h-1zM7 13h3v1h-3zM15 13h1v1h-1zM24 13h2v1h-2zM28 13h4v1h-4zM36 13h1v1h-1zM8 14h1v1h-1zM10 14h2v1h-2zM15 14h1v1h-1zM22 14h3v1h-3zM31 14h2v1h-2zM34 14h1v1h-1zM36 14h1v1h-1zM5 15h1v1h-1zM7 15h1v1h-1zM11 15h2v1h-2zM18 15h2v1h-2zM22 15h2v1h-2zM25 15h3v1h-3zM32 15h2v1h-2zM35 15h2v1h-2zM7 16h5v1h-5zM14 16h1v1h-1zM19 16h3v1h-3zM24 16h2v1h-2zM29 16h2v1h-2zM33 16h1v1h-1zM5 17h4v1h-4zM11 17h1v1h-1zM13 17h1v1h-1zM15 17h1v1h-1zM19 17h2v1h-2zM22 17h3v1h-3zM26 17h1v1h-1zM28 17h1v1h-1zM30 17h3v1h-3zM35 17h2v1h-2zM4 18h2v1h-2zM7 18h2v1h-2zM10 18h4v1h-4zM15 18h1v1h-1zM17 18h2v1h-2zM24 18h2v1h-2zM27 18h1v1h-1zM29 18h3v1h-3zM34 18h2v1h-2zM5 19h2v1h-2zM8 19h1v1h-1zM13 19h1v1h-1zM15 19h1v1h-1zM17 19h2v1h-2zM20 19h7v1h-7zM30 19h1v1h-1zM32 19h1v1h-1zM35 19h1v1h-1zM5 20h2v1h-2zM9 20h2v1h-2zM12 20h1v1h-1zM17 20h1v1h-1zM19 20h3v1h-3zM23 20h1v1h-1zM25 20h2v1h-2zM30 20h1v1h-1zM32 20h1v1h-1zM35 20h1v1h-1zM4 21h1v1h-1zM7 21h2v1h-2zM13 21h2v1h-2zM17 21h2v1h-2zM20 21h1v1h-1zM27 21h3v1h-3zM31 21h1v1h-1zM33 21h1v1h-1zM35 21h1v1h-1zM6 22h3v1h-3zM10 22h2v1h-2zM13 22h1v1h-1zM15 22h2v1h-2zM24 22h1v1h-1zM26 22h1v1h-1zM29 22h2v1h-2zM34 22h3v1h-3zM4 23h2v1h-2zM8 23h1v1h-1zM12 23h1v1h-1zM14 23h1v1h-1zM16 23h6v1h-6zM23 23h1v1h-1zM25 23h1v1h-1zM27 23h1v1h-1zM30 23h2v1h-2zM4 24h2v1h-2zM7 24h2v1h-2zM10 24h1v1h-1zM14 24h2v1h-2zM17 24h1v1h-1zM20 24h1v1h-1zM24 24h2v1h-2zM27 24h1v1h-1zM29 24h1v1h-1zM35 24h1v1h-1zM6 25h2v1h-2zM9 25h1v1h-1zM11 25h2v1h-2zM15 25h1v1h-1zM24 25h2v1h-2zM28 25h3v1h-3zM33 25h1v1h-1zM35 25h2v1h-2zM4 26h3v1h-3zM10 26h4v1h-4zM17 26h1v1h-1zM21 26h1v1h-1zM23 26h1v1h-1zM28 26h4v1h-4zM36 26h1v1h-1zM5 27h2v1h-2zM12 27h1v1h-1zM15 27h1v1h-1zM19 27h2v1h-2zM23 27h1v1h-1zM25 27h3v1h-3zM31 27h2v1h-2zM4 28h1v1h-1zM6 28h7v1h-7zM14 28h3v1h-3zM19 28h5v1h-5zM25 28h1v1h-1zM28 28h5v1h-5zM12 29h2v1h-2zM16 29h1v1h-1zM18 29h1v1h-1zM23 29h6v1h-6zM32 29h2v1h-2zM35 29h2v1h-2zM4 30h7v1h-7zM13 30h1v1h-1zM15 30h1v1h-1zM17 30h1v1h-1zM24 30h1v1h-1zM28 30h1v1h-1zM30 30h1v1h-1zM32 30h4v1h-4zM4 31h1v1h-1zM10 31h1v1h-1zM12 31h2v1h-2zM18 31h6v1h-6zM25 31h1v1h-1zM28 31h1v1h-1zM32 31h1v1h-1zM4 32h1v1h-1zM6 32h3v1h-3zM10 32h1v1h-1zM15 32h2v1h-2zM19 32h1v1h-1zM21 32h1v1h-1zM23 32h3v1h-3zM28 32h6v1h-6zM35 32h1v1h-1zM4 33h1v1h-1zM6 33h3v1h-3zM10 33h1v1h-1zM12 33h3v1h-3zM20 33h2v1h-2zM30 33h1v1h-1zM32 33h3v1h-3zM4 34h1v1h-1zM6 34h3v1h-3zM10 34h1v1h-1zM15 34h4v1h-4zM27 34h1v1h-1zM32 34h1v1h-1zM36 34h1v1h-1zM4 35h1v1h-1zM10 35h1v1h-1zM13 35h2v1h-2zM16 35h1v1h-1zM21 35h2v1h-2zM24 35h3v1h-3zM28 35h1v1h-1zM30 35h1v1h-1zM4 36h7v1h-7zM12 36h3v1h-3zM17 36h4v1h-4zM23 36h1v1h-1zM25 36h1v1h-1zM28 36h2v1h-2zM32 36h2v1h-2zM35 36h1v1h-1z\"/></svg>"},
    {name:"Cloud Run", url:"https://first-aid-multitool-106269959007.europe-west1.run.app/",
     qr:"<svg xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\" focusable=\"false\" viewBox=\"0 0 41 41\" shape-rendering=\"crispEdges\"><rect width=\"41\" height=\"41\" fill=\"#fff\"/><path fill=\"#101a2b\" d=\"M4 4h7v1h-7zM12 4h1v1h-1zM14 4h2v1h-2zM18 4h1v1h-1zM23 4h2v1h-2zM27 4h2v1h-2zM30 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM12 5h1v1h-1zM15 5h1v1h-1zM18 5h1v1h-1zM20 5h2v1h-2zM24 5h4v1h-4zM30 5h1v1h-1zM36 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM13 6h1v1h-1zM16 6h2v1h-2zM20 6h1v1h-1zM22 6h3v1h-3zM28 6h1v1h-1zM30 6h1v1h-1zM32 6h3v1h-3zM36 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM16 7h2v1h-2zM19 7h6v1h-6zM26 7h1v1h-1zM28 7h1v1h-1zM30 7h1v1h-1zM32 7h3v1h-3zM36 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM13 8h1v1h-1zM15 8h2v1h-2zM18 8h4v1h-4zM23 8h4v1h-4zM28 8h1v1h-1zM30 8h1v1h-1zM32 8h3v1h-3zM36 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM14 9h2v1h-2zM17 9h1v1h-1zM20 9h1v1h-1zM22 9h2v1h-2zM30 9h1v1h-1zM36 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h1v1h-1zM28 10h1v1h-1zM30 10h7v1h-7zM12 11h2v1h-2zM18 11h1v1h-1zM21 11h1v1h-1zM26 11h1v1h-1zM4 12h1v1h-1zM6 12h2v1h-2zM9 12h3v1h-3zM16 12h1v1h-1zM21 12h3v1h-3zM25 12h1v1h-1zM28 12h1v1h-1zM30 12h1v1h-1zM33 12h1v1h-1zM35 12h2v1h-2zM5 13h3v1h-3zM12 13h1v1h-1zM14 13h2v1h-2zM17 13h2v1h-2zM21 13h5v1h-5zM27 13h1v1h-1zM30 13h2v1h-2zM33 13h4v1h-4zM4 14h1v1h-1zM7 14h5v1h-5zM15 14h1v1h-1zM17 14h1v1h-1zM20 14h1v1h-1zM22 14h1v1h-1zM27 14h2v1h-2zM30 14h4v1h-4zM36 14h1v1h-1zM6 15h1v1h-1zM9 15h1v1h-1zM11 15h2v1h-2zM14 15h2v1h-2zM17 15h2v1h-2zM23 15h2v1h-2zM26 15h2v1h-2zM29 15h1v1h-1zM31 15h1v1h-1zM33 15h1v1h-1zM35 15h2v1h-2zM7 16h6v1h-6zM15 16h2v1h-2zM20 16h2v1h-2zM24 16h1v1h-1zM26 16h1v1h-1zM32 16h2v1h-2zM35 16h1v1h-1zM4 17h2v1h-2zM8 17h1v1h-1zM15 17h2v1h-2zM18 17h3v1h-3zM22 17h2v1h-2zM28 17h2v1h-2zM33 17h3v1h-3zM9 18h4v1h-4zM16 18h2v1h-2zM23 18h2v1h-2zM26 18h1v1h-1zM28 18h1v1h-1zM30 18h1v1h-1zM32 18h2v1h-2zM6 19h2v1h-2zM11 19h1v1h-1zM14 19h2v1h-2zM17 19h1v1h-1zM19 19h1v1h-1zM23 19h1v1h-1zM25 19h2v1h-2zM29 19h3v1h-3zM34 19h1v1h-1zM4 20h2v1h-2zM7 20h1v1h-1zM10 20h1v1h-1zM12 20h1v1h-1zM16 20h1v1h-1zM22 20h1v1h-1zM25 20h6v1h-6zM32 20h1v1h-1zM34 20h1v1h-1zM4 21h1v1h-1zM6 21h1v1h-1zM12 21h1v1h-1zM15 21h1v1h-1zM17 21h4v1h-4zM22 21h1v1h-1zM24 21h1v1h-1zM26 21h5v1h-5zM32 21h2v1h-2zM36 21h1v1h-1zM4 22h2v1h-2zM9 22h3v1h-3zM13 22h3v1h-3zM18 22h2v1h-2zM21 22h2v1h-2zM24 22h3v1h-3zM28 22h2v1h-2zM31 22h2v1h-2zM34 22h1v1h-1zM6 23h1v1h-1zM9 23h1v1h-1zM11 23h1v1h-1zM13 23h4v1h-4zM18 23h1v1h-1zM20 23h2v1h-2zM26 23h1v1h-1zM29 23h1v1h-1zM32 23h1v1h-1zM4 24h1v1h-1zM6 24h2v1h-2zM10 24h1v1h-1zM12 24h2v1h-2zM15 24h1v1h-1zM18 24h5v1h-5zM24 24h3v1h-3zM28 24h2v1h-2zM31 24h1v1h-1zM33 24h3v1h-3zM4 25h2v1h-2zM8 25h1v1h-1zM12 25h1v1h-1zM14 25h5v1h-5zM20 25h1v1h-1zM23 25h2v1h-2zM27 25h1v1h-1zM30 25h2v1h-2zM36 25h1v1h-1zM8 26h1v1h-1zM10 26h2v1h-2zM13 26h2v1h-2zM17 26h1v1h-1zM21 26h2v1h-2zM27 26h5v1h-5zM35 26h2v1h-2zM5 27h1v1h-1zM8 27h1v1h-1zM12 27h1v1h-1zM14 27h2v1h-2zM17 27h1v1h-1zM19 27h1v1h-1zM23 27h2v1h-2zM28 27h3v1h-3zM35 27h2v1h-2zM4 28h1v1h-1zM6 28h1v1h-1zM9 28h3v1h-3zM15 28h1v1h-1zM18 28h1v1h-1zM21 28h1v1h-1zM26 28h1v1h-1zM28 28h6v1h-6zM35 28h2v1h-2zM12 29h1v1h-1zM17 29h5v1h-5zM23 29h1v1h-1zM25 29h1v1h-1zM28 29h1v1h-1zM32 29h2v1h-2zM35 29h1v1h-1zM4 30h7v1h-7zM12 30h5v1h-5zM22 30h3v1h-3zM27 30h2v1h-2zM30 30h1v1h-1zM32 30h1v1h-1zM35 30h1v1h-1zM4 31h1v1h-1zM10 31h1v1h-1zM12 31h4v1h-4zM17 31h1v1h-1zM20 31h1v1h-1zM24 31h5v1h-5zM32 31h3v1h-3zM36 31h1v1h-1zM4 32h1v1h-1zM6 32h3v1h-3zM10 32h1v1h-1zM16 32h4v1h-4zM22 32h11v1h-11zM34 32h3v1h-3zM4 33h1v1h-1zM6 33h3v1h-3zM10 33h1v1h-1zM12 33h1v1h-1zM16 33h2v1h-2zM19 33h3v1h-3zM24 33h1v1h-1zM27 33h1v1h-1zM31 33h1v1h-1zM33 33h1v1h-1zM36 33h1v1h-1zM4 34h1v1h-1zM6 34h3v1h-3zM10 34h1v1h-1zM12 34h1v1h-1zM17 34h3v1h-3zM21 34h1v1h-1zM24 34h3v1h-3zM30 34h2v1h-2zM33 34h2v1h-2zM4 35h1v1h-1zM10 35h1v1h-1zM13 35h3v1h-3zM19 35h5v1h-5zM27 35h3v1h-3zM31 35h3v1h-3zM36 35h1v1h-1zM4 36h7v1h-7zM12 36h4v1h-4zM17 36h1v1h-1zM19 36h5v1h-5zM25 36h3v1h-3zM29 36h2v1h-2zM32 36h3v1h-3z\"/></svg>"}
  ];

  function mountPassport(footer) {
    if (!footer || footer.querySelector(".footer-qr-card")) return;
    var stage = document.createElement("div");
    stage.className = "footer-stage";
    var sites = document.createElement("div");
    sites.className = "footer-sites";
    sites.innerHTML = '<h3 role="heading" aria-level="2" data-atlas-en="Project websites" data-atlas-zh="项目网站">Сайты проекта</h3>' +
      '<p data-atlas-en="Open a link or scan a QR code." data-atlas-zh="点击链接或扫描二维码。">Нажмите на ссылку или отсканируйте QR-код.</p>';
    addresses.forEach(function (item, index) {
      var card = document.createElement("a");
      card.className = "footer-qr-card";
      card.href = item.url;
      card.rel = "noopener noreferrer";
      card.target = "_blank";
      var label = index === 0
        ? '<span class="footer-qr-kicker" data-atlas-en="Main site" data-atlas-zh="主站">Основной сайт</span>'
        : '<span class="footer-qr-kicker" data-atlas-en="Second site" data-atlas-zh="第二站点">Второй сайт</span>';
      card.innerHTML = '<span class="footer-qr-plate" aria-hidden="true">' + item.qr + '</span>' +
        '<span class="footer-qr-copy">' + label +
        '<strong class="footer-qr-title">' + item.name + ' <span aria-hidden="true">↗</span></strong>' +
        '<span class="footer-qr-url"></span></span>';
      card.querySelector(".footer-qr-url").textContent = item.url.slice(8).replace(/\/$/, "");
      sites.appendChild(card);
    });
    stage.appendChild(sites);
    footer.insertBefore(stage, footer.firstChild);
  }

  var SOURCE_COLS = '<div class="footer-cols"><div><h3>О разделе</h3><p style="margin:0">Справочник для сотрудников полиции по оказанию первой помощи. Тексты нормативных правовых актов приведены по официальным публикациям. Сайт не собирает персональные данные и не сохраняет результаты без согласия пользователя.</p></div><div><h3>Разделы</h3><ul><li><a href="npa.html">Нормативные правовые акты</a></li><li><a href="alg.html">Алгоритм первой помощи</a></li><li><a href="method.html">Методичка</a></li><li><a href="tests.html">Проверь себя</a></li><li><a href="scenarios.html">Ситуации</a></li><li><a href="tools.html">Инструменты</a></li></ul></div><div><h3>Официальные источники</h3><ul><li><a href="http://publication.pravo.gov.ru" target="_blank" rel="noopener noreferrer">publication.pravo.gov.ru — официальный интернет-портал правовой информации</a></li><li><a href="http://pravo.gov.ru" target="_blank" rel="noopener noreferrer">pravo.gov.ru — портал правовой информации</a></li><li><a href="https://minzdrav.gov.ru" target="_blank" rel="noopener noreferrer">minzdrav.gov.ru — Минздрав России</a></li><li><a href="https://allfirstaid.ru" target="_blank" rel="noopener noreferrer">allfirstaid.ru — учебные материалы по первой помощи</a></li></ul></div></div>';

  function placeSources(footer) {
    if (!footer) return;
    var cols = footer.querySelector(".footer-cols");
    if (!cols) {
      footer.insertAdjacentHTML("afterbegin", SOURCE_COLS);
      cols = footer.querySelector(".footer-cols");
    }
    var note = footer.querySelector(".footer-note");
    if (cols && note) footer.insertBefore(cols, note);
    else if (cols) footer.appendChild(cols);
  }

  // On small screens the native browser can add its own floating scroll
  // control. Keep the site's button in the header clear of the reading area.
  function dockTopButton() {
    var button = document.getElementById("to-top");
    var bar = document.querySelector(".topbar-inner");
    if (!button || !bar || !window.matchMedia) return;
    var home = document.createComment("to-top");
    button.parentNode.insertBefore(home, button);
    var compact = window.matchMedia("(max-width: 1020px) and (min-height: 521px)");
    function place() {
      if (compact.matches) bar.insertBefore(button, bar.firstChild);
      else home.parentNode.insertBefore(button, home);
    }
    place();
    if (compact.addEventListener) compact.addEventListener("change", place);
    else if (compact.addListener) compact.addListener(place);
  }

  function mountParaMark(footer) {
    if (!footer || footer.querySelector(".footer-para-mark")) return;
    var brand = document.createElement("div");
    brand.className = "footer-para-mark";
    brand.setAttribute("role", "group");
    brand.style.cssText = "display:flex;align-items:center;gap:8px;margin:12px 0 4px;max-width:180px;color:inherit";
    brand.innerHTML = '<span style="display:inline-flex;width:52px;height:34px;flex:none" aria-hidden="true"><svg xmlns="http://www.w3.org/2000/svg" width="52" height="34" viewBox="0 0 300 192" aria-hidden="true" focusable="false"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path stroke="#9a3412" d="M37 121V84a59 59 0 0 1 59-59h11"/><path stroke="#9a3412" d="M51 148V84a45 45 0 0 1 45-45h6"/><path stroke="#9a3412" d="M65 160V84a31 31 0 0 1 31-31h4"/><path stroke="#9a3412" d="M79 163V84a17 17 0 0 1 17-17"/><path stroke="#c2410c" d="M107 25 127 45h23M102 39l25 25h23M100 53l15 15v20h35M96 67v47l25 25h29"/><path stroke="#c2410c" d="M96 85v51l13 13v13"/></g><circle cx="96" cy="85" r="7" fill="#9a3412"/><g transform="translate(300 0) scale(-1 1)"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path stroke="#c2410c" d="M37 121V84a59 59 0 0 1 59-59h11"/><path stroke="#c2410c" d="M51 148V84a45 45 0 0 1 45-45h6"/><path stroke="#c2410c" d="M65 160V84a31 31 0 0 1 31-31h4"/><path stroke="#c2410c" d="M79 163V84a17 17 0 0 1 17-17"/><path stroke="#9a3412" d="M107 25 127 45h23M102 39l25 25h23M100 53l15 15v20h35M96 67v47l25 25h29"/><path stroke="#9a3412" d="M96 85v51l13 13v13"/></g><circle cx="96" cy="85" r="7" fill="#c2410c"/></g></svg></span><span data-atlas-en="Para traces" data-atlas-zh="双足迹" style="font-size:.78rem;line-height:1.2;opacity:.82">Пара следов</span>';
    footer.appendChild(brand);
  }

  function buildFooter() {
    var footer = document.querySelector(".site-footer .container");
    if (!footer) return;
    if (footer.querySelector(".footer-extra")) { placeSources(footer); mountParaMark(footer); return; }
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
    placeSources(footer);
    mountParaMark(footer);

    if (note && !footer.querySelector(".footer-version")) {
      var v = document.createElement("p");
      v.className = "footer-note footer-version";
      v.style.opacity = ".8";
      if (knowledge) {
        v.innerHTML = '<a href="about.html#versions" data-atlas-en="Version information" data-atlas-zh="版本信息">Сведения о версии</a>';
        footer.appendChild(v);
        return;
      }
      v.innerHTML = '<span data-atlas-en="Guide edition 2026.12.5" data-atlas-zh="指南版本 2026.12.5">Издание справочника 2026.12.5</span> · ' +
        '<a href="about.html#versions" data-atlas-en="Version history" data-atlas-zh="版本记录">История версий</a>';
      footer.appendChild(v);
    }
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
    if (typeof MutationObserver !== "undefined") {
      new MutationObserver(updateLangNote).observe(document.documentElement, {
        attributes: true, attributeFilter: ["lang"]
      });
    }
  }

  function init() {
    var searchBtn = document.querySelector(".search-jump button");
    if (searchBtn) searchBtn.title = "Поиск по сайту (Ctrl+K)";
    buildFooter();
    if (!window.PP_KNOWLEDGE_LOCALE) {
      var lang = window.PP ? PP.getLang() : document.documentElement.lang;
      if (lang === "en" || lang === "zh") {
        document.querySelectorAll(".site-footer [data-atlas-" + lang + "]").forEach(function (item) {
          item.textContent = item.getAttribute("data-atlas-" + lang);
        });
      }
    }
    dockTopButton();
    if (window.PP_SETTINGS && window.PP_SETTINGS.applyLang) {
      try { window.PP_SETTINGS.applyLang(); } catch (e) {}
    }
    watchLang();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
