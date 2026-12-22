# Протокол проверки веб-версии 2026.12.22.3

22.12.2026 · [Матрица](../../../FINAL_ACCEPTANCE.md) · [Архив исходников](https://github.com/clashroalartemon-max/first-aid-multitool/archive/f21aa854c9d01b3d0911cff9cb19bf70276aace6.zip)

## Идентификация

- Коммит PR #179 — `f21aa854c9d01b3d0911cff9cb19bf70276aace6`. Тестовое слияние GitHub — `d4ebf0b1aaa06044bf842131c8a8cb34e0ad7970`. У обоих дерево Git `fdcbe4a9436aa3859337413ebe2dfe8d396f3a40`.
- SHA-256 файла [release.json](../../../release.json) — `4f9da3af446ad47e27822668e5e33f219e6cc799c6fae95f49203c0dea11f611`.
- Отпечаток ключа выпуска — `22321b5448884ddb5266b817c6d79f1126694645c05192bb1ae6dd11d3520b75`. Для независимой сверки получите отпечаток по доверенному каналу.
- [Сравнение](comparison.json) охватывает подписанный набор #178 и эту версию. Обновлены подсказка и выбор иллюстраций, загрузка банка, защита черновика, клавиатура и переводы. Перечень полей данных позволяет отдельно проверить изменения в ответах и ссылках.

## GitHub Actions

| Запуск на f21aa854 | Охват |
|---|---|
| [Контент](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/51036892278) | Структура, 21 набор и 200 вопросов, паритет решений, реестры, безопасность, локальное хранение, логика пилотов |
| [Chromium](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/51036892398) | Пользовательские маршруты, 3 языка, передача файлов, клавиатура, отказ хранилища, кэш и восстановление |
| [Firefox, WebKit и Edge](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/51036892421) | Два каталога знаний, смена языка и запуск тренажёра |
| [Качество](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/51036892442) | [38 измерений и итог мобильных проверок](quality.txt). Время на локальном сервере CI учитывается отдельно от [мобильной лаборатории](../../../PERFORMANCE_AUDIT.md) |
| [Android](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/51036892363) | Сборка debug для проверки совместимости |

Все пять запусков PR #179 прошли. [Сборка в main](https://github.com/clashroalartemon-max/first-aid-multitool/commit/816f9ba3ee05501922c713cb40c70270ec21524a) имеет то же дерево файлов.

Повторные запуски на `816f9ba3` в main — [контент](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/51038057695), [браузер](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/51038057524), [аудит](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/51038057652), [Android debug](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/51038057576).

## Доступность на трёх языках

[Локальные результаты axe-core 4.14.1](axe-local.json) охватывают 19 страниц × RU/EN/ZH × 390 и 1365 CSS px. Прогон выполнен в Chromium с отключённым Service Worker, уменьшенной анимацией и ожиданием загрузки шрифтов. Проверены теги WCAG 2 A/AA, 2.1 A/AA, 2.2 AA и best-practice. Ни в одном из 114 сочетаний нет автоматических нарушений или горизонтального переполнения. В поле `manual` отмечены незавершённые проверки контраста в 36 сочетаниях и связи заголовков таблиц с данными в шести. Их следует проверить вручную по указанным страницам, языкам и ширинам экрана.

## Лаборатория и обновление

[Журнал локальных проверок](local.txt) · [Холодная загрузка](mobile.jsonl) · [Методика](../../../PERFORMANCE_AUDIT.md)

Локальный прогон использовал Chromium 156.0.8078.79 и Playwright 1.62.1. Для повторения из корня точной ревизии запустите HTTP-сервер командой `python3 -m http.server 4173 --bind 127.0.0.1`. В другом терминале можно выполнить следующие команды. В качестве каталога старой версии нужен отдельный checkout `c373b490`.

```sh
node tools/release.cjs --verify 22321b5448884ddb5266b817c6d79f1126694645c05192bb1ae6dd11d3520b75
node tests/classroom-storage-browser.cjs
node tests/translated-decisions-browser.cjs
node tests/algorithm-reset-browser.cjs
node tests/scenario-startup-cross-browser.cjs
node tests/pwa-signed-upgrade.cjs ../old .
node tests/cold-mobile-lab.cjs
```

**[GitHub Pages](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/51038054683) опубликовал 2026.12.22.3 из `816f9ba3`.** До и после обновления сверены девять файлов по публичному адресу. В сохранённом профиле Chromium кэш 11.0 сменился на 11.1. После перезапуска без сети открылись журнал с исходной оценкой и каталог на английском. Дополнительно на RU/EN/ZH проверены четыре офлайн-маршрута. Запрос отсутствующего ресурса завершился ошибкой, сохранённый журнал остался побайтно прежним.

## Номинация 2

В [каталоге цепочек](https://clashroalartemon-max.github.io/first-aid-multitool/scenarios.html?track=chains) отображаются первые 24 из 400 многоэтапных упражнений. Весь банк образуют 100 одиночных ситуаций, восемь исходных цепочек и 392 составных упражнения. [Регрессия браузера](../../../tests/browser-smoke.cjs) сверяет первую попытку после исправления во всех восьми цепочках. В контрольном режиме до завершения скрыты промежуточные разборы. Отдельно проверены три условных задания и вывод времени. [План пилота](../stage-6-pilot-protocols.md) и [форма отчёта](../pilot-2-report-template.md) предназначены для сбора независимых данных.

## Номинация 5

На [странице поиска](https://clashroalartemon-max.github.io/first-aid-multitool/search.html?q=турникет) с шестью включёнными фильтрами получено 17 совпадений для «турникет», 14 для «tourniquet», 14 для «止血带». Это проверка маршрутов. Точность и длительность поиска участниками фиксируются в [отдельном протоколе](../pilot-5-report-template.md). Для офлайн-пробы используются только предварительно сохранённые материалы.

## Источники

[Журнал 19 уникальных адресов](links.json) получен 22.12.2026 запросами GET с переходом по перенаправлениям из сетевого окружения проверки. Охвачены реестр выпуска, реестр медицинской проверки, девять международных источников и три карточки НПА. Статус 200 зафиксирован у 15 адресов, включая новую страницу ERC и справочную копию 3-ФЗ. Прежние ссылки на эти две страницы вернули 404. Статус HTTP сам по себе не подтверждает юридическую силу, актуальность документа или применимость рекомендаций.

| Адрес | Ответ при итоговом запросе | Что перепроверить |
|---|---|---|
| [Приказ № 220н](https://publication.pravo.gov.ru/document/0001202405310015) | 503 | Доступность из рабочей сети, номер документа и действующая редакция |
| [323-ФЗ](https://publication.pravo.gov.ru/Document/View/0001201111220007) | 503 | Первоначальное опубликование и отдельно применимая редакция |
| [Минздрав](https://minzdrav.gov.ru/special/pervaya-pomosch) | 503 | Наличие пособия нужного года |
| [AHA и Красный Крест](https://cpr.heart.org/en/resuscitation-science/2024-first-aid-guidelines) | 403 | Открытие рекомендаций 2024 года из браузера участника |

Ошибки доступа из данной сети не устанавливают недоступность для всех пользователей. До независимой сверки сохраняется статус `expert_review_required`. В [очереди](../rc-reviewer-crosswalk.md) 751 строка, из них 195 с приоритетом P0. У каждой номинации свой [паспорт фиксации](../pilot-freeze-manifest.md).

## Публичный сайт

[Контрольные суммы, кэш и результаты браузера](public.txt). В таблице приведены снимки экрана на GitHub Pages с шириной окна 1365 CSS px. Для каждой локали использован отдельный профиль.

| Маршрут | Русский | English | 中文 |
|---|---|---|---|
| № 2 · фильтр цепочек | [RU](screens/2-ru.png) | [EN](screens/2-en.png) | [ZH](screens/2-zh.png) |
| № 5 · поиск по теме | [RU](screens/5-ru.png) | [EN](screens/5-en.png) | [ZH](screens/5-zh.png) |
