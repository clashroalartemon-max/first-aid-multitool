/* Настройки: тема и язык. Работает на всех страницах. */
(function () {
  "use strict";

  var THEME_KEY = "pp-theme";
  var LANG_KEY = "pp-lang";

  /* Русский -> английский. Интерфейс целиком; правовые и учебные тексты
     остаются на русском (это юридический корпус). */
  var DICT = {
    "Справочник": "Reference",
    "Разделы базы знаний": "Knowledge base sections",
    "Проверка перед занятием": "Check before training",
    "Памятка на одну страницу": "One-page memo",
    "для сотрудников полиции": "for police officers",
    "Пять тестов с разбором: обязанности сотрудника, алгоритм, сердечно-лёгочная реанимация и АНД, кровотечения и травмы, практические решения. По умолчанию не сохраняется; включить сохранение баллов можно в «Моём прогрессе».": "Five tests with explanations: officer duties, the algorithm, CPR and AED, bleeding and injuries, practical decisions. Not stored by default; you can turn on saving points in My progress.",
    "Печать статьи": "Print article",
    "Источники и связанные разделы": "Sources and related sections",
    "4.5 от 11 декабря 2026 года": "4.5 as of 11 December 2026",
    "4.6 от 11 декабря 2026 года": "4.6 as of 11 December 2026",
    "Выпуск 2026.12.5 · 25 декабря 2026 ·": "Release 2026.12.5 · 25 December 2026 ·",
    "Официальный адрес": "Official address",
    "Открыть на телефоне": "Open on a phone",
    "Наведите камеру — откроется этот справочник. Сверьте адрес в строке браузера.": "Point a camera at the code to open this guide. Check the address in the browser bar.",
    "Версия 4.6 · декабрь 2026 ·": "Version 4.6 · December 2026 ·",
    "Полный аудит: фильтры уровней в трёх языках, локализация динамических строк, CSP, ленивая загрузка словарей, права APK, исправление формы опроса": "Full audit: level filters in three languages, localisation of dynamic strings, CSP, lazy loading of dictionaries, APK permissions, survey form fix",
    "Версия 4.5 · декабрь 2026 ·": "Version 4.5 · December 2026 ·",
    "Английская и китайская версии.": "English and Chinese versions.",
    "Переключатель языка переводит интерфейс, учебные материалы и тексты актов. Переводы неофициальные: юридическую силу имеет только русская редакция.": "The language switch translates the interface, training materials and the texts of legal acts. The translations are unofficial; only the Russian edition has legal force.",
    "Китайская версия, синие кнопки, вкладка «Инструменты» на всех страницах, печать тестов по уровню сложности, проверка английского перевода": "Chinese version, blue buttons, the Tools tab on every page, printing tests by difficulty level, review of the English translation",
    "Полная проверка сайта и приложения: двуязычный поиск, локализация форм, офлайн-кэш, плавность и тёмный фон APK": "Full review of the site and app: bilingual search, localisation of forms, offline cache, smooth performance and a dark APK background",
    "Обратная связь на почту, английский интерфейс для всех разделов, оформление поиска в тёмной теме": "Feedback by email, an English interface across all sections, dark-theme search styling",
    "Пять тестов с разбором: обязанности сотрудника, алгоритм, сердечно-лёгочная реанимация и AED, кровотечения и травмы, практические решения. По умолчанию не сохраняется; включить сохранение баллов можно в «Моём прогрессе».": "Five tests with explanations: officer duties, the algorithm, CPR and AED, bleeding and injuries, practical decisions. Not stored by default; you can turn on saving points in My progress.",
    "Пять тестов с автопроверкой и разбором. Включите перемешивание вопросов, чтобы исключить запоминание порядка. По умолчанию результат не сохраняется; включить сохранение баллов можно в «Моём прогрессе».": "Five tests with automatic checking and explanations. Turn on question shuffling to prevent memorising the order. The result is not stored by default; you can turn on saving points in My progress.",
    "Раздатка: тест": "Handout: test",
    "Печать с ответами": "Print with answers",
    "Печать без ответов": "Print without answers",
    "Уровень сложности": "Difficulty level",
    "Все уровни": "All levels",
    "Базовый (1)": "Basic (1)",
    "Средний (2)": "Intermediate (2)",
    "Продвинутый (3)": "Advanced (3)",
    "Вопросы идут от простого к сложному. Вариант «с ответами» добавляет ключ, пояснение к каждому варианту и источник; вариант «без ответов» — только вопросы и варианты для раздатки.": "Questions go from easy to hard. The with answers option adds the key, an explanation for each option and the source; the without answers option gives only questions and options for a handout.",
    "Ситуации: право": "Scenarios: law",
    "Ситуации: безопасность": "Scenarios: safety",
    "Ситуации: реанимация": "Scenarios: CPR",
    "Ситуации: кровотечения": "Scenarios: bleeding",
    "По умолчанию результаты не сохраняются.": "By default results are not stored.",
    "Ответы, пройденные ситуации и введённый текст живут только в открытой вкладке и исчезают при перезагрузке. Если включить сохранение в разделе «Мой прогресс», баллы и достижения останутся в этом браузере. Настройки темы и языка хранятся всегда. На сервер ничего не отправляется.": "Answers, completed scenarios and typed text live only in the open tab and disappear on reload. If you turn on saving in My progress, points and achievements stay in this browser. Theme and language settings are always stored. Nothing is sent to a server.",
    "По умолчанию результат не сохраняется.": "By default the result is not stored.",
    "Ответы и итоговая оценка существуют только в памяти вкладки и исчезают при перезагрузке. Включите сохранение в разделе «Мой прогресс», чтобы баллы и достижения остались в этом браузере. На сервер ничего не отправляется.": "Answers and the final score exist only in the tab's memory and disappear on reload. Turn on saving in My progress to keep points and achievements in this browser. Nothing is sent to a server.",
    "Ход разбора существует только в памяти вкладки. Включите сохранение в «Моём прогрессе», чтобы баллы и достижения остались в этом браузере. Ситуации носят учебный характер и не воспроизводят конкретное происшествие.": "The walkthrough exists only in the tab's memory. Turn on saving in My progress to keep points and achievements in this browser. The scenarios are training material and do not reproduce a specific incident.",
    "По умолчанию результаты не сохраняются.​ Ответы, пройденные ситуации и введённый текст живут только в открытой вкладке и исчезают при перезагрузке. Если включить сохранение в разделе «Мой прогресс», баллы и достижения останутся в этом браузере. Настройки темы и языка хранятся всегда. На сервер ничего не отправляется.": "By default results are not stored. Answers, completed scenarios and typed text live only in the open tab and disappear on reload. If you turn on saving in My progress, points and achievements stay in this browser. Theme and language settings are always stored. Nothing is sent to a server.",
    "<strong>По умолчанию результаты не сохраняются.</strong> Ответы, пройденные ситуации и введённый текст живут только в открытой вкладке и исчезают при перезагрузке. Если включить сохранение в разделе «Мой прогресс», баллы и достижения останутся в этом браузере. Настройки темы и языка хранятся всегда. На сервер ничего не отправляется.": "<strong>By default results are not stored.</strong> Answers, completed scenarios and typed text live only in the open tab and disappear on reload. If you turn on saving in My progress, points and achievements stay in this browser. Theme and language settings are always stored. Nothing is sent to a server.",
    "По умолчанию результаты не сохраняются. Ответы, пройденные ситуации и введённый текст живут только в открытой вкладке и исчезают при перезагрузке. Если включить сохранение в разделе «Мой прогресс», баллы и достижения останутся в этом браузере. Настройки темы и языка хранятся всегда. На сервер ничего не отправляется.": "By default results are not stored. Answers, completed scenarios and typed text live only in the open tab and disappear on reload. If you turn on saving in My progress, points and achievements stay in this browser. Theme and language settings are always stored. Nothing is sent to a server.",
    "практические решения. По умолчанию не сохраняется; включить сохранение баллов можно в «Моём прогрессе».": "practical decisions. Not stored by default; you can turn on saving points in My progress.",
    "По умолчанию результат не сохраняется. Ответы и итоговая оценка существуют только в памяти вкладки и исчезают при перезагрузке. Включите сохранение в разделе «Мой прогресс», чтобы баллы и достижения остались в этом браузере. На сервер ничего не отправляется.": "By default the result is not stored. Answers and the final score exist only in the tab's memory and disappear on reload. Turn on saving in My progress to keep points and achievements in this browser. Nothing is sent to a server.",
    "По умолчанию результат не сохраняется. Ход разбора существует только в памяти вкладки. Включите сохранение в «Моём прогрессе», чтобы баллы и достижения остались в этом браузере. Ситуации носят учебный характер и не воспроизводят конкретное происшествие.": "By default the result is not stored. The walkthrough exists only in the tab's memory. Turn on saving in My progress to keep points and achievements in this browser. The scenarios are training material and do not reproduce a specific incident.",
    "Выбор оценивается по требованиям Порядка № 220н. По умолчанию ход прохождения не сохраняется; сохранение баллов включается в разделе «Мой прогресс».": "The choice is assessed against the requirements of Order No. 220n. By default the walkthrough is not stored; saving points is turned on in My progress.",
    "По умолчанию не сохраняется": "Not stored by default",
    "По умолчанию результат не сохраняется; включить сохранение баллов можно в «Моём прогрессе».": "By default the result is not stored; you can turn on saving points in My progress.",
    "По умолчанию проверка знаний не сохраняется; включить сохранение баллов можно в «Моём прогрессе».": "By default the knowledge check is not stored; you can turn on saving points in My progress.",
    "По умолчанию результат не сохраняется и исчезает при перезагрузке. Включите сохранение в «Моём прогрессе», чтобы баллы остались в этом браузере.": "By default the result is not stored and disappears on reload. Turn on saving in My progress to keep points in this browser.",
    "Банк учебных ситуаций по всему курсу: право и обязанности, безопасность на месте, вызов скорой, кровотечения, реанимация, удушье, травмы, ожоги и переохлаждение, отравления, утопление и судороги. После каждого выбора показывается, что произошло с пострадавшим, дается пояснение и ссылка на норму. Три задачи — цепочки: одно происшествие и 3–5 последовательных решений, где каждый шаг влияет на следующий. Фильтруйте по уровню и теме, сортируйте по сложности.": "A bank of training scenarios across the course: law and duties, scene safety, calling EMS, bleeding, resuscitation, choking, injuries, burns and hypothermia, poisoning, drowning and seizures. After each choice you see what happened to the casualty, an explanation and a link to the rule. Three tasks are chains: one incident and 3–5 consecutive decisions where each step affects the next. Filter by level and topic and sort by difficulty.",
    "Оказание первой помощи допускается, если отсутствует выраженный до начала оказания помощи отказ гражданина или его законного представителя. Если пострадавший в сознании и отказывается, помощь в объеме, противоречащем его воле, не оказывается, но обязанность вызвать скорую медицинскую помощь и оказать психологическую поддержку сохраняется. Документальное оформление отказа Порядком не предусмотрено.": "First aid may be given if the citizen or their legal representative has not clearly refused before it begins. If the casualty is conscious and refuses, aid contrary to their will is not given, but the duty to call EMS and provide psychological support remains. The Procedure does not provide for documenting a refusal.",
    "Ресурс подготовлен к апробации в образовательном процессе. Предусмотрены входной и итоговый тест, фиксация времени решения и числа ошибок, анкета удовлетворённости и протокол занятия. Итоги оформляются отдельным документом и публикуются только после проведения — вымышленных результатов на сайте нет. APK-сборка обновляется отдельно и может отставать от веб-версии; актуальные материалы — на сайте.": "The resource is ready for trial use in education. It includes an entry and a final test, timing of answers and error counts, a satisfaction questionnaire and a lesson record. Results are documented separately and published only after the session — there are no invented results on the site. The APK is updated separately and may lag behind the web version; the current materials are on the site.",
    "Сотрудник полиции обязан оказывать первую помощь лицам, пострадавшим от преступлений, административных правонарушений и несчастных случаев, а также лицам, находящимся в беспомощном состоянии либо в состоянии, опасном для их жизни и здоровья, если специализированная помощь не может быть получена ими своевременно или отсутствует.": "A police officer must give first aid to persons injured by crimes, administrative offences and accidents, and to persons in a helpless condition or a condition dangerous to their life and health, where specialised help cannot be obtained in time or is unavailable.",
    "Нажимайте на пункты. После пункта 3 схема разветвляется по состоянию пострадавшего: есть сознание и дыхание — пункт 5; нет сознания и нет дыхания — пункт 4.1 (сердечно-лёгочная реанимация и АНД); нет сознания, но есть дыхание — пункт 4.2. Появление у пострадавшего признаков жизни при реанимации ведет к пункту 4.2.": "Tap the items. After item 3 the diagram branches by the casualty's condition: conscious and breathing — item 5; unconscious and not breathing — item 4.1 (CPR and AED); unconscious but breathing — item 4.2. If signs of life return during resuscitation, go to item 4.2.",
    "Тексты приведены по официальной редакции актов и сверены с публикациями в справочных правовых системах. Перед применением сверяйте редакцию с актуальной публикацией на официальном интернет-портале правовой информации publication.pravo.gov.ru: ссылки на источник указаны под заголовком каждого документа.": "The texts follow the official edition of the acts and have been checked against publications in legal reference systems. Before use, verify the edition against the current publication on the official legal information portal publication.pravo.gov.ru: source links are given under each document title.",
    "Обязанность действует независимо от замещаемой должности, места нахождения и времени суток (часть 2 статьи 27). После применения физической силы, специальных средств или огнестрельного оружия первая помощь пострадавшему оказывается в обязательном порядке (часть 4 статьи 19).": "The duty applies regardless of rank, location or time of day (Article 27, part 2). After the use of physical force, special means or firearms, first aid to the casualty is mandatory (Article 19, part 4).",
    "При двух и более пострадавших очередность оказания первой помощи определяется исходя из тяжести состояния, при этом приоритет должен отдаваться детям (несовершеннолетним). Собственная безопасность участника оказания помощи — обязательное условие (пункт 4 Порядка).": "With two or more casualties, the order of first aid is based on the severity of their condition, and children (minors) must be given priority. The first aider's own safety is a mandatory condition (item 4 of the Procedure).",
    "Ответы и итоговая оценка существуют только в памяти вкладки и исчезают при перезагрузке. Настройки темы и языка хранятся в браузере; баллы и достижения — только если вы включили сохранение в разделе «Мой прогресс». На сервер ничего не отправляется.": "Answers and the final score exist only in the tab's memory and disappear on reload. Theme and language settings are stored in the browser; points and achievements only if you turn on saving in My progress. Nothing is sent to a server.",
    "Опубликованная версия работает по HTTPS. Формы обратной связи формируют готовое письмо на почту автора (chem.artemon@yandex.ru); данные никуда не отправляются автоматически, отправка происходит только по нажатию пользователя.": "The published version works over HTTPS. Feedback forms prepare an email to the author (chem.artemon@yandex.ru); data is never sent automatically — sending happens only when the user presses the button.",
    "Ресурс не заменяет обучение, не является медицинской рекомендацией и не подменяет нормативные акты. Перед применением в служебной деятельности сверяйте редакцию документов с официальным порталом правовой информации.": "The resource does not replace training, is not medical advice and does not substitute for legal acts. Before use in official duties, verify the edition of the documents against the official legal information portal.",
    "Первая помощь оказывается до оказания медицинской помощи и в соответствии с порядками, утверждаемыми Минздравом России. Порядок включает перечень состояний, перечень мероприятий и последовательность их проведения.": "First aid is given before medical care and in accordance with the procedures approved by the Russian Ministry of Health. The Procedure includes the list of conditions, the list of measures and the sequence in which they are performed.",
    "Они не измеряют давление, не определяют диагноз и не заменяют решение сотрудника. При любом сомнении приоритет — вызов скорой медицинской помощи и собственная безопасность (пункт 4 Порядка № 220н).": "They do not measure blood pressure, do not diagnose and do not replace the officer's decision. In any doubt, priority goes to calling EMS and to your own safety (item 4 of Order No. 220n).",
    "Схема соответствует Приложению № 2 к Порядку оказания первой помощи (приказ Минздрава России от 03.05.2024 № 220н). Нажмите на любой пункт, чтобы прочитать полный текст нормы и технику выполнения.": "The diagram follows Appendix No. 2 to the first aid Procedure (Order of the Russian Ministry of Health No. 220n of 03.05.2024). Tap any item to read the full text of the rule and how to perform it.",
    "Тема и язык интерфейса. Баллы и достижения — только если пользователь сам включил сохранение на странице «Мой прогресс». Отключение удаляет данные. Всё хранится локально и не покидает устройство.": "Interface theme and language. Points and achievements only if the user turns saving on in My progress. Turning it off deletes the data. Everything is stored locally and never leaves the device.",
    "Планы рассчитаны на базовый уровень. Для продвинутой группы добавьте цепочки из раздела «Ситуации» и усложните критерии: время реакции, полнота передачи бригаде, работа с отказом пострадавшего.": "The plans are designed for a basic level. For an advanced group, add chains from the Scenarios section and raise the criteria: reaction time, completeness of handover, handling a refusal.",
    ": адресат, тема и текст уже заполнены, остаётся нажать «Отправить». Если почтовая программа не настроена, воспользуйтесь кнопкой «Скопировать текст» и отправьте письмо любым удобным способом.": ": the recipient, subject and text are already filled in — just press Send. If no mail program is configured, use Copy text and send the email in any convenient way.",
    "Глоссарий и перекрёстные ссылки, вопросы и ответы, материалы преподавателю, обратная связь, прогресс и достижения, таймер и качество в ситуациях, расширенный поиск, печать, офлайн-кэш": "Glossary and cross-references, questions and answers, teaching materials, feedback, progress and achievements, timing and quality in scenarios, advanced search, printing, offline cache",
    "Кнопка «Печать плана» выводит только содержание страницы, без меню и подвала. Кнопка «Печать теста с ключом» формирует отдельный лист с вопросами, вариантами, ответами и источниками.": "The Print plan button outputs only the page content, without the menu and footer. The Print test with key button creates a separate sheet with questions, options, answers and sources.",
    "Подпункты 6.1–6.7 пункта 6 Перечня мероприятий применяются в зависимости от характера повреждения, выявленного при подробном осмотре. Карточки доступны также из схемы.": "Sub-items 6.1–6.7 of item 6 of the List of measures apply depending on the type of injury found in the secondary survey. The cards are also available from the diagram.",
    "Откройте сайт в браузере. Для работы без интернета установите APK на Android или добавьте сайт на главный экран: после первого открытия основные материалы кэшируются.": "Open the site in a browser. To work without the internet, install the APK on Android or add the site to the home screen: after the first visit the main materials are cached.",
    "Метроном, таймер и чек-лист помогают соблюдать порядок и темп, но не заменяют обучение и практическую отработку приемов на тренажере под руководством инструктора.": "The metronome, timer and checklist help keep the sequence and pace but do not replace training and hands-on practice on a manikin under an instructor's supervision.",
    "Откройте статью 12 Федерального закона № 3-ФЗ и статью 31 № 323-ФЗ. Обратите внимание на условия: когда помощь обязательна и чем она отличается от медицинской.": "Open Article 12 of Federal Law No. 3-FZ and Article 31 of Law No. 323-FZ. Note the conditions: when aid is mandatory and how it differs from medical care.",
    "Вспомогательные средства для отработки темпа реанимации, контроля времени жгута и проверки порядка действий. Все они работают в браузере и ничего не сохраняют.": "Auxiliary tools for practising the resuscitation rate, tracking tourniquet time and checking the sequence of actions. All of them run in the browser and store nothing.",
    "После теста сайт предложит статьи и ситуации по темам, где были ошибки. Если включить «Мой прогресс», баллы и достижения сохранятся только на этом устройстве.": "After a test, the site suggests articles and scenarios on the topics where mistakes were made. If My progress is on, points and achievements are stored only on this device.",
    "Полные тексты норм о первой помощи, размещенные внутри сайта, с навигацией по статьям и пунктам. Желтым цветом выделены ключевые нормы для сотрудника полиции.": "Full texts of first aid rules published inside the site, with navigation by articles and clauses. Key rules for police officers are highlighted in yellow.",
    "Темп 110 надавливаний в минуту — середина рекомендуемого диапазона 100–120. После 30 надавливаний метроном делает паузу на два вдоха и начинает цикл заново.": "A rate of 110 compressions per minute is the middle of the recommended 100–120 range. After 30 compressions the metronome pauses for two breaths and starts the cycle again.",
    "APK и офлайн-кэш позволяют работать без сети. Нормативные тексты сопровождаются ссылками на официальные источники; дата актуализации указана в паспорте.": "The APK and the offline cache allow work without a network. Legal texts are accompanied by links to official sources; the update date is given in the passport.",
    "Переключатель EN переводит интерфейс и учебные иллюстрации. Юридические тексты остаются на русском: официальное значение имеет только русская редакция.": "The EN switch translates the interface and training illustrations. The legal texts are translated for convenience; only the Russian edition has official force.",
    "Пять тестов с автопроверкой и разбором. Включите перемешивание вопросов, чтобы исключить запоминание порядка. Результат по умолчанию не сохраняется.": "Five tests with automatic checking and explanations. Turn on question shuffling to prevent memorising the order. Results are not stored by default.",
    "Воспроизводит порядок действий: безопасность → кровотечение → сознание и дыхание → реанимация или устойчивое положение → осмотр → вызов и передача.": "Reproduces the sequence: safety → bleeding → consciousness and breathing → resuscitation or recovery position → survey → calling and handover.",
    "Последовательность мероприятий по Приложению № 2 к приказу № 220н. Отмечайте пункты по ходу работы — прогресс существует только в памяти вкладки.": "The sequence of measures under Appendix No. 2 to Order No. 220n. Tick items as you work — progress exists only in the tab's memory.",
    "Выберите тему и уровень. После каждого выбора сайт показывает последствия, пояснение и пункт нормы. Восемь ситуаций — цепочки из 3–5 решений.": "Choose a topic and level. After each choice the site shows the consequences, an explanation and the rule. Eight scenarios are chains of 3–5 decisions.",
    "Обращение формируется в браузере и отправляется только вами. Кнопка «Отправить на почту» открывает почтовую программу с готовым письмом на": "Your message is composed in the browser and sent only by you. The Send by email button opens your mail program with a prepared email to",
    "Изучение и повторение порядка оказания первой помощи, отработка решений в учебных ситуациях, самопроверка, методическая поддержка занятия": "Studying and revising the first aid sequence, practising decisions in training scenarios, self-checking, methodological support for lessons",
    "Нормативные акты; алгоритм; методичка; тесты; ситуации; инструменты; глоссарий; вопросы и ответы; материалы преподавателю; обратная связь": "Legal acts; algorithm; handbook; tests; scenarios; tools; glossary; questions and answers; teaching materials; feedback",
    "Схема повторяет Приложение № 2 к Порядку № 220н. Включите пошаговый режим и пройдите обе ветки после третьего пункта: с сознанием и без.": "The diagram follows Appendix No. 2 to Order No. 220n. Turn on step-by-step mode and go through both branches after item 3: with and without consciousness.",
    "Быстрый доступ к норме и алгоритму на выезде, разбор последствий каждого решения, автоматическая проверка знаний, готовые планы занятий": "Quick access to the rule and algorithm on a call, an explanation of the consequences of each decision, automatic knowledge checks, ready-made lesson plans",
    "В глоссарии — определения из Порядка № 220н и методички. В статьях термины стали ссылками: нажмите на слово, чтобы открыть карточку.": "The glossary contains definitions from Order No. 220n and the handbook. In the articles the terms are links: tap a word to open its card.",
    "Размещение на статическом хостинге, встраивание ссылкой или iframe в ЭИОС, использование APK для устройств без постоянного интернета": "Hosting on a static site, embedding by link or iframe in a learning system, using the APK on devices without permanent internet",
    "При отсутствии дыхания — вызов скорой, СЛР 30:2, АНД при наличии; при наличии дыхания без сознания — устойчивое боковое положение.": "If there is no breathing — call EMS, CPR 30:2, AED if available; if breathing is present but the casualty is unconscious — recovery position.",
    "Сотрудники органов внутренних дел Российской Федерации названы в части 1 статьи 31 среди лиц, обязанных оказывать первую помощь.": "Employees of the internal affairs bodies of the Russian Federation are named in Article 31(1) among persons obliged to give first aid.",
    "Федеральный закон № 323-ФЗ (ст. 31), Федеральный закон № 3-ФЗ «О полиции» (ст. 12, 14, 19, 27), приказ Минздрава России № 220н": "Federal Law No. 323-FZ (Art. 31), Federal Law No. 3-FZ On the Police (Arts. 12, 14, 19, 27), Order of the Russian Ministry of Health No. 220n",
    "Определены входной и итоговый тест, показатели и анкета; результаты оформляются отдельным документом после проведения занятий": "An entry and a final test, indicators and a questionnaire are defined; results are documented separately after the sessions",
    "Ход разбора существует только в памяти вкладки. Ситуации носят учебный характер и не воспроизводят конкретное происшествие.": "The walkthrough exists only in the tab's memory. The scenarios are training material and do not reproduce a specific incident.",
    "Время отсчитывается от нажатия кнопки и никуда не записывается. При передаче пострадавшего назовите время наложения жгута.": "Time counts from the button press and is not recorded anywhere. When handing over the casualty, state the tourniquet application time.",
    "Зафиксируйте время наложения кровоостанавливающего жгута: эту информацию вы передадите бригаде скорой медицинской помощи.": "Record the time the haemostatic tourniquet was applied: you will pass this information to the EMS team.",
    "Тесты по обязанностям сотрудника полиции, алгоритму первой помощи, сердечно-лёгочной реанимации, кровотечениям и травмам.": "Tests on police officer duties, the first aid algorithm, CPR, bleeding and injuries.",
    "Проверьте раздел «Вопросы и ответы»: там собраны частые ситуации. Если ответа нет — напишите через форму обратной связи.": "Check the Questions and answers section: common situations are collected there. If there is no answer, write through the feedback form.",
    "Ветвление после пункта 3: есть сознание и дыхание / нет сознания, есть дыхание / нет сознания и дыхания. Пошаговый режим": "Branching after item 3: conscious and breathing / unconscious but breathing / unconscious and not breathing. Step-by-step mode",
    "Соотносит состояние с мероприятием: жгут, давящая повязка, СЛР, АНД, устойчивое боковое положение, окклюзионная повязка.": "Matches the condition to the measure: tourniquet, pressure bandage, CPR, AED, recovery position, occlusive dressing.",
    "Учебные статьи по первой помощи, подготовленные по учебным материалам Минздрава России и разъяснениям к Порядку № 220н.": "Training articles on first aid based on Russian Ministry of Health materials and the explanations to Order No. 220n.",
    "63 вопроса трёх типов: один ответ, несколько ответов, ввод текста. Автопроверка, разбор и источник к каждому вопросу.": "63 questions of three types: one answer, several answers, text input. Automatic checking, explanations and a source for each question.",
    "Обучающийся называет обязанность сотрудника полиции, условия оказания помощи и отличие первой помощи от медицинской.": "The learner names the police officer's duty, the conditions for giving aid and the difference between first aid and medical care.",
    "Сотрудники полиции, курсанты и слушатели образовательных организаций, преподаватели; лица, изучающие первую помощь": "Police officers, cadets and students of educational organisations, teachers; anyone studying first aid",
    "Статья 12 ФЗ-3, статья 31 ФЗ-323, пункты 1–3 Порядка № 220н. Разбор понятий «первая помощь» и «медицинская помощь»": "Article 12 of Law No. 3-FZ, Article 31 of Law No. 323-FZ, items 1–3 of Order No. 220n. Analysis of first aid and medical care",
    "Окклюзионная повязка, промывание желудка, охлаждение, термоизоляция, повязки, иммобилизация, помощь при судорогах.": "Occlusive dressing, gastric lavage, cooling, thermal insulation, bandages, immobilisation, help during a seizure.",
    "Проверено наличие наружного кровотечения, при необходимости остановлено прямым давлением, повязкой или жгутом.": "External bleeding checked and, if necessary, stopped with direct pressure, a bandage or a tourniquet.",
    "100 отдельных задач и 8 цепочек из 3–5 последовательных решений с разбором последствий и ссылкой на норму.": "100 standalone tasks and 8 chains of 3–5 consecutive decisions with a review of consequences and a link to the rule.",
    "Скорая вызвана, состояние контролируется, психологическая поддержка оказана, пострадавший передан бригаде.": "EMS called, condition monitored, psychological support given, casualty handed over to the team.",
    "HTML5, CSS3, JavaScript без фреймворков; JSON-данные; SVG-иллюстрации; service worker для офлайн-режима": "HTML5, CSS3, JavaScript without frameworks; JSON data; SVG illustrations; a service worker for offline mode",
    "Новый слой оформления: таймлайн, алгоритм, инструменты, тёмная тема, перевод EN/RU без перезагрузки": "A new design layer: timeline, algorithm, tools, dark theme, EN/RU switching without reload",
    "Проверены сознание и дыхание, при отсутствии сознания восстановлена проходимость дыхательных путей.": "Consciousness and breathing checked; if unconscious, the airway was cleared.",
    ". Запустите локальный сервер или откройте опубликованную версию сайта — инструкция есть в README.": ". Start a local server or open the published version of the site — the instructions are in the README.",
    "Интерактивная схема по Приложению № 2, 17 узлов, 14 карточек состояний 6.1–6.7 и пошаговый режим.": "An interactive diagram based on Appendix No. 2, 17 nodes, 14 state cards 6.1–6.7 and a step-by-step mode.",
    "Более 40 терминов с определениями и ссылками на источники; в статьях термины становятся ссылками.": "More than 40 terms with definitions and source links; in the articles the terms become links.",
    "Обратная связь на почту, английский интерфейс для всех разделов, оформление поиска в тёмной теме": "Feedback by email, English interface for all sections, search styling in the dark theme",
    "Находит пункт Порядка или статью закона по ссылке из разбора и объясняет решение своими словами.": "Finds the clause of the Procedure or the article of the law from the link in the review and explains the decision in their own words.",
    "Жгут — если давление и повязка неэффективны, при обширном повреждении или отрыве конечности.": "Tourniquet — if pressure and a bandage are ineffective, with extensive damage or limb avulsion.",
    "Обязанность, условия оказания, отказ пострадавшего, приоритет детям, крайняя необходимость": "Duty, conditions for giving aid, refusal by the casualty, priority for children, extreme necessity",
    "Статический веб-ресурс (HTML/CSS/JavaScript), онлайн и офлайн; приложение Android (APK)": "A static web resource (HTML/CSS/JavaScript), online and offline; an Android app (APK)",
    "Методичка с техникой выполнения, схемами и перекрёстными ссылками на нормативные акты.": "A handbook with techniques, diagrams and cross-references to legal acts.",
    "Исправлена тёмная тема в шпаргалках, чек-листе и поиске; версии файлов для сброса кэша": "Fixed the dark theme in quick reference cards, the checklist and search; bumped file versions to reset the cache",
    "Шапка без переполнения, удалены технические инструкции со страниц, исправлен текст НПА": "Header without overflow, technical instructions removed from pages, legal text fixed",
    "Выбор оценивается по требованиям Порядка № 220н. Ход прохождения нигде не сохраняется.": "The choice is assessed against the requirements of Order No. 220n. The walkthrough is not stored anywhere.",
    "Угрожающие факторы устранены, надеты перчатки и маска, число пострадавших оценено.": "Threats removed, gloves and a mask on, the number of casualties assessed.",
    "Первая публичная версия: НПА, алгоритм, методичка, тесты, ситуации, инструменты": "First public version: legal acts, algorithm, handbook, tests, scenarios, tools",
    "Три ситуации, включая одну цепочку из 3–5 этапов; разбор альтернативных исходов": "Three scenarios, including one chain of 3–5 stages; a review of alternative outcomes",
    "Две ситуации по 5–6 минут с разбором: по одной на кровотечение и на реанимацию": "Two scenarios of 5–6 minutes with a review: one on bleeding and one on resuscitation",
    "После приступа — проходимость дыхательных путей, устойчивое боковое положение.": "After the seizure — airway patency and the recovery position.",
    "Показать структуру иностранным коллегам; правовые тексты остаются на русском": "Show the structure to foreign colleagues; the legal texts are translated for reference",
    "Открытый, без регистрации и установки; ссылка на опубликованную версию и APK": "Open, no registration or installation; a link to the published version and the APK",
    "publication.pravo.gov.ru — официальный интернет-портал правовой информации": "publication.pravo.gov.ru — the official legal information portal",
    "Формы обращения и предложений, опрос удовлетворённости; письма приходят на": "Feedback and suggestion forms, a satisfaction survey; emails arrive at",
    "Любой современный браузер (десктоп, планшет, телефон); Android 7+ для APK": "Any modern browser (desktop, tablet, phone); Android 7+ for the APK",
    "Полные тексты статей и Порядка № 220н с приложениями, навигация и поиск.": "Full texts of the articles and Order No. 220n with appendices, navigation and search.",
    "Полная схема, карточки 6.1–6.7, отработка обеих веток в пошаговом режиме": "The full diagram, cards 6.1–6.7, practising both branches in step-by-step mode",
    "Голова, шея, грудь, спина, живот и таз, конечности; опрос пострадавшего.": "Head, neck, chest, back, abdomen and pelvis, limbs; interviewing the casualty.",
    "АНД — как только он появился; не прерывать компрессии без необходимости.": "AED — as soon as it is available; do not interrupt compressions unnecessarily.",
    "Звук включается после нажатия кнопки. Громкость регулируется системная.": "Sound starts after pressing the button. Volume is controlled by the system.",
    "Браузер запрещает странице читать локальные JSON-файлы по протоколу": "The browser blocks a page from reading local JSON files over the protocol",
    "Метроном СЛР 110, таймер жгута, чек-лист выезда, быстрые шпаргалки.": "CPR metronome 110, tourniquet timer, dispatch checklist, quick reference.",
    "Если положение невозможно — запрокинуть голову, поднять подбородок.": "If the position is impossible — tilt the head back and lift the chin.",
    "«Первая помощь» — информационный справочник с тренажёром ситуаций": "First Aid — an information reference with a scenario trainer",
    ". Формы ниже открывают готовое письмо в вашей почтовой программе.": ". The forms below open a prepared email in your mail program.",
    "Пункт 3 части 1 статьи 12 Федерального закона № 3-ФЗ «О полиции»": "Article 12(1)(3) of Federal Law No. 3-FZ On the Police",
    "не создаёт учётные записи и не запрашивает персональные данные;": "does not create accounts and does not request personal data;",
    "Единая палитра, сквозной поиск, 108 ситуаций, тесты с разбором": "A single palette, site-wide search, 108 scenarios, tests with explanations",
    "Цели, связь с профессиональной деятельностью, входные вопросы": "Goals, link to professional duties, entry questions",
    "Помощь в приеме препаратов, назначенных лечащим врачом ранее.": "Help with taking medicines previously prescribed by the attending doctor.",
    "Придано и поддерживается оптимальное положение пострадавшего.": "The casualty has been placed and maintained in the optimal position.",
    "Тест с перемешиванием вопросов, разбор ошибок по источникам": "A test with shuffled questions and an error review by source",
    "Схема с ветвлениями, карточки состояний и пошаговый режим.": "A diagram with branches, state cards and step-by-step mode.",
    "Не удерживать, не разжимать зубы, ничего не вливать в рот.": "Do not restrain, do not force the teeth apart, do not pour anything into the mouth.",
    "Слабые темы, глоссарий, повторное решение одной ситуации": "Weak topics, glossary, retaking one scenario",
    "Сообщены состояние, время жгута, выполненные мероприятия": "Condition, tourniquet time and measures performed were reported",
    "Приказ Минздрава России № 220н · с 1 сентября 2024 года": "Order of the Russian Ministry of Health No. 220n · since 1 September 2024",
    "Кровотечение из предплечья: что делать в первые секунды": "Forearm bleeding: what to do in the first seconds",
    "Отказ пострадавшего от помощи (пункт 5 Порядка № 220н).": "Refusal of help by the casualty (item 5 of Order No. 220n).",
    "Баллы и достижения; хранение только по вашему согласию": "Points and achievements; storage only with your consent",
    "не отправляет результаты тестов и ситуаций на сервер;": "does not send test or scenario results to a server;",
    "Убрать опасные предметы, подложить мягкое под голову.": "Remove dangerous objects, place something soft under the head.",
    "не использует сторонние трекеры и рекламные скрипты;": "does not use third-party trackers or advertising scripts;",
    "allfirstaid.ru — учебные материалы по первой помощи": "allfirstaid.ru — first aid training materials",
    "Давящая повязка; повязку не снимать, а подкреплять.": "Pressure bandage; do not remove the bandage, reinforce it.",
    "Пять тестов, разбор каждого ответа и рекомендации.": "Five tests, a review of each answer and recommendations.",
    "— официальный интернет-портал правовой информации.": "— the official legal information portal.",
    "Порядок нарушен, но критическое действие выполнено": "The sequence was broken, but the critical action was performed",
    "Кнопка «Печать» в статье, плане занятия или тесте": "The Print button in an article, lesson plan or test",
    "Цель занятия, порядок работы, критерии оценивания": "Lesson goal, order of work, assessment criteria",
    "Оценена обстановка, угрозы устранены или обойдены": "Scene assessed, threats removed or avoided",
    "108 задач, разбор последствий и цепочки решений.": "108 tasks, review of consequences and decision chains.",
    "Метроном СЛР, таймер жгута, чек-лист, шпаргалки.": "CPR metronome, tourniquet timer, checklist, quick reference.",
    "Термины с определениями и ссылками на источники.": "Terms with definitions and links to sources.",
    "Планы занятий, критерии и печать теста с ключом.": "Lesson plans, criteria and a printable test with an answer key.",
    "Типичные ошибки, что повторить, домашнее задание": "Common mistakes, what to revise, homework",
    "APK для Android или «Добавить на главный экран»": "APK for Android or Add to home screen",
    "— Минздрав России, тексты приказов и порядков.": "— Russian Ministry of Health, texts of orders and procedures.",
    "Рефлексия, домашнее задание, ответы на вопросы": "Reflection, homework, questions and answers",
    "Компрессии 30:2, глубина 5–6 см, темп 100–120.": "Compressions 30:2, depth 5–6 cm, rate 100–120.",
    "Тест из 5–7 вопросов, самопроверка по разбору": "A test of 5–7 questions, self-check against the review",
    "Кнопка с солнцем/луной в правом верхнем углу": "The sun/moon button in the top right corner",
    "Кровотечение остановлено до проверки дыхания": "Bleeding stopped before checking breathing",
    "Контролировать дыхание до прибытия бригады.": "Monitor breathing until the team arrives.",
    "14 статей с техникой выполнения и схемами.": "14 articles with techniques and diagrams.",
    "Убедиться в отсутствии сознания и дыхания.": "Make sure there is no consciousness and no breathing.",
    "Приоритет детям (пункт 8 Порядка № 220н).": "Priority for children (item 8 of Order No. 220n).",
    "pravo.gov.ru — портал правовой информации": "pravo.gov.ru — legal information portal",
    "Время жгута записать и передать бригаде.": "Record the tourniquet time and report it to the team.",
    "Найти раздел, пункт или термин без мыши": "Find a section, clause or term without a mouse",
    "Вызвать скорую, если не сделано ранее.": "Call EMS if not done earlier.",
    "— учебные материалы по первой помощи.": "— first aid training materials.",
    "Действия начаты без оценки обстановки": "Actions started without assessing the scene",
    "Выбрано допустимое, но не оптимальное": "A permissible but not optimal choice was made",
    "Загрузка нормативных правовых актов…": "Loading legal acts…",
    "Соответствует состоянию и условиям": "Matches the condition and circumstances",
    "Ссылка на пункт нормы и объяснение": "A link to the clause and an explanation",
    "Перчатки, прямое давление на рану.": "Gloves, direct pressure on the wound.",
    "Поручить вызов скорой и поиск АНД.": "Delegate calling EMS and finding the AED.",
    "minzdrav.gov.ru — Минздрав России": "minzdrav.gov.ru — Russian Ministry of Health",
    "не передаёт данные третьим лицам.": "does not transfer data to third parties.",
    "Работа вечером и на ярком экране": "Working in the evening and on a bright screen",
    "Помощь по характеру повреждения.": "Help according to the type of injury.",
    "Открыть статью 12 в разделе НПА": "Open Article 12 in the Legal acts section",
    "Открыть статью 31 в разделе НПА": "Open Article 31 in the Legal acts section",
    "Угроза названа, но не устранена": "The threat is named but not removed",
    "Результат нигде не сохраняется.": "The result is not stored anywhere.",
    "Ничего не нужно устанавливать.": "Nothing needs to be installed.",
    "Работа без интернета на выезде": "Working offline on a call",
    "Критическое действие пропущено": "A critical action was missed",
    "Раздел «Ещё» → «Мой прогресс»": "More → My progress",
    "Устойчивое боковое положение.": "Recovery position.",
    "Засечь длительность приступа.": "Time the duration of the seizure.",
    "Выбрано неверное или опасное": "An incorrect or dangerous choice was made",
    "4.3 от 10 декабря 2026 года": "Version 4.3 of 10 December 2026",
    "/ Нормативные правовые акты": "/ Legal acts",
    "Загрузка пошагового режима…": "Loading step-by-step mode…",
    "Лекарственные препараты.": "Medicines.",
    "/ Алгоритм первой помощи": "/ First aid algorithm",
    "раздел «Обратная связь»": "the Feedback section",
    "Сообщена часть сведений": "Part of the information was reported",
    "Загрузка списка тестов…": "Loading the test list…",
    "Организационный момент": "Organisational moment",
    "Приложение № 2, п. 4.1": "Appendix No. 2, item 4.1",
    "Приложение № 2, п. 4.2": "Appendix No. 2, item 4.2",
    "Приложение № 2, п. 6.7": "Appendix No. 2, item 6.7",
    "Объяснение без ссылки": "Explanation without a source",
    "Передача не выполнена": "Handover not completed",
    "Таймер жгута · 02:14": "Tourniquet timer · 02:14",
    "Английский интерфейс": "English interface",
    "Приложение № 2, п. 2": "Appendix No. 2, item 2",
    "Загрузка материалов…": "Loading materials…",
    "Раздатка и конспект": "Handout and summary",
    "Работа над ошибками": "Working on mistakes",
    "Ситуация · Средний": "Scenario · Intermediate",
    "/ Как пользоваться": "/ How to use",
    "Английская версия.": "English version.",
    "Печать без потерь.": "Print without loss.",
    "Приоритет действий": "Priority of actions",
    "Оценка обстановки.": "Scene assessment.",
    "Поиск по методичке": "Search the handbook",
    "Загрузка ситуаций…": "Loading scenarios…",
    "/ Вопросы и ответы": "/ Questions and answers",
    "Учебный материал.": "Training material.",
    "Выбор мероприятия": "Choice of measure",
    "Подробный осмотр.": "Secondary survey.",
    "Вызов и передача.": "Calling and handover.",
    "Смешивать вопросы": "Shuffle questions",
    "Нормативный блок": "Legal block",
    "Выполнено 0 из 9": "Completed 0 of 9",
    "Обзорный осмотр.": "Primary survey.",
    "/ Обратная связь": "/ Feedback",
    "Быстрый переход": "Quick navigation",
    "/ Преподавателю": "/ For teachers",
    "Проверка знаний": "Knowledge check",
    "Обоснования нет": "No justification",
    "Признаки жизни.": "Signs of life.",
    "Положение тела.": "Body position.",
    "Кнопка EN / РУ": "EN / RU button",
    "/ Мой прогресс": "/ My progress",
    "/ Проверь себя": "/ Self-test",
    "/ Инструменты": "/ Tools",
    "Безопасность": "Safety",
    "Тёмная тема": "Dark theme",
    "/ О ресурсе": "/ About the resource",
    "Обоснование": "Justification",
    "Реанимация.": "Resuscitation.",
    "/ Методичка": "/ Handbook",
    "/ Глоссарий": "/ Glossary",
    "Жгут сразу": "Tourniquet immediately",
    "/ Ситуации": "/ Scenarios",
    "Проверка": "Check",
    "Введение": "Introduction",
    "Передача": "Handover",
    "Показать": "Show",
    "Ситуация": "Scenario",
    "/ Поиск": "/ Search",
    "Офлайн": "Offline",
    "10 мин": "10 min",
    "15 мин": "15 min",
    "25 мин": "25 min",
    "— см.": "— see",
    "3 мин": "3 min",
    "9 мин": "9 min",
    "6 мин": "6 min",
    "Тесты": "Tests",
    "2 мин": "2 min",
    "5 мин": "5 min",
    "Итог": "Total",
    "или": "or",
    "НПА": "Legal acts",
    "доврачебная помощь": "pre-medical aid",
    "потерпевший": "victim",
    "приказ 220н": "Order 220n",
    "Порядок оказания первой помощи": "First aid procedure",
    "Приложение № 1": "Appendix No. 1",
    "Приложение № 2": "Appendix No. 2",
    "оценка обстановки": "scene assessment",
    "первичный осмотр": "primary survey",
    "отсутствие сознания": "unconsciousness",
    "остановка дыхания": "respiratory arrest",
    "кровотечение": "bleeding",
    "артериальное кровотечение": "arterial bleeding",
    "массивное кровотечение": "massive bleeding",
    "пальцевое прижатие": "finger pressure",
    "тугая повязка": "tight bandage",
    "кровоостанавливающий жгут": "haemostatic tourniquet",
    "отметка времени": "time mark",
    "тугая тампонада": "tight packing",
    "СЛР": "CPR",
    "реанимация": "resuscitation",
    "надавливания": "compressions",
    "непрямой массаж сердца": "chest compressions",
    "вдохи": "breaths",
    "дыхание рот в рот": "mouth-to-mouth",
    "АНД": "AED",
    "дефибриллятор": "defibrillator",
    "боковое положение": "side position",
    "восстановительное положение": "recovery position",
    "положение тела": "body position",
    "удушье": "choking",
    "попадание инородного тела": "foreign body obstruction",
    "толчки в живот": "abdominal thrusts",
    "термический ожог": "thermal burn",
    "химический ожог": "chemical burn",
    "отморожение": "frostbite",
    "гипотермия": "hypothermia",
    "интоксикация": "intoxication",
    "судороги": "seizure",
    "эпилептический приступ": "epileptic fit",
    "повреждение": "damage",
    "фиксация": "fixation",
    "герметизирующая повязка": "sealing dressing",
    "психологическая помощь": "psychological help",
    "скорая": "ambulance",
    "бригада СМП": "EMS team",
    "передача бригаде": "handover to the team",
    "отказ пострадавшего": "refusal by the casualty",
    "очередность помощи": "order of assistance",
    "Статья 31 Федерального закона № 323-ФЗ": "Article 31 of Federal Law No. 323-FZ",
    "Федеральный закон № 323-ФЗ": "Federal Law No. 323-FZ",
    "Порядок № 220н": "Order No. 220n",
    "Приказ Минздрава России № 220н": "Order of the Russian Ministry of Health No. 220n",
    "Приложение № 1 к Порядку № 220н": "Appendix No. 1 to Order No. 220n",
    "Приложение № 2 к Порядку № 220н": "Appendix No. 2 to Order No. 220n",
    "Пункт 4 Порядка № 220н": "Clause 4 of Order No. 220n",
    "Пункт 2 Порядка № 220н": "Clause 2 of Order No. 220n",
    "Пункт 5 Порядка № 220н": "Clause 5 of Order No. 220n",
    "Пункт 3 Порядка № 220н": "Clause 3 of Order No. 220n",
    "Подпункт 4.1 Порядка № 220н": "Clause 4.1 of Order No. 220n",
    "Подпункт 4.2 Порядка № 220н": "Clause 4.2 of Order No. 220n",
    "Пункт 9 Порядка № 220н": "Clause 9 of Order No. 220n",
    "Подпункт 6.3 Порядка № 220н": "Clause 6.3 of Order No. 220n",
    "Подпункт 6.4 Порядка № 220н": "Clause 6.4 of Order No. 220n",
    "Подпункт 6.2 Порядка № 220н": "Clause 6.2 of Order No. 220n",
    "Подпункт 6.7 Порядка № 220н": "Clause 6.7 of Order No. 220n",
    "Подпункт 6.5 Порядка № 220н": "Clause 6.5 of Order No. 220n",
    "Подпункт 6.6 Порядка № 220н": "Clause 6.6 of Order No. 220n",
    "Подпункт 6.1 Порядка № 220н": "Clause 6.1 of Order No. 220n",
    "Статья 39 УК РФ; статья 2.7 КоАП РФ": "Article 39 of the Criminal Code; Article 2.7 of the Administrative Code",
    "Пункт 8 Порядка № 220н": "Clause 8 of Order No. 220n",
    "Статья 31 ФЗ-323": "Article 31 of Law No. 323-FZ",
    "Правовые основы": "Legal basis",
    "Порядок, пп. 1–10": "Procedure, items 1–10",
    "Полный текст Порядка": "Full text of the Procedure",
    "Алгоритм": "Algorithm",
    "Приложение № 1": "Appendix No. 1",
    "Приложение № 2": "Appendix No. 2",
    "Схема алгоритма": "Algorithm diagram",
    "Осмотр обстановки": "Scene assessment",
    "Пункт 4": "Clause 4",
    "Пункт 5": "Clause 5",
    "Пункт 8": "Clause 8",
    "Алгоритм, пункт 2": "Algorithm, item 2",
    "Алгоритм, пункт 3": "Algorithm, item 3",
    "Алгоритм, пункт 5": "Algorithm, item 5",
    "Устойчивое боковое положение": "Recovery position",
    "СЛР": "CPR",
    "Кровотечения": "Bleeding",
    "Ситуации по теме": "Related scenarios",
    "Остановка кровотечения": "Bleeding control",
    "Жгут: порядок наложения": "Tourniquet: application",
    "Таймер жгута": "Tourniquet timer",
    "Метроном СЛР": "CPR metronome",
    "Техника компрессий": "Compression technique",
    "Метроном 110": "Metronome 110",
    "СЛР и АНД": "CPR and AED",
    "Положение тела": "Body position",
    "Инородное тело": "Foreign body",
    "Ожоги": "Burns",
    "Переохлаждение": "Hypothermia",
    "Отравления": "Poisoning",
    "Утопление": "Drowning",
    "Судороги": "Seizures",
    "Травмы": "Injuries",
    "Травмы груди": "Chest injuries",
    "Психологическая поддержка": "Psychological support",
    "Вызов скорой": "Calling EMS",
    "Передача бригаде": "Handover to the team",
    "Ситуация «Отказ от помощи»": "Scenario: refusal of help",
    "Сколько времени можно держать жгут?": "How long may a tourniquet stay on?",
    "Источник: ": "Source: ",
    "Пункт 2 Порядка № 220н": "Clause 2 of Order No. 220n",
    "Пункт 3 Порядка № 220н": "Clause 3 of Order No. 220n",
    "Пункт 4 Порядка № 220н": "Clause 4 of Order No. 220n",
    "Пункт 5 Порядка № 220н": "Clause 5 of Order No. 220n",
    "Пункт 8 Порядка № 220н": "Clause 8 of Order No. 220n",
    "Как читать.": "How to read.",
    "Определения сокращены до рабочего смысла и не заменяют текст нормативного акта. В каждой карточке указан источник — откройте его, если формулировка важна дословно.": "Definitions are shortened to their working meaning and do not replace the text of the legal act. Each card gives its source — open it if the exact wording matters.",
    "Поиск термина": "Search terms",
    "Например: жгут, СЛР, устойчивое положение": "For example: tourniquet, CPR, recovery position",
    "Показано ": "Showing ",
    " из ": " of ",
    "Помощь, оказываемая пострадавшему до оказания медицинской помощи лицами, обязанными её оказывать по закону или имеющими соответствующую подготовку. Включает оценку обстановки, вызов скорой, мероприятия по перечню состояний и передачу пострадавшего бригаде.": "Aid given to a casualty before medical care by persons obliged by law to provide it or who have the relevant training. It includes scene assessment, calling EMS, measures from the list of conditions and handover of the casualty to the medical team.",
    "Статья 31 Федерального закона № 323-ФЗ": "Article 31 of Federal Law No. 323-FZ",
    "Помощь, оказываемая медицинскими работниками и медицинскими организациями. Первая помощь оказывается до неё и не заменяет её: после прибытия бригады пострадавший передаётся медицинским работникам.": "Care provided by medical professionals and medical organisations. First aid is given before it and does not replace it: once the team arrives, the casualty is handed over to medical staff.",
    "Федеральный закон № 323-ФЗ": "Federal Law No. 323-FZ",
    "Лицо, которому причинён вред здоровью либо которое находится в беспомощном состоянии или состоянии, опасном для жизни и здоровья. В Порядке № 220н термин используется для лица, которому оказывается первая помощь.": "A person who has suffered harm to health or who is in a helpless condition or a condition dangerous to life and health. In Order No. 220n the term refers to the person receiving first aid.",
    "Порядок № 220н": "Order No. 220n",
    "Порядок оказания первой помощи, утверждённый приказом Минздрава России № 220н и применяемый с 1 сентября 2024 года. Содержит перечень состояний, перечень мероприятий и последовательность их выполнения.": "The first aid procedure approved by Order of the Russian Ministry of Health No. 220n and in force since 1 September 2024. It contains the list of conditions, the list of measures and the sequence in which they are performed.",
    "Приказ Минздрава России № 220н": "Order of the Russian Ministry of Health No. 220n",
    "Восемь состояний, при которых оказывается первая помощь: отсутствие сознания; остановка дыхания и кровообращения; наружное кровотечение; инородные тела верхних дыхательных путей; травмы; ожоги и воздействие высоких температур; отморожение и воздействие низких температур; отравления.": "Eight conditions in which first aid is provided: absence of consciousness; respiratory and cardiac arrest; external bleeding; foreign bodies in the upper airway; injuries; burns and exposure to high temperatures; frostbite and exposure to low temperatures; poisoning.",
    "Приложение № 1 к Порядку № 220н": "Appendix No. 1 to Order No. 220n",
    "Перечень действий, которые выполняются при оказании первой помощи, с последовательностью и особенностями применения. На его основе построена интерактивная схема сайта.": "The list of actions performed when giving first aid, with their sequence and the specifics of application. The interactive diagram on this site is built on it.",
    "Приложение № 2 к Порядку № 220н": "Appendix No. 2 to Order No. 220n",
    "Обязательное условие начала любых действий: оценка обстановки, устранение или обход угроз (движение транспорта, огонь, электричество, агрессивные лица), использование перчаток и подручных средств защиты.": "A mandatory condition before any action: scene assessment, removing or avoiding threats (traffic, fire, electricity, aggressive persons), and the use of gloves and improvised protective equipment.",
    "Быстрый осмотр пострадавшего для выявления угрожающих жизни состояний, прежде всего наружного кровотечения, которое останавливается в первую очередь.": "A quick examination of the casualty to identify life-threatening conditions, above all external bleeding, which is stopped first.",
    "Осмотр пострадавшего после устранения непосредственной угрозы жизни: уточнение повреждений, оценка состояния, опрос и подготовка к мероприятиям по характеру повреждения.": "Examination of the casualty after the immediate threat to life has been removed: clarifying injuries, assessing the condition, interviewing and preparing for measures according to the type of injury.",
    "Сознание и дыхание. Проверяются после остановки кровотечения: наличие сознания, реакция на обращение, нормальное дыхание. При их отсутствии начинается сердечно-лёгочная реанимация.": "Consciousness and breathing. They are checked after bleeding is stopped: presence of consciousness, response to speech and normal breathing. If they are absent, cardiopulmonary resuscitation begins.",
    "Способность пострадавшего воспринимать обращённую речь и реагировать на неё. Отсутствие сознания при сохранённом дыхании требует перевода в устойчивое боковое положение и контроля дыхания.": "The casualty's ability to perceive and respond to speech addressed to them. Absence of consciousness with breathing preserved requires the recovery position and monitoring of breathing.",
    "Оценивается по наличию и нормальности дыхательных движений. Редкое, шумное или судорожное дыхание не считается нормальным; при его отсутствии показана реанимация.": "Assessed by the presence and normality of respiratory movements. Rare, noisy or gasping breathing is not considered normal; if breathing is absent, resuscitation is indicated.",
    "Истечение крови из раны или естественного отверстия. Останавливается до проверки сознания и дыхания, поскольку продолжается потеря крови.": "Blood flowing from a wound or a natural opening. It is stopped before consciousness and breathing are checked, because blood loss continues.",
    "Сильное кровотечение, угрожающее жизни в считаные минуты. Требует немедленного прямого давления, а при его неэффективности — наложения жгута.": "Severe bleeding that threatens life within minutes. It requires immediate direct pressure and, if that fails, the application of a tourniquet.",
    "Прижатие кровоточащего сосуда в ране или рядом с ней для временной остановки кровотечения. Первый и основной способ при наружном кровотечении.": "Compressing the bleeding vessel in or near the wound to stop bleeding temporarily. The first and main method for external bleeding.",
    "Повязка, создающая давление на рану и останавливающая кровотечение. Накладывается поверх стерильной салфетки; при промокании не снимается, а дополняется новым слоем.": "A bandage that presses on the wound and stops the bleeding. It is applied over a sterile dressing; if it soaks through, it is not removed but covered with a new layer.",
    "Средство остановки артериального кровотечения при неэффективности прямого давления. Накладывается выше раны, время наложения фиксируется и сообщается медицинским работникам.": "A means of stopping arterial bleeding when direct pressure is ineffective. It is applied above the wound, and the application time is recorded and reported to medical staff.",
    "Сведения о времени наложения жгута, которые указываются на видном месте и передаются бригаде скорой помощи. Контроль времени обязателен; конкретные предельные сроки определяются условиями и методическими рекомендациями.": "The tourniquet application time, marked in a visible place and reported to the EMS team. Tracking the time is mandatory; the specific limits depend on conditions and methodological guidance.",
    "Плотное заполнение раны перевязочным материалом для остановки кровотечения в местах, где давление или жгут недостаточны (например, в области шеи или подмышки).": "Firmly packing the wound with dressing material to stop bleeding where pressure or a tourniquet is insufficient (for example at the neck or in the armpit).",
    "Комплекс мер при отсутствии сознания и дыхания: компрессии грудной клетки и искусственное дыхание в соотношении 30:2, с использованием АНД, как только он доступен.": "A set of measures for absence of consciousness and breathing: chest compressions and rescue breaths in a 30:2 ratio, with the AED used as soon as it is available.",
    "Подпункт 4.1 Порядка № 220н": "Clause 4.1 of Order No. 220n",
    "Ритмичные надавливания на грудную клетку с частотой 100–120 в минуту и глубиной около 5–6 см. Основа реанимации; прерывания должны быть минимальными.": "Rhythmic compressions of the chest at 100–120 per minute and a depth of about 5–6 cm. The basis of resuscitation; interruptions should be minimal.",
    "Два вдувания воздуха в дыхательные пути пострадавшего после 30 компрессий. Выполняется при отсутствии самостоятельного дыхания; при отказе от вдохов допускается только непрерывная компрессия.": "Rescue breaths given after 30 chest compressions as part of a 30:2 cycle, where the rescuer is trained and able to do so.",
    "Прибор, который анализирует ритм сердца и подаёт разряд при фибрилляции желудочков. Применяется как можно раньше при остановке кровообращения, с соблюдением голосовых подсказок и мер безопасности.": "A device that analyses the heart rhythm and delivers a shock in ventricular fibrillation. Used as early as possible in cardiac arrest, following the voice prompts and safety precautions.",
    "Положение на боку с согнутой ногой и запрокинутой головой, обеспечивающее проходимость дыхательных путей. Применяется при отсутствии сознания, но сохранённом дыхании.": "A position on the side used when the casualty is unconscious but breathing, to keep the airway open and allow fluids to drain.",
    "Подпункт 4.2 Порядка № 220н": "Clause 4.2 of Order No. 220n",
    "Положение, облегчающее состояние пострадавшего при конкретном повреждении: например, полусидя при затруднении дыхания, на боку при рвоте, с приподнятыми ногами при признаках шока.": "A body position chosen according to the condition and injury, for example the recovery position, a half-sitting position or lying with the legs raised.",
    "Предмет, перекрывающий дыхательные пути. При сохранённом кашле помощь не форсируется; при удушье выполняются удары в межлопаточную область и толчки в живот (для детей и беременных — в грудь).": "An object blocking the upper airway. If the casualty can cough, encourage coughing; if not, back blows and abdominal thrusts are used.",
    "Способ удаления инородного тела у пострадавшего в сознании: резкие толчки кулаком в живот под рёбрами. У детей младшего возраста и беременных применяются толчки в грудь.": "Abdominal thrusts used for a conscious casualty with a complete airway obstruction, after back blows.",
    "Повреждение тканей высокой температурой, излучением или химическим веществом. Помощь: прекратить воздействие, охладить, накрыть чистой сухой повязкой, не вскрывать пузыри.": "Damage from high temperature, chemicals or electricity. Requires cooling, covering the burn area and preventing hypothermia.",
    "Общее охлаждение организма или отморожение участков тела. Помощь: укрыть, убрать мокрую одежду, согревать, при сознании дать тёплое питьё, не растирать поражённые участки.": "General cooling of the body. Requires removing from the cold, removing wet clothes, insulating and warming gradually.",
    "Поступление в организм токсичного вещества. Помощь: прекратить поступление, обеспечить доступ воздуха, при сохранении сознания — промывание желудка по показаниям, сохранить упаковку вещества для врачей.": "Poisoning through inhalation, ingestion or skin contact. Requires removing the casualty from the source, ensuring safety and calling EMS.",
    "Состояние после погружения в воду. Помощь начинается с извлечения из воды и оценки дыхания; при отсутствии дыхания — реанимация, при сохранённом — устойчивое боковое положение и согревание.": "Submersion in water causing respiratory problems. Requires removing from the water with personal safety, checking breathing and starting resuscitation if needed.",
    "Непроизвольные сокращения мышц с потерей сознания. Помощь: обеспечить безопасность, не удерживать, не вставлять предметы в рот, после приступа — устойчивое боковое положение и контроль дыхания.": "A seizure. Requires protecting the casualty from injury, not restraining them and not putting anything in the mouth, then checking breathing.",
    "Нарушение целостности тканей или органов в результате внешнего воздействия. Помощь зависит от вида: остановка кровотечения, иммобилизация, окклюзионная повязка при ранении груди.": "Damage to tissues or organs. Requires assessing bleeding, immobilising and supporting the casualty.",
    "Обездвиживание повреждённой части тела с помощью шины или подручных средств. Выполняется при переломах и вывихах до перемещения пострадавшего.": "Fixing an injured part of the body in place to prevent further damage during movement and handover.",
    "Повязка, закрывающая рану грудной клетки герметично, чтобы воздух не поступал в плевральную полость. Накладывается при открытом ранении груди.": "A sealed dressing applied to a chest wound to prevent air from entering the chest cavity.",
    "Спокойное общение с пострадавшим, объяснение действий, поддержание контакта и уверенности. Входит в перечень мероприятий и выполняется на протяжении всей помощи.": "Calm communication with the casualty: simple words, explanation of what is happening, without frightening details.",
    "Медицинская служба, вызываемая по номеру 112 или 103. Вызов выполняется как можно раньше, с указанием места, состояния пострадавшего и выполненных мероприятий.": "Medical assistance called to the scene. First aid ends with handover to the EMS team.",
    "Сообщение прибывшим медицинским работникам сведений о состоянии, времени наложения жгута, выполненных мероприятиях и изменении состояния. Завершает оказание первой помощи.": "Transferring the casualty to the EMS team with information about what was done, the time of tourniquet application and changes in condition.",
    "Правовое основание причинения вреда для устранения опасности, угрожающей жизни и здоровью, если она не могла быть устранена иными средствами. Применяется при оценке действий сотрудника.": "A legal concept under which harm caused to protect a person or property is not an offence if it could not have been avoided otherwise.",
    "Выраженное до начала помощи волеизъявление пострадавшего или его законного представителя. Помощь вопреки воле не оказывается, но обязанность вызвать скорую и оказать психологическую поддержку сохраняется.": "A refusal of help expressed before it begins. Help contrary to the person's will is not given, but calling EMS and psychological support remain.",
    "При двух и более пострадавших очередность определяется тяжестью состояния, но приоритет отдаётся детям (несовершеннолетним).": "With several casualties, priority is given to children where the severity of the condition is otherwise equal.",
    "Медицинская помощь, оказываемая профильными специалистами с использованием специального оборудования. Первая помощь оказывается до её получения и не подменяет её.": "Care provided by specialised medical teams after the casualty is evacuated.",
    "Задайте вопрос через форму обратной связи или посмотрите глоссарий: возможно, дело в термине.": "Ask your question through the feedback form or check the glossary: perhaps it is a matter of terminology.",
    "Да. Пункт 3 части 1 статьи 12 Федерального закона № 3-ФЗ «О полиции» обязывает оказывать первую помощь лицам, пострадавшим от преступлений, административных правонарушений и несчастных случаев, а также лицам в беспомощном или опасном для жизни состоянии, если специализированная помощь не может быть получена своевременно или отсутствует.": "Yes. Part 3 of Article 12(1) of Federal Law No. 3-FZ «On the Police» obliges officers to give first aid to persons injured by crimes, administrative offences and accidents, and to persons in a helpless or life-threatening condition, where specialised help cannot be obtained in time or is unavailable.",
    "Обязанность не зависит от должности, места и времени суток. После применения физической силы, специальных средств или оружия первая помощь оказывается в обязательном порядке.": "The duty does not depend on rank, place or time of day. After the use of physical force, special means or firearms, first aid is mandatory.",
    "Первая помощь оказывается до медицинской лицами, обязанными её оказывать, и включает ограниченный перечень мероприятий: оценка обстановки, вызов скорой, остановка кровотечения, реанимация, помощь при других состояниях, передача бригаде. Медицинскую помощь оказывают медицинские работники.": "First aid is given before medical care by persons obliged by law to provide it and covers a limited list of measures: scene assessment, calling EMS, stopping bleeding, resuscitation, help with other conditions and handover to the medical team. Medical care is provided by medical professionals.",
    "Начинайте с прямого давления на рану и давящей повязки. При артериальном кровотечении, которое не останавливается, используйте импровизированный жгут из подручных средств, но помните о риске недостаточного сдавления и повреждения тканей. Решение зависит от характера кровотечения и доступных средств.": "Start with direct pressure on the wound and a pressure bandage. For arterial bleeding that does not stop, use an improvised tourniquet from available materials, but be aware of the risk of insufficient compression and tissue damage. The decision depends on the nature of the bleeding and the means available.",
    "Продолжайте компрессии грудной клетки с частотой 100–120 в минуту и минимальными перерывами, при возможности выполняйте искусственное дыхание 30:2. АНД применяется, как только он оказался доступен.": "Continue chest compressions at 100–120 per minute with minimal interruptions and, where possible, give rescue breaths in a 30:2 cycle. The AED is applied as soon as one becomes available.",
    "Нет. Все разделы открываются в браузере без учётной записи. Для работы без интернета можно установить APK-файл на устройство Android или добавить сайт на главный экран — после первого открытия основные материалы доступны офлайн.": "No. Every section opens in a browser without an account. For offline use you can install the APK on an Android device or add the site to the home screen — after the first visit the main materials are available offline.",
    "По умолчанию нет: результаты живут только в открытой вкладке и исчезают при перезагрузке. Исключение — необязательный режим «Мой прогресс»: если вы сами включите сохранение, баллы и достижения будут храниться только в этом браузере и никуда не отправляться.": "Not by default: results live only in the open tab and disappear on reload. The exception is the optional My progress mode: if you turn saving on yourself, points and achievements are stored only in this browser and are never sent anywhere.",
    "Основной документ — Порядок оказания первой помощи, утверждённый приказом Минздрава России № 220н и действующий с 1 сентября 2024 года. Тексты статей приведены по официальным публикациям, дата актуализации указана на странице «О ресурсе». Перед применением в служебной деятельности сверяйте редакцию с официальным порталом правовой информации.": "The main document is the Procedure for first aid approved by Order of the Russian Ministry of Health No. 220n, in force since 1 September 2024. Article texts follow official publications; the update date is shown on the About the resource page. Before using this in official duties, check the edition against the official legal information portal.",
    "Да, интерфейс и учебные иллюстрации переключаются на английский кнопкой EN в верхней панели. Юридические тексты остаются на русском языке: официальное значение имеет только русская редакция.": "Yes, the interface and training illustrations switch to English with the EN button in the top bar. The legal texts remain in Russian: only the Russian version has official force.",
    "Выраженный до начала помощи отказ учитывается: помощь в объёме, противоречащем воле человека, не оказывается. При этом обязанность вызвать скорую медицинскую помощь и оказать психологическую поддержку сохраняется. Документальное оформление отказа Порядком не предусмотрено.": "A refusal expressed before help begins is taken into account: help contrary to the person's will is not given. The duty to call EMS and provide psychological support remains. The Procedure does not provide for documenting a refusal.",
    "Главное требование Порядка — зафиксировать время наложения жгута, указать его на видном месте и сообщить бригаде скорой помощи. Конкретные предельные сроки зависят от условий, времени года и методических рекомендаций, поэтому ориентируйтесь на контроль времени и максимально быструю эвакуацию. В разделе «Инструменты» есть таймер жгута.": "The main requirement of the Procedure is to record the tourniquet application time, mark it visibly and tell the EMS team. Specific time limits depend on conditions, season and methodological guidance, so aim to track the time and evacuate as quickly as possible. The Tools section has a tourniquet timer.",
    "Очерёдность определяется тяжестью состояния, но при прочих равных приоритет отдаётся детям (несовершеннолетним). Собственная безопасность участника оказания помощи остаётся обязательным условием.": "Priority is set by the severity of the condition, but all else being equal children (minors) come first. The first aider's own safety remains a mandatory condition.",
    "Тест проверяет знание норм и последовательности, а ситуация моделирует выезд: нужно выбрать действие, увидеть его последствия и получить разбор со ссылкой на источник. Восемь ситуаций построены как цепочки из 3–5 последовательных решений.": "A test checks knowledge of the rules and the sequence, while a scenario simulates a call: you choose an action, see its consequences and get a review with a link to the source. Eight scenarios are built as chains of 3–5 consecutive decisions.",
    "Да. В разделе «Преподавателю» есть планы занятий на 45 и 90 минут, контрольные точки, критерии оценивания и печать теста с ключом. Материалы можно выводить на экран, печатать и раздавать.": "Yes. The For teachers section has lesson plans for 45 and 90 minutes, checkpoints, assessment criteria and a printable test with an answer key. Materials can be shown on screen, printed and handed out.",
    "На странице «Обратная связь» есть формы для сообщения об ошибке и предложения. Сообщение можно отправить в публичный канал обсуждения — оно будет видно разработчику. Укажите раздел, версию и ожидаемое поведение: так ошибку быстрее воспроизвести.": "The Feedback page has forms for reporting an error and for suggestions. The message goes by email to the author, who sees it directly. Mention the section, the version and the expected behaviour so the issue can be reproduced faster.",
    "Первая помощь": "First aid",
    "Медицинская помощь": "Medical care",
    "Пострадавший": "Casualty",
    "Порядок № 220н": "Order No. 220n",
    "Перечень состояний": "List of conditions",
    "Перечень мероприятий": "List of measures",
    "Безопасность участника оказания помощи": "Safety of the first aider",
    "Обзорный осмотр": "Primary survey",
    "Подробный осмотр": "Secondary survey",
    "Признаки жизни": "Signs of life",
    "Сознание": "Consciousness",
    "Дыхание": "Breathing",
    "Наружное кровотечение": "External bleeding",
    "Критическое кровотечение": "Critical bleeding",
    "Прямое давление": "Direct pressure",
    "Давящая повязка": "Pressure bandage",
    "Жгут": "Tourniquet",
    "Время наложения жгута": "Tourniquet application time",
    "Тампонада раны": "Wound packing",
    "Сердечно-лёгочная реанимация (СЛР)": "Cardiopulmonary resuscitation (CPR)",
    "Компрессия грудной клетки": "Chest compressions",
    "Искусственное дыхание": "Rescue breaths",
    "Автоматический наружный дефибриллятор (АНД)": "Automated external defibrillator (AED)",
    "Устойчивое боковое положение": "Recovery position",
    "Оптимальное положение тела": "Optimal body position",
    "Инородное тело верхних дыхательных путей": "Airway foreign body",
    "Приём Геймлиха": "Heimlich manoeuvre",
    "Ожог": "Burn",
    "Переохлаждение": "Hypothermia",
    "Отравление": "Poisoning",
    "Утопление": "Drowning",
    "Судорожный приступ": "Seizure",
    "Травма": "Injury",
    "Иммобилизация": "Immobilisation",
    "Окклюзионная повязка": "Occlusive dressing",
    "Психологическая поддержка": "Psychological support",
    "Скорая медицинская помощь": "Emergency medical services (EMS)",
    "Передача пострадавшего": "Handover of the casualty",
    "Крайняя необходимость": "Extreme necessity",
    "Отказ от помощи": "Refusal of help",
    "Приоритет детям": "Priority for children",
    "Специализированная медицинская помощь": "Specialised medical care",
    "доврачебная помощь": "pre-medical aid",
    "дефибриллятор": "defibrillator",
    "оценка обстановки": "scene assessment",
    "отметка времени": "time mark",
    "тугая повязка": "tight bandage",
    "остановка дыхания": "respiratory arrest",
    "надавливания": "compressions",
    "пункт 4": "clause 4",
    "Нужно ли регистрироваться или устанавливать приложение?": "Do I need to register or install an app?",
    "Сохраняются ли результаты тестов и пройденные ситуации?": "Are test results and completed scenarios saved?",
    "Насколько актуальны нормативные тексты?": "How current are the legal texts?",
    "Есть ли английская версия?": "Is there an English version?",
    "Обязан ли сотрудник полиции оказывать первую помощь?": "Is a police officer obliged to give first aid?",
    "Что делать, если пострадавший отказывается от помощи?": "What if the casualty refuses help?",
    "Чем первая помощь отличается от медицинской?": "How does first aid differ from medical care?",
    "Сколько времени можно держать жгут?": "How long may a tourniquet stay on?",
    "Что делать, если жгута нет?": "What if there is no tourniquet?",
    "Что делать, если нет автоматического дефибриллятора?": "What if there is no AED?",
    "Как учитывается приоритет детей при нескольких пострадавших?": "How is priority for children handled with several casualties?",
    "Чем ситуации отличаются от тестов?": "How do scenarios differ from tests?",
    "Можно ли использовать материалы на занятии?": "May the materials be used in class?",
    "Как сообщить об ошибке или предложить материал?": "How do I report an error or suggest material?",
    "О сайте": "About the site",
    "Правовые вопросы": "Legal questions",
    "Практика": "Practice",
    "Для преподавателя": "For teachers",
    "Найдено: ": "Found: ",
    "По запросу ничего не найдено. Попробуйте другое слово или задайте вопрос на странице обратной связи.": "Nothing found. Try another word or ask your question on the feedback page.",
    "Раскрыть все": "Expand all",
    "Свернуть все": "Collapse all",
    "Правовые основы и обязанности сотрудника": "Legal basis and officer duties",
    "Что такое первая помощь по закону": "First aid as defined by law",
    "Обязанность сотрудника полиции": "The duty of a police officer",
    "Справочник для сотрудников полиции по оказанию первой помощи. Тексты нормативных правовых актов приведены по официальным публикациям. Сайт не собирает персональные данные и не сохраняет результаты работы без согласия пользователя.": "A first aid reference for police officers. Texts of legal acts follow official publications. The site does not collect personal data and does not store results without the user's consent.",
    "Печать статьи": "Print article",
    "Печать плана": "Print plan",
    "Печать": "Print",
    "Результаты не сохраняются.": "Results are not stored.",
    "Ответы, пройденные ситуации и введённый текст живут только в открытой вкладке и исчезают при перезагрузке. Настройки темы и языка хранятся в браузере; баллы и достижения — только если вы сами включите сохранение в разделе «Мой прогресс». На сервер ничего не отправляется.": "Answers, completed scenarios and typed text live only in the open tab and disappear on reload. Theme and language settings are stored in the browser; points and achievements only if you turn saving on in My progress. Nothing is sent to a server.",
    "Глоссарий и перекрёстные ссылки": "Glossary and cross-references",
    "Более 40 терминов с определениями. В методичке слова стали ссылками: одно нажатие открывает карточку и источник.": "More than 40 terms with definitions. In the handbook the words are links: one tap opens the card and its source.",
    "Вопросы, обратная связь и занятия": "Questions, feedback and lessons",
    "Раздел «Вопросы и ответы», формы обращения и готовые планы занятий с печатью теста и ключа.": "A questions and answers section, feedback forms and ready-made lesson plans with a printable test and answer key.",
    "Прогресс и достижения": "Progress and achievements",
    "Баллы за правильные решения, уровни и достижения. Хранение включается только по согласию и работает в этом браузере.": "Points for correct decisions, levels and achievements. Storage is turned on only with consent and works in this browser.",
    "Тренажёр: время и качество помощи": "Trainer: time and quality of care",
    "В ситуациях появился режим на время, случайный вызов и итоговая оценка качества помощи с числом верных решений.": "Scenarios now include a timed mode, a random call and a final quality score with the number of correct decisions.",
    "При двух и более пострадавших очередность оказания первой помощи определяется исходя из тяжести состояния, при этом приоритет должен отдаваться детям.": "With two or more casualties, the order of first aid is based on the severity of their condition, and children have priority.",
    "Отказ пострадавшего от помощи": "Refusal of help by the casualty",
    "Приоритет детям": "Priority for children",
    "Порядок действий, который экономит минуты": "An action plan that saves minutes",
    "Полные тексты статьи 31 ФЗ-323, статей 12, 14, 19, 27 ФЗ-3 и Порядка № 220н с приложениями. Навигация по статьям, поиск, выделение ключевых норм, блок «Кратко о главном».": "Full texts of Article 31 of Law No. 323-FZ, Articles 12, 14, 19 and 27 of Law No. 3-FZ and Order No. 220n with its appendices. Article navigation, search, highlighted key rules and a short summary block.",
    "Интерактивная схема по Приложению № 2 к приказу № 220н с ветвлениями, карточками состояний 6.1–6.7 и пошаговым режимом для работы на вызове.": "An interactive diagram based on Appendix No. 2 to Order No. 220n, with branches, cards for states 6.1–6.7 and a step-by-step mode for use on a call.",
    "Учебные статьи: кровотечения, сердечно-лёгочная реанимация, АНД, ожоги, переохлаждение, отравления, инородное тело, психологическая поддержка, оптимальное положение тела.": "Study articles: bleeding, CPR, AED, burns, hypothermia, poisoning, foreign bodies, psychological support and the optimal body position.",
    "Пять тестов с разбором: обязанности сотрудника, алгоритм, сердечно-лёгочная реанимация и АНД, кровотечения и травмы, практические решения. Результат не сохраняется.": "Five tests with explanations: officer duties, the algorithm, CPR and AED, bleeding and injuries, practical decisions. Results are not stored.",
    "108 ситуаций: 100 отдельных задач и 8 цепочек из 3–5 последовательных решений: право и обязанности, безопасность, вызов скорой, кровотечения, реанимация, удушье, травмы, ожоги и переохлаждение, отравления, утопление. После каждого выбора — картина исхода, пояснение и ссылка на норму.": "108 scenarios: 100 standalone tasks and 8 chains of 3–5 consecutive decisions covering law and duties, safety, calling EMS, bleeding, resuscitation, choking, injuries, burns and hypothermia, poisoning and drowning. After each choice you see the outcome, an explanation and a link to the rule.",
    "Метроном СЛР с темпом 110 и циклами 30:2, таймер времени наложения жгута, чек-лист выезда по девяти пунктам и быстрые шпаргалки.": "A CPR metronome at 110 beats per minute with 30:2 cycles, a tourniquet timer, a nine-point dispatch checklist and quick reference cards.",
    "Поиск по НПА, методичке, алгоритму, глоссарию и вопросам: статьи, пункты, термины.": "Search across legal acts, the handbook, the algorithm, the glossary and questions: articles, clauses and terms.",
    "Более 40 терминов первой помощи с определениями и ссылками на источники. В статьях термины стали ссылками.": "More than 40 first aid terms with definitions and source links. In the articles the terms are links.",
    "Планы занятий на 45 и 90 минут, контрольные точки, критерии оценивания и печать теста с ключом.": "Lesson plans for 45 and 90 minutes, checkpoints, assessment criteria and a printable test with an answer key.",
    "Баллы за тесты и ситуации, уровни и достижения. Сохранение на устройстве включается вручную.": "Points for tests and scenarios, levels and achievements. Saving on the device is turned on manually.",
    "Паспорт ресурса, структура, технологии, информационная безопасность и история версий.": "Resource passport, structure, technologies, data security and version history.",
    "Все обращения и отзывы приходят на chem.artemon@yandex.ru. Формы ниже открывают готовое письмо в вашей почтовой программе.": "All messages and feedback go to chem.artemon@yandex.ru. The forms below open a prepared email in your mail program.",
    "Канал связи": "Contact",
    "Ошибки в текстах, неточные формулировки, предложения по сценариям и замечания по удобству — всё это помогает сделать ресурс точнее. Формы ниже формируют письмо на почту автора: вы видите текст и сами нажимаете «Отправить».": "Errors in the texts, imprecise wording, suggestions for scenarios and usability notes all help make the resource more accurate. The forms below prepare an email to the author: you see the text and press Send yourself.",
    "Что нового в версии 4.0": "What is new in version 4.1",
    "Открыть глоссарий": "Open the glossary",
    "Попробовать режим": "Try the mode",
    "Формы ниже открывают готовое письмо в вашей почтовой программе.": "The forms below open a prepared email in your mail program.",
    "Заполните форму — сайт сформирует готовый текст письма. Его можно отправить кнопкой «Отправить на почту» или скопировать вручную.": "Fill in the form and the site prepares the email text. You can send it with the Send by email button or copy it manually.",
    "Обращение формируется в браузере и отправляется только вами. Кнопка «Отправить на почту» открывает почтовую программу с готовым письмом на chem.artemon@yandex.ru: адресат, тема и текст уже заполнены, остаётся нажать «Отправить». Если почтовая программа не настроена, воспользуйтесь кнопкой «Скопировать текст» и отправьте письмо любым удобным способом.": "Your message is composed in the browser and sent only by you. The Send by email button opens your mail program with a prepared email to chem.artemon@yandex.ru: recipient, subject and body are filled in, you only press Send. If no mail program is configured, use the Copy text button and send the email in any convenient way.",
    "Ресурс построен по одному маршруту: норма → алгоритм → разбор ситуации → проверка знаний. Ниже — короткая инструкция, карта разделов и режимы, которые экономят время на занятии и на выезде.": "The resource follows one route: rule -> algorithm -> scenario walkthrough -> knowledge check. Below is a short guide, a section map and the modes that save time in class and in the field.",
    "Перейти к ситуациям": "Go to scenarios",
    "Определения терминов, которые встречаются в Порядке № 220н, федеральных законах и методичке. В статьях методички термины стали ссылками: нажмите на слово, чтобы открыть карточку и источник.": "Definitions of terms used in Procedure No. 220n, federal laws and the handbook. In the handbook articles the terms are links: click a word to open its card and source.",
    "Собрали вопросы, которые возникают при первом знакомстве с ресурсом, и практические ситуации, по которым чаще всего спрашивают. Ответы опираются на тексты, размещённые на сайте.": "We collected the questions that come up when people first use the resource, and the practical situations asked about most often. The answers rely on the texts published on this site.",
    "Готовые планы занятий, контрольные точки, критерии оценивания и печать теста с ключом. Материалы рассчитаны на самостоятельную работу и на занятие в аудитории; всё можно вывести на экран или распечатать.": "Ready-made lesson plans, checkpoints, assessment criteria and a printable test with an answer key. The materials are designed for self-study and classroom lessons; everything can be shown on screen or printed.",
    "Электронный информационно-образовательный ресурс по первой помощи для сотрудников полиции. Ниже — сведения, которые нужны для методической экспертизы, и честные ограничения.": "An electronic educational resource on first aid for police officers. Below is the information needed for a methodological review, together with honest limitations.",
    "Настройки прогресса": "Progress settings",
    "Планы занятий": "Lesson plans",
    "Передать результаты": "Submit results",
    "Как пользоваться справочником": "How to use the reference",
    "Четыре шага самостоятельной подготовки": "Four steps to prepare on your own",
    "Пять шагов самостоятельной подготовки": "Five steps to prepare on your own",
    "Разберите обязанности": "Review your duties",
    "Пройдите по алгоритму": "Go through the algorithm",
    "Разберите ситуацию": "Work through a scenario",
    "Проверьте себя": "Test yourself",
    "Закройте слабые темы": "Close weak topics",
    "Уточните термин": "Check a term",
    "Карта разделов": "Section map",
    "Режимы и горячие клавиши": "Modes and hotkeys",
    "Если что-то не открывается": "If something does not open",
    "Открыли файл напрямую": "You opened the file directly",
    "Нужна помощь": "Need help",
    "Что": "What",
    "Как": "How",
    "Зачем": "Why",
    "Стадии занятия": "Lesson stages",
    "Этап": "Stage",
    "Время": "Time",
    "Содержание": "Content",
    "Раздел": "Section",
    "Занятие на 45 минут": "45-minute lesson",
    "Занятие на 90 минут": "90-minute lesson",
    "Контрольные точки": "Checkpoints",
    "Критерии оценивания ситуации": "Scenario assessment criteria",
    "Раздатка: тест с ключом": "Handout: test with answer key",
    "Что можно адаптировать": "What you can adapt",
    "Знание норм": "Knowledge of the rules",
    "Последовательность": "Sequence",
    "Выбор мероприятий": "Choice of measures",
    "Работа с источником": "Working with the source",
    "Критерий": "Criterion",
    "2 балла": "2 points",
    "1 балл": "1 point",
    "0 баллов": "0 points",
    "Методические материалы": "Teaching materials",
    "Предложить свой сценарий занятия": "Suggest your own lesson scenario",
    "Цепочки по реанимации": "CPR chains",
    "Искать по всему сайту": "Search the whole site",
    "Открыть методичку": "Open the handbook",
    "Предложить термин": "Suggest a term",
    "Не нашли ответ?": "Did not find an answer?",
    "Коротко о частом": "Short answers to common questions",
    "Термины и определения": "Terms and definitions",
    "Спорные и сложные случаи": "Disputed and difficult cases",
    "О ресурсе": "About the resource",
    "Паспорт ресурса": "Resource passport",
    "Паспорт": "Passport",
    "Наименование": "Name",
    "Тип ресурса": "Resource type",
    "Назначение": "Purpose",
    "Целевая аудитория": "Target audience",
    "Нормативная основа": "Legal basis",
    "Структура": "Structure",
    "Практическая ценность": "Practical value",
    "Технологии": "Technologies",
    "Платформа": "Platform",
    "Интеграция": "Integration",
    "Апробация": "Trial use",
    "Доступ": "Access",
    "Версия и дата": "Version and date",
    "Структура и содержание": "Structure and content",
    "Информационная безопасность и персональные данные": "Data security and personal data",
    "Что сайт не делает": "What the site does not do",
    "Что хранится в браузере": "What is stored in the browser",
    "Канал и передача данных": "Channel and data transfer",
    "Офлайн и целостность": "Offline access and integrity",
    "Ограничения": "Limitations",
    "Версии": "Versions",
    "Что изменилось": "What changed",
    "Источники": "Sources",
    "108 ситуаций": "108 scenarios",
    "5 тестов": "5 tests",
    "14 статей": "14 articles",
    "Алгоритм": "Algorithm",
    "Инструменты": "Tools",
    "Начать с ситуации": "Start with a scenario",
    "Проверить знания": "Check your knowledge",
    "Материалы преподавателю": "Materials for teachers",
    "Мой прогресс": "My progress",
    "Справочник для сотрудников полиции по оказанию первой помощи. Тексты нормативных правовых актов приведены по официальным публикациям. Сайт не собирает персональные данные и не сохраняет результаты без согласия пользователя.": "A first aid reference for police officers. Texts of legal acts follow official publications. The site does not collect personal data and does not store results without the user's consent.",
    "Версия 4.0 · декабрь 2026 ·": "Version 4.1 · December 2026 ·",
    "Версия 4.1 · декабрь 2026 ·": "Version 4.1 · December 2026 ·",
    "что нового": "what's new",
    "Ресурс построен по одному маршруту: норма → алгоритм → разбор ситуации → проверка знаний. Ниже — короткая инструкция, как пройти этот путь за пять минут.": "The resource follows one route: rule -> algorithm -> scenario walkthrough -> knowledge check. Below is a short guide to walking that route in five minutes.",
    "Поисковый запрос": "Search query",
    "Например: жгут, устойчивое боковое положение, пункт 4.1, отказ": "For example: tourniquet, recovery position, clause 4.1, refusal",
    "Поиск по нормативным актам, методичке, алгоритму, глоссарию, вопросам и справочным разделам. Запрос не сохраняется и никуда не отправляется: поиск выполняется в браузере по загруженным файлам данных.": "Search across legal acts, the handbook, the algorithm, the glossary, questions and reference sections. Your query is not stored or sent anywhere: the search runs in your browser over the downloaded data files.",
    "Введите не менее двух символов.": "Type at least two characters.",
    "Поиск по нормативным актам, методичке, алгоритму, глоссарию, вопросам и справочным разделам.": "Search across legal acts, the handbook, the algorithm, the glossary, questions and reference sections.",
    "Запрос не сохраняется и никуда не отправляется: поиск выполняется в браузере по загруженным файлам данных.": "Your query is not stored or sent anywhere: the search runs in your browser over the downloaded data files.",
    "Тема и язык интерфейса.": "Interface theme and language.",
    "Поиск по глоссарию, вопросам и материалам раздела": "Search the glossary, questions and section materials",
    "Все обращения и отзывы приходят на": "All messages and feedback go to",
    "Формы ниже открывают готовое письмо": "The forms below open a prepared email",
    "Если ошибка в норме": "If a legal provision is wrong",
    "Укажите статью": "Specify the article",
    "Письмо сформировано": "Email prepared",
    "Отчёт сформирован": "Report prepared",
    "Опишите ошибку подробнее": "Describe the error in more detail",
    "Отметьте по одному варианту": "Choose one option in each question",

    "Отправить на почту": "Send by email",
    "Скопировать текст": "Copy text",
    "Скопировать": "Copy",
    "Скачать .txt": "Download .txt",
    "Написать письмо": "Write an email",
    "Почта автора": "Author's email",
    "Опрос": "Survey",
    "Предложение": "Suggestion",
    "Предложить улучшение": "Suggest an improvement",
    "Сообщить об ошибке": "Report an error",
    "Форма и черновик": "Form and draft",
    "Без сбора данных": "No data collection",
    "Как это работает": "How it works",
    "Что произошло": "What happened",
    "Что должно быть": "What it should be",
    "Ожидаемое поведение": "Expected behaviour",
    "Ваш контакт": "Your contact",
    "Контакт для ответа": "Contact for reply",
    "Раздел или страница": "Section or page",
    "Опишите ошибку": "Describe the error",
    "Опишите предложение": "Describe your suggestion",
    "Комментарий": "Comment",
    "Отправить": "Submit",
    "Сформировать письмо": "Generate email",
    "Текст обращения": "Message text",
    "Текст скопирован": "Text copied",
    "Частые вопросы": "FAQ",
    "Прогресс": "Progress",
    "Прогресс обучения": "Learning progress",
    "О сайте": "About",
    "Как оценить ресурс": "Rate this resource",
    "Опрос по ресурсу": "Survey about the resource",
    "Насколько полезен": "How useful",
    "Насколько понятны": "How clear",
    "Помог ли разобраться": "Helped you understand",
    "Что улучшить": "What to improve",
    "Сохранить в файл": "Save to file",
    "Сбросить прогресс": "Reset progress",
    "Показать ещё": "Show more",
    "Свернуть": "Collapse",
    "Термин": "Term",
    "Термины": "Terms",
    "Алфавитный указатель": "Alphabetical index",
    "Поиск по глоссарию": "Search the glossary",
    "Поиск по сайту и материалам": "Search the site and materials",
    "Ничего не найдено": "Nothing found",
    "Материалы на английском": "Materials in English",
    "Справка": "Reference",
    "Главная": "Home",
    "Нормативные акты": "Legal acts",
    "Нормативные правовые акты": "Legal acts",
    "Алгоритм первой помощи": "First aid algorithm",
    "Алгоритм": "Algorithm",
    "Методичка": "Handbook",
    "Проверь себя": "Self-test",
    "Ситуации": "Scenarios",
    "Инструменты": "Tools",
    "Меню": "Menu",
    "Поиск": "Search",
    "Наверх": "Back to top",
    "Перейти к содержанию": "Skip to content",
    "Основная навигация": "Main navigation",
    "Поиск по сайту": "Search the site",
    "Разобрать ситуацию": "Open a scenario",
    "Открыть алгоритм": "Open the algorithm",
    "Порядок действий, который": "An action plan that",
    "экономит минуты": "saves minutes",
    "Справочник первой помощи для сотрудников полиции: нормы права, алгоритм по Приложению № 2, методичка, 108 ситуаций с разбором каждого решения — включая цепочки из 3–5 этапов — и рабочие инструменты на выезде.": "A first aid reference for police officers: legal norms, the algorithm under Appendix No. 2, the handbook, 108 scenarios with an explanation of every decision — including chains of 3–5 stages — and practical tools for the field.",
    "ситуаций с разбором": "scenarios explained",
    "проверочных тестов": "self-tests",
    "статей методички": "handbook articles",
    "Оценка обстановки и обеспечение безопасных условий.": "Scene assessment and ensuring safe conditions.",
    "Обзорный осмотр и временная остановка наружного кровотечения.": "Primary survey and temporary control of external bleeding.",
    "Определение признаков жизни: сознания и дыхания.": "Checking vital signs: consciousness and breathing.",
    "Сердечно-лёгочная реанимация и поддержание проходимости дыхательных путей (подпункты 4.1 и 4.2).": "Cardiopulmonary resuscitation and airway management (clauses 4.1 and 4.2).",
    "Подробный осмотр и опрос пострадавшего.": "Detailed examination and interview of the casualty.",
    "Мероприятия первой помощи по характеру повреждения (подпункты 6.1–6.7).": "First aid measures by type of injury (clauses 6.1–6.7).",
    "Помощь в приеме лекарственных препаратов, назначенных врачом ранее.": "Assistance with taking medicines previously prescribed by a doctor.",
    "Придание и поддержание оптимального положения тела.": "Placing and maintaining the optimal body position.",
    "Вызов скорой медицинской помощи, контроль состояния, психологическая поддержка, перемещение и передача пострадавшего.": "Calling EMS, monitoring, psychological support, moving and handover of the casualty.",
    "Разобрать": "Open",
    "108 ситуаций": "108 scenarios",
    "Все ситуации": "All scenarios",
    "Схема": "Diagram",
    "Пошаговый режим": "Step-by-step",
    "Состояния 6.1–6.7": "States 6.1–6.7",
    "Закрыть": "Close",
    "Текст Перечня мероприятий": "List of measures",
    "Как выполнять": "How to perform",
    "Подпункты": "Sub-items",
    "Пройденный путь": "Completed path",
    "Алгоритм завершен": "Algorithm complete",
    "Действия завершены": "Actions complete",
    "Важно.": "Note.",
    "Метроном сердечно-лёгочной реанимации": "CPR metronome",
    "Метроном СЛР": "CPR metronome",
    "Таймер жгута": "Tourniquet timer",
    "Чек-лист выезда": "Dispatch checklist",
    "Быстрые шпаргалки": "Quick reference",
    "110 / мин": "110 / min",
    "контроль времени": "time control",
    "Старт": "Start",
    "Начать": "Start",
    "Пауза": "Pause",
    "Сброс": "Reset",
    "Жгут наложен": "Tourniquet applied",
    "Отметить заново": "Mark again",
    "Снять отметки": "Clear marks",
    "надавливаний": "compressions",
    "циклов 30:2": "30:2 cycles",
    "фаза": "phase",
    "Таймер не запущен": "Timer not started",
    "Идёт отсчёт": "Counting",
    "Нажмите «Жгут наложен», чтобы зафиксировать время.": "Press “Tourniquet applied” to record the time.",
    "Учебные инструменты.": "Training tools.",
    "Что инструменты не делают.": "What these tools do not do.",
    "Вопрос": "Question",
    "из": "of",
    "Ответить": "Answer",
    "Дальше": "Next",
    "К списку ситуаций": "Back to scenarios",
    "Показать все варианты": "Show all options",
    "Скрыть варианты": "Hide options",
    "Начать заново": "Restart",
    "Разбор действий": "Actions review",
    "Вся цепочка решений": "Full decision chain",
    "Что произошло бы в каждом случае": "What each choice would lead to",
    "Верное решение": "Correct action",
    "Решение с ошибкой": "Wrong action",
    "Верно": "Correct",
    "Ошибка": "Error",
    "Сознание": "Consciousness",
    "Дыхание": "Breathing",
    "Кровотечение": "Bleeding",
    "Практика": "Practice",
    "Источник": "Source",
    "Этап": "Stage",
    "этап": "stage",
    "этапа": "stages",
    "этапов": "stages",
    "Все уровни": "All levels",
    "Базовый": "Basic",
    "Средний": "Intermediate",
    "Сложный": "Advanced",
    "Все темы": "All topics",
    "По сложности": "By difficulty",
    "По темам": "By topic",
    "Цепочки": "Chains",
    "Поиск по ситуациям": "Search scenarios",
    "Как устроен банк ситуаций": "How the scenario bank works",
    "О разделе": "About this section",
    "Разделы": "Sections",
    "Официальные источники": "Official sources",
    "Информационный материал. Не заменяет обучение.": "Informational material. Not a substitute for training.",
    "Сайт ничего не сохраняет.": "The site saves nothing.",
    "Результат не сохраняется.": "Results are not saved.",
    "Результат не сохраняется": "Results are not saved",
    "Об источниках.": "About the sources.",
    "Как пользоваться схемой.": "How to use the diagram.",
    "Обязанность сотрудника полиции": "Duties of a police officer",
    "Что нужно помнить на выезде": "What to remember on scene",
    "Разделы сайта": "Site sections",
    "Порядок первой помощи: общая последовательность": "First aid sequence",
    "Полные тексты норм о первой помощи, размещенные внутри сайта, с навигацией по статьям и пунктам.": "Full texts of first aid rules, with navigation by articles and clauses.",
    "Кратко о главном": "Key points",
    "Ключевая норма": "Key rule",
    "Источник:": "Source:",
    "Порядок, пп. 1–10": "Procedure, items 1–10",
    "Приложение № 1": "Appendix No. 1",
    "Приложение № 2": "Appendix No. 2",
    "Источники и связанные разделы": "Sources and related sections",
    "После пункта 3 — ветвление по состоянию пострадавшего": "After item 3 — branching by the casualty's condition",
    "Есть сознание и дыхание → пункт 5": "Conscious and breathing → item 5",
    "Нет сознания, нет дыхания → пункт 4.1": "Unconscious, not breathing → item 4.1",
    "Нет сознания, есть дыхание → пункт 4.2": "Unconscious, breathing → item 4.2",
    "При появлении у пострадавшего признаков жизни при проведении реанимации — переход к подпункту 4.2": "If signs of life return during resuscitation — go to sub-item 4.2",
    "Подпункты пункта 6 — карточки состояний": "Sub-items of item 6 — condition cards",
    "Обстановка": "Scene",
    "Статья": "Article",
    "Часть": "Part",
    "Содержание раздела": "Section contents",
    "Поиск по нормативным правовым актам": "Search legal acts",
    "Сбросить": "Clear",
    "Введите минимум два символа": "Type at least two characters",
    "Ничего не найдено": "Nothing found",
    "↑ ↓ — выбор": "↑ ↓ — select",
    "Enter — открыть": "Enter — open",
    "Esc — закрыть": "Esc — close",
    "Раздел, пункт, тема: жгут, судороги, СЛР": "Section, item, topic: tourniquet, seizures, CPR",
    "Выберите один вариант.": "Choose one option.",
    "Выберите один или несколько вариантов.": "Choose one or more options.",
    "Введите ответ: число или слово (фразу).": "Enter the answer: a number or a word (phrase).",
    "Введите ответ": "Enter the answer",
    "Тест": "Test",
    "Начать тест": "Start test",
    "Проверь себя!": "Test yourself!",
    "Кровотечение": "Bleeding",
    "СЛР и АНД": "CPR and AED",
    "Без сознания, дыхание есть": "Unconscious, breathing",
    "Судорожный приступ": "Seizure",
    "Показать ответы": "Show answers",
    "Скрыть ответы": "Hide answers",
    "Попробовать снова": "Try again",
    "Вернуться к списку": "Back to the list",
    "Ваш результат": "Your result",
    "Твой результат": "Your result",
    "Баллов": "Points",
    "Правильно": "Correct",
    "Неверно": "Incorrect",
    "Оценка": "Score",
    "Результат": "Result",
    "Безопасность на месте": "Scene safety",
    "Право и обязанности": "Law and duties",
    "Вызов скорой и передача": "Calling EMS and handover",
    "Реанимация и АНД": "CPR and AED",
    "Удушье и инородное тело": "Choking",
    "Травмы": "Injuries",
    "Ожоги, холод и перегрев": "Burns, cold, heat",
    "Отравления и укусы": "Poisoning and bites",
    "Утопление и острые состояния": "Drowning and acute conditions",
    "Методичка для сотрудников": "Handbook",
    "Статьи методички": "Handbook articles",
    "110 надавливаний в минуту": "110 compressions per minute",
    "Темп 110 надавливаний в минуту — середина рекомендуемого диапазона 100–120.": "Rate 110 compressions per minute — the middle of the recommended 100–120 range.",
    "Ещё": "More",
    "Как пользоваться": "How to use",
    "Глоссарий": "Glossary",
    "Вопросы и ответы": "Questions and answers",
    "Преподавателю": "For teachers",
    "Мой прогресс": "My progress",
    "Обратная связь": "Feedback",
    "О ресурсе": "About",
    "Карта разделов и режимы": "Section map and modes",
    "Термины первой помощи": "First aid terms",
    "Коротко о частом": "Common questions",
    "Планы занятий и печать": "Lesson plans and printing",
    "Баллы и достижения": "Points and achievements",
    "Ошибка, вопрос, отзыв": "Error, question, feedback",
    "Паспорт, ИБ, версии": "Passport, security, versions",
    "Что нового": "What's new",
    "Ошибки в текстах, неточные формулировки, предложения по сценариям и замечания по удобству — всё это помогает сделать ресурс точнее. Формы ниже не отправляют данные автоматически: вы видите черновик и сами решаете, куда его передать.": "Errors in texts, imprecise wording, scenario suggestions and usability notes all help make the resource better. The forms below do not send anything automatically: you see a draft and decide where to send it.",
    
    "Открыть обсуждения": "Open discussions",
    "Форма и черновик": "Form and draft",
    "Без сбора данных": "No data collection",
    "Формы работают в браузере. Сайт не отправляет содержимое на сервер и не сохраняет его. Контакт указывается добровольно.": "The forms run in the browser. The site does not send or store their content. Contact details are optional.",
    "Если ошибка в норме.": "If the error is in a legal norm.",
    "Укажите статью или пункт, что написано сейчас и как должно быть, со ссылкой на официальный источник. Это позволит проверить правку быстрее.": "Specify the article or clause, what it says now and what it should say, with a link to the official source. This speeds up verification.",
    "Персональные данные не запрашиваются. Контакт для ответа указывается добровольно и попадает только в текст обращения.": "No personal data is requested. A contact for a reply is optional and appears only in the report text.",
    "Баллы начисляются за правильные ответы в тестах и ситуациях, достижения — за результаты. По умолчанию ничего не сохраняется; хранение включается вручную и работает только в этом браузере.": "Points are awarded for correct answers in tests and scenarios, achievements for results. Nothing is saved by default; storage is enabled manually and works only in this browser.",
    "Данные не уходят с устройства.": "Data does not leave the device.",
    "При включённом сохранении баллы и достижения записываются в локальное хранилище браузера. Их можно в любой момент удалить кнопкой «Сбросить прогресс».": "When saving is on, points and achievements are written to the browser local storage. You can delete them at any time with “Reset progress”.",
    "Набрано 300 баллов": "300 points earned",
    "Тест: каждый правильный ответ": "Test: each correct answer",
    "Тест: результат 80 % и выше": "Test: score 80% or higher",
    "Ситуация: каждое верное решение": "Scenario: each correct decision",
    "Пройти тест": "Take a test",
    "По умолчанию сайт не сохраняет результаты. Если включить сохранение, баллы и достижения будут храниться только в этом браузере (localStorage), не покинут устройство и не будут отправлены на сервер. Отключение удаляет данные.": "By default the site does not save results. If you enable saving, points and achievements are stored only in this browser (localStorage), never leave the device and are not sent to a server. Disabling removes the data.",
    "Как пользоваться справочником": "How to use the reference",
    "Старт за пять минут": "Get started in five minutes",
    "Пять шагов самостоятельной подготовки": "Five steps of self-study",
    "Карта разделов": "Section map",
    "Режимы и горячие клавиши": "Modes and keyboard shortcuts",
    "Что": "What",
    "Как": "How",
    "Зачем": "Why",
    "Если что-то не открывается": "If something does not open",
    "Начать с ситуации": "Start with a scenario",
    "Проверить знания": "Test your knowledge",
    "Материалы преподавателю": "Materials for teachers",
    "Структура": "Structure",
    "Версия": "Version",
    "Дата": "Date",
    "Что изменилось": "What changed",
    "Ссылки открываются в новой вкладке. Сайт не отслеживает переходы.": "Links open in a new tab. The site does not track clicks.",
    "Уровни: Новичок — с 0, Практикант — с 60, Специалист — с 160, Инструктор — с 350, Эксперт — с 600 баллов.": "Levels: Novice from 0, Trainee from 60, Specialist from 160, Instructor from 350, Expert from 600 points.",
    "Термины и определения": "Terms and definitions",
    "Поиск термина": "Search a term",
    "Например: жгут, СЛР, устойчивое положение": "For example: tourniquet, CPR, recovery position",
    "Все": "All",
    "Загрузка терминов…": "Loading terms…",
    "Коротко о частом": "Common questions",
    "Поиск по вопросам": "Search questions",
    "Например: жгут, отказ, офлайн": "For example: tourniquet, refusal, offline",
    "Развернуть все": "Expand all",
    "Свернуть все": "Collapse all",
    "Не нашли ответ?": "No answer found?",
    "Загрузка вопросов…": "Loading questions…",
    "Методические материалы": "Teaching materials",
    "Занятие на 45 минут": "45-minute lesson",
    "Занятие на 90 минут": "90-minute lesson",
    "Этап": "Stage",
    "Время": "Time",
    "Содержание": "Content",
    "Раздел": "Section",
    "Контрольные точки": "Checkpoints",
    "Критерии оценивания ситуации": "Scenario assessment criteria",
    "Критерий": "Criterion",
    "2 балла": "2 points",
    "1 балл": "1 point",
    "0 баллов": "0 points",
    "Раздатка: тест с ключом": "Handout: test with answer key",
    "Тест": "Test",
    "Действия": "Actions",
    "Печать теста с ключом": "Print test with key",
    "Печать плана": "Print plan",
    "В печатной версии будут вопросы, варианты, отметки верных ответов, пояснения и источники.": "The printout includes questions, options, correct answers, explanations and sources.",
    "Что можно адаптировать": "What can be adapted",
    "Загрузка…": "Loading…",
    "Сообщить об ошибке": "Report an error",
    "Контакт для ответа (необязательно)": "Contact for a reply (optional)",
    "Указывайте, только если хотите получить ответ.": "Fill in only if you want a reply.",
    "Что произошло": "What happened",
    "Как должно быть": "What it should be",
    "Сформировать обращение": "Prepare a report",
    "Предложить материал": "Suggest material",
    "Что добавить или изменить": "What to add or change",
    "Контакт (необязательно)": "Contact (optional)",
    "Сформировать предложение": "Prepare a suggestion",
    "Оценить ресурс": "Rate the resource",
    "1. Насколько ресурс полезен": "1. How useful is the resource",
    "2. Насколько понятны материалы": "2. How clear are the materials",
    "3. Помог ли ресурс разобраться в порядке действий": "3. Did the resource help you understand the procedure",
    "Комментарий": "Comment",
    "Сформировать отчёт": "Prepare a report",
    "Скопировать": "Copy",
    "Скачать .txt": "Download .txt",
    "Как это работает": "How it works",
    "Определить по текущей странице": "Detect from the current page",
    "Паспорт": "Passport",
    "Наименование": "Name",
    "Тип ресурса": "Resource type",
    "Назначение": "Purpose",
    "Целевая аудитория": "Target audience",
    "Нормативная основа": "Legal basis",
    "Практическая ценность": "Practical value",
    "Технологии": "Technologies",
    "Платформа": "Platform",
    "Интеграция": "Integration",
    "Апробация": "Approbation",
    "Доступ": "Access",
    "Версия и дата": "Version and date",
    "Структура и содержание": "Structure and content",
    "Информационная безопасность и персональные данные": "Information security and personal data",
    "Ограничения": "Limitations",
    "Версии": "Versions",
    "Источники": "Sources",
    "Паспорт ресурса": "Resource passport",
    "Уровень": "Level",
    "Сохранение выключено": "Saving is off",
    "Сохранение включено": "Saving is on",
    "Достижения": "Achievements",
    "Последние начисления": "Recent awards",
    "Сохранение на устройстве": "Saving on this device",
    "Сохранять прогресс на этом устройстве": "Save progress on this device",
    "Сбросить прогресс": "Reset progress",
    "Как начисляются баллы": "How points are awarded",
    "Баллы": "Points",
    "Действие": "Action",
    "Новичок": "Novice",
    "Практикант": "Trainee",
    "Специалист": "Specialist",
    "Инструктор": "Instructor",
    "Эксперт": "Expert",
    "Пока нет записей. Пройдите тест или ситуацию.": "No records yet. Take a test or a scenario.",
    "Первый шаг": "First step",
    "Пройден первый тест": "First test completed",
    "Уверенно": "Confident",
    "Тест с результатом 80 % и выше": "Test scored 80% or higher",
    "Без ошибок": "No mistakes",
    "Тест на 100 %": "Test scored 100%",
    "Пять из пяти": "Five out of five",
    "Пройдены все пять тестов": "All five tests completed",
    "Первый вызов": "First call",
    "Разобрана первая ситуация": "First scenario completed",
    "Точно по алгоритму": "Exactly by the algorithm",
    "Ситуация без ошибок": "Scenario completed without mistakes",
    "Цепочка пройдена": "Chain completed",
    "Цепочка из 3–5 этапов без ошибок": "3–5 stage chain completed without mistakes",
    "Десятка": "Perfect ten",
    "Разобрано десять ситуаций": "Ten scenarios completed",
    "Опишите ошибку подробнее — хотя бы одно предложение.": "Describe the error in more detail — at least one sentence.",
    "Опишите предложение подробнее.": "Describe your suggestion in more detail.",
    "Отметьте по одному варианту в каждом вопросе.": "Choose one option in each question.",
    "Отчёт сформирован. Скопируйте его или сохраните в файл и передайте преподавателю — данные никуда не отправляются автоматически.": "The report is ready. Copy it or save it to a file and give it to your instructor — nothing is sent automatically.",
    "Скопировано в буфер обмена.": "Copied to the clipboard.",
    "Не удалось скопировать автоматически — выделите текст вручную.": "Could not copy automatically — select the text manually.",
  };

  // Small, explicit neutral interface labels. The shared Chinese content
  // dictionary stays untouched; these keys identify the page/navigation only.
  var DICT_ZH_UI = {
    "Разделы базы знаний": "知识库分区",
    "Проверка перед занятием": "课前检查",
    "Памятка на одну страницу": "一页备忘"
  };

  var PLACEHOLDERS = {
    "Поиск по ситуациям": "Search scenarios",
    "Раздел, пункт, тема: жгут, судороги, СЛР": "Section, item, topic: tourniquet, seizures, CPR",
    "Введите ответ": "Enter the answer",
    "Поиск по нормативным правовым актам": "Search legal acts",
    "Найти термин, статью, пункт": "Find a term, article, clause"
  };

  var TITLES = {
    "index.html": "First aid — for police officers",
    "reference.html": "First aid reference",
    "field.html": "Device check — First aid",
    "memo.html": "One-page memo — First aid",
    "npa.html": "Legal acts — First aid",
    "alg.html": "First aid algorithm — First aid",
    "method.html": "Handbook — First aid",
    "tests.html": "Self-test — First aid",
    "scenarios.html": "Scenarios — First aid",
    "tools.html": "Tools — First aid",
    "search.html": "Site search — First aid",
    "guide.html": "How to use — First aid",
    "glossary.html": "Glossary — First aid",
    "faq.html": "Questions and answers — First aid",
    "teachers.html": "For teachers — First aid",
    "learner.html": "Learner assignment — First aid",
    "progress.html": "My progress — First aid",
    "feedback.html": "Feedback — First aid",
    "about.html": "About — First aid"
  };

  var TITLES_ZH = {
    "index.html": "急救 — 面向警察",
    "reference.html": "急救参考资料",
    "field.html": "设备检查 — 急救",
    "memo.html": "一页备忘 — 急救",
    "npa.html": "规范性法律文件 — 急救",
    "alg.html": "急救流程 — 急救",
    "method.html": "教学材料 — 急救",
    "tests.html": "自我检测 — 急救",
    "scenarios.html": "情景演练 — 急救",
    "tools.html": "工具 — 急救",
    "search.html": "站内搜索 — 急救",
    "guide.html": "使用说明 — 急救",
    "glossary.html": "术语表 — 急救",
    "faq.html": "问答 — 急救",
    "teachers.html": "教师专区 — 急救",
    "learner.html": "学员任务 — 急救",
    "progress.html": "我的进度 — 急救",
    "feedback.html": "反馈 — 急救",
    "about.html": "关于本站 — 急救"
  };

  var CONTENT_RU = {
    "guide.html": 1,
    "glossary.html": 1,
    "faq.html": 1,
    "teachers.html": 1,
    "about.html": 1
  };

  function currentFile() {
    return (location.pathname.split("/").pop() || "index.html").toLowerCase();
  }

  var origText = new WeakMap();
  var origAttr = new WeakMap();
  var origTitle = null;
  var translating = false;
  var AUTO = {};
  var AUTO_ZH = {};

  // A language preference is shared between tabs, but the loaded document
  // owns one coherent locale until a deliberate reload or live catalogue switch.
  function readStoredLang() {
    try {
      var v = localStorage.getItem(LANG_KEY);
      return v === "en" || v === "zh" ? v : "ru";
    } catch (e) {
      return "ru";
    }
  }
  var documentLang = readStoredLang();
  function getLang() { return documentLang; }

  function getTheme() {
    try {
      var t = localStorage.getItem(THEME_KEY);
      if (t === "light" || t === "dark" || t === "auto") return t;
    } catch (e) {}
    return "auto";
  }

  var STYLE_KEY = "pp-style";
  var SPLASH_KEY = "pp-splash";
  var MOTION_KEY = "pp-motion";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

  function motionOff() {
    return document.documentElement.getAttribute("data-motion") === "off";
  }

  function applyMotion(off) {
    if (off) document.documentElement.setAttribute("data-motion", "off");
    else document.documentElement.removeAttribute("data-motion");
    syncStylePanel();
  }

  function restoreMotion() {
    try { applyMotion(localStorage.getItem(MOTION_KEY) === "0"); } catch (e) {}
  }
  var ACCENT_KEY = "pp-accent";
  var STYLE_IDS = ["classic", "ocean", "forest", "sunset", "rose", "graphite"];

  function T(ru, en, zh) {
    var l = getLang();
    return l === "zh" ? zh : l === "en" ? en : ru;
  }

  function styleLabel(id) {
    if (id === "ocean") return T("Океан", "Ocean", "海洋");
    if (id === "forest") return T("Лес", "Forest", "森林");
    if (id === "sunset") return T("Закат", "Sunset", "日落");
    if (id === "rose") return T("Вишня", "Cherry", "樱桃");
    if (id === "graphite") return T("Графит", "Graphite", "石墨");
    return T("Атлас", "Atlas", "图集");
  }

  function getStyle() {
    try {
      var v = localStorage.getItem(STYLE_KEY);
      if (STYLE_IDS.indexOf(v) !== -1) return v;
    } catch (e) {}
    return "classic";
  }

  function getAccent() {
    try {
      var v = localStorage.getItem(ACCENT_KEY);
      if (/^#[0-9a-f]{6}$/i.test(v || "")) return v.toLowerCase();
    } catch (e) {}
    return "";
  }

  function hexRgb(hex) {
    return {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16)
    };
  }

  function rgbHex(c) {
    function h(n) { n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? "0" : "") + n.toString(16); }
    return "#" + h(c.r) + h(c.g) + h(c.b);
  }

  function rgbCsv(c) {
    return Math.round(c.r) + "," + Math.round(c.g) + "," + Math.round(c.b);
  }

  function colorLum(c) {
    function ch(n) {
      n = n / 255;
      return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * ch(c.r) + 0.7152 * ch(c.g) + 0.0722 * ch(c.b);
  }

  function colorContrast(a, b) {
    var x = colorLum(a), y = colorLum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }

  function colorMix(a, b, t) {
    return {
      r: a.r + (b.r - a.r) * t,
      g: a.g + (b.g - a.g) * t,
      b: a.b + (b.b - a.b) * t
    };
  }

  function ensureContrast(fg, bg, ratio) {
    if (colorContrast(fg, bg) >= ratio) return fg;
    var target = colorLum(bg) > 0.45 ? { r: 0, g: 0, b: 0 } : { r: 255, g: 255, b: 255 };
    for (var i = 1; i <= 20; i++) {
      var c = colorMix(fg, target, i / 20);
      if (colorContrast(c, bg) >= ratio) return c;
    }
    return target;
  }

  function cssColor(prop, fallback) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(prop).trim();
    if (/^#[0-9a-f]{6}$/i.test(v)) return hexRgb(v);
    var m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(v);
    if (m) return { r: +m[1], g: +m[2], b: +m[3] };
    return fallback;
  }

  var ACCENT_PROPS = [
    "--v2-accent", "--v2-accent-rgb", "--v2-accent-2", "--v2-accent-2-rgb",
    "--v2-accent-fill", "--v2-accent-fill-rgb", "--v2-accent-fill-2",
    "--v2-accent-2-fill-rgb", "--v2-accent-ink", "--v2-accent-edge",
    "--v2-grad", "--v2-grad-soft", "--v2-grad-text", "--accent", "--accent-2", "--navy-3", "--blue"
  ];

  function applyAccent() {
    var root = document.documentElement;
    var hex = getAccent();
    for (var k = 0; k < ACCENT_PROPS.length; k++) root.style.removeProperty(ACCENT_PROPS[k]);
    if (!hex) return;

    var panel = cssColor("--v2-panel", { r: 255, g: 255, b: 255 });
    var page = cssColor("--v2-bg", { r: 238, g: 242, b: 249 });
    var raw = hexRgb(hex);
    var text = ensureContrast(raw, panel, 4.5);
    var fill = ensureContrast(raw, page, 3);
    var white = { r: 255, g: 255, b: 255 };
    var black = { r: 0, g: 0, b: 0 };
    var ink = colorContrast(fill, white) >= 4.5 ? white : (colorContrast(fill, black) >= 4.5 ? black : white);
    if (ink === white && colorContrast(fill, white) < 4.5) fill = ensureContrast(fill, white, 4.5);
    if (ink === black && colorContrast(fill, black) < 4.5) fill = ensureContrast(fill, black, 4.5);
    var fill2 = colorMix(fill, ink === white ? black : white, 0.14);
    if (colorContrast(fill2, ink) < 4.5) fill2 = fill;
    var edge = colorMix(fill, ink === white ? white : black, 0.35);
    var accent2 = ensureContrast(colorMix(raw, { r: 124, g: 58, b: 237 }, 0.3), panel, 4.5);

    function set(name, value) { root.style.setProperty(name, value); }
    set("--v2-accent", rgbHex(text));
    set("--v2-accent-rgb", rgbCsv(text));
    set("--v2-accent-2", rgbHex(accent2));
    set("--v2-accent-2-rgb", rgbCsv(accent2));
    set("--v2-accent-fill", rgbHex(fill));
    set("--v2-accent-fill-rgb", rgbCsv(fill));
    set("--v2-accent-fill-2", rgbHex(fill2));
    set("--v2-accent-2-fill-rgb", rgbCsv(fill2));
    set("--v2-accent-ink", rgbHex(ink));
    set("--v2-accent-edge", rgbHex(edge));
    set("--v2-grad", "linear-gradient(120deg," + rgbHex(fill) + "," + rgbHex(fill2) + ")");
    set("--v2-grad-soft", "linear-gradient(120deg,rgba(" + rgbCsv(fill) + ",.14),rgba(" + rgbCsv(accent2) + ",.10) 55%,rgba(" + rgbCsv(fill2) + ",.12))");
    set("--v2-grad-text", "linear-gradient(120deg," + rgbHex(text) + "," + rgbHex(accent2) + ")");
    set("--accent", rgbHex(fill));
    set("--accent-2", rgbHex(accent2));
    set("--navy-3", rgbHex(text));
    set("--blue", rgbHex(fill));
  }

  function setTheme(next) {
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    applyTheme();
  }

  function setStyle(next) {
    try { localStorage.setItem(STYLE_KEY, next); } catch (e) {}
    applyStyle();
  }

  function setAccent(next) {
    if (!/^#[0-9a-f]{6}$/i.test(next || "")) return;
    try { localStorage.setItem(ACCENT_KEY, next.toLowerCase()); } catch (e) {}
    applyAccent();
    syncStylePanel();
  }

  function clearAccent() {
    try { localStorage.removeItem(ACCENT_KEY); } catch (e) {}
    applyAccent();
    syncStylePanel();
  }

  function applyStyle(deferAppearance) {
    document.documentElement.setAttribute("data-style", getStyle());
    if (deferAppearance === true) return;
    applyAccent();
    syncStylePanel();
  }

  function resetAppearance() {
    var previousMotion = motionOff(), outcomes = Object.create(null);
    var keys = [THEME_KEY, STYLE_KEY, ACCENT_KEY, SPLASH_KEY, MOTION_KEY];
    // Reset only the known appearance preferences. One denied removal must
    // not skip unrelated appearance keys or hide an unconfirmed reset.
    keys.forEach(function (key) {
      try { localStorage.removeItem(key); } catch (e) {}
      try { outcomes[key] = { known:true, value:localStorage.getItem(key) }; }
      catch (e) { outcomes[key] = { known:false }; }
    });
    var motion = outcomes[MOTION_KEY];
    // Never enable motion while a disabled preference remains saved or its
    // removal cannot be verified. Preserve the previous effective state if
    // storage cannot tell us what happened.
    var knownMotion = motion.known && (motion.value === null || motion.value === "0" || motion.value === "1");
    applyMotion(knownMotion ? motion.value === "0" : previousMotion);
    applyTheme();
    applyStyle();
    var status = styleModal && styleModal.querySelector("[data-style-reset-status]");
    var confirmed = keys.every(function (key) { return outcomes[key].known && outcomes[key].value === null; });
    if (status) status.textContent = confirmed ? T("Оформление сброшено.", "Appearance reset.", "外观已重置。") :
      T("Сброс оформления подтверждён не полностью. Проверьте оставшиеся настройки и повторите сброс после восстановления доступа к хранилищу.",
        "The appearance reset is not fully confirmed. Review the remaining settings and retry when storage is available.",
        "无法确认所有外观设置已重置。请检查剩余设置，并在存储可用时重试。");
  }

  function applyTheme() {
    var t = getTheme();
    if (t === "auto") {
      var dark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      document.documentElement.setAttribute("data-theme", dark ? "dark" : "light");
      document.documentElement.setAttribute("data-theme-source", "auto");
    } else {
      document.documentElement.setAttribute("data-theme", t);
      document.documentElement.setAttribute("data-theme-source", t);
    }
    var cur = document.documentElement.getAttribute("data-theme");
    var btns = document.querySelectorAll("[data-theme-btn]");
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var themeLang = getLang();
      var themeLabel = cur === "dark"
        ? (themeLang === "zh" ? "切换到浅色主题" : themeLang === "en" ? "Switch to light theme" : "Светлая тема")
        : (themeLang === "zh" ? "切换到深色主题" : themeLang === "en" ? "Switch to dark theme" : "Тёмная тема");
      b.setAttribute("aria-label", themeLabel);
      b.title = themeLang === "zh" ? "主题" : themeLang === "en" ? "Theme" : "Тема";
      b.innerHTML =
        cur === "dark"
          ? '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2v2.2M12 19.8V22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2 12h2.2M19.8 12H22M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"/></svg>'
          : '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
    }
    applyAccent();
    syncStylePanel();
  }

  function normalize(s) {
    return String(s || "").replace(/\s+/g, " ").trim();
  }

  function lookup(key) {
    if (Object.prototype.hasOwnProperty.call(DICT, key)) return DICT[key];
    if (Object.prototype.hasOwnProperty.call(AUTO, key)) return AUTO[key];
    return null;
  }

  function lookupZh(key) {
    if (Object.prototype.hasOwnProperty.call(DICT_ZH_UI, key)) return DICT_ZH_UI[key];
    if (Object.prototype.hasOwnProperty.call(AUTO_ZH, key)) return AUTO_ZH[key];
    return null;
  }

  function translateString(raw) {
    var t = normalize(raw);
    if (!t) return raw;
    if (getLang() === "zh") return translateStringZh(raw);
    if (/·\s*ключевая норма$/.test(t)) {
      return t.replace(/·\s*ключевая норма$/, "· key rule");
    }
    var hit = lookup(t);
    if (hit !== null) return hit;
    var mpp = /^(Порядок,\s*пп\.\s*[\d–\-]+)\.\s*(.*)$/.exec(t);
    if (mpp) {
      var tpp = lookup(mpp[2]);
      return "Procedure, items " + (mpp[1].match(/[\d–\-]+$/) || [""])[0] + ". " + (tpp !== null ? tpp : mpp[2]);
    }
    // Составные заголовки: "Приложение № 1. Перечень ..."
    var dot = t.indexOf(". ");
    if (dot > 0) {
      var h = t.slice(0, dot);
      var rst = t.slice(dot + 2);
      var hh = lookup(h);
      var rh = lookup(rst);
      if (hh !== null && rh !== null) return hh + ". " + rh;
    }
    // Хлебные крошки: "/ Раздел" (текстовый узел после ссылки)
    if (t.charAt(0) === "/") {
      var rest = normalize(t.slice(1));
      var rh = lookup(rest);
      if (rh !== null) return "/ " + rh;
      var mr = /^Часть\s+(\d+)$/.exec(rest);
      if (mr) return "/ Part " + mr[1];
    }
    // Хлебные крошки: "Главная / Раздел"
    if (t.indexOf(" / ") !== -1) {
      var parts = t.split(" / ");
      var changed = false;
      var mapped = parts.map(function (p) {
        var pp = normalize(p);
        var lh = lookup(pp);
        if (lh !== null) { changed = true; return lh; }
        return p;
      });
      if (changed) return mapped.join(" / ");
    }
    var ms = /^Источник:\s*(.+)$/.exec(t);
    if (ms) {
      var sh = lookup(ms[1]);
      return "Source: " + (sh !== null ? sh : polish(ms[1]));
    }
    // Числовые шаблоны
    var m = /^(\d+)\s+из\s+(\d+)$/.exec(t);
    if (m) return m[1] + " of " + m[2];
    m = /^Этап\s+(\d+)\s+из\s+(\d+)(.*)$/.exec(t);
    if (m) return "Stage " + m[1] + " of " + m[2] + m[3];
    m = /^Вопросов:\s*(\d+)$/.exec(t);
    if (m) return "Questions: " + m[1];
    m = /^Вопрос\s+(\d+)\s+из\s+(\d+)$/.exec(t);
    if (m) return "Question " + m[1] + " of " + m[2];
    m = /^Выполнено\s+(\d+)\s+из\s+(\d+)$/.exec(t);
    if (m) return "Completed " + m[1] + " of " + m[2];
    m = /^(\d+)\s+(этап|этапа|этапов)$/.exec(t);
    if (m) return m[1] + " stages";
    m = /^Часть\s+(\d+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return "Part " + m[1] + " · key rule";
    m = /^Часть\s+(\d+)$/.exec(t);
    if (m) return "Part " + m[1];
    // Время жгута
    m = /^Наложен в\s+(\d{1,2}:\d{2})\s*·\s*прошло\s+(.+)$/.exec(t);
    if (m) return "Applied at " + m[1] + " · " + translateDuration(m[2]) + " elapsed";
    m = /^(\d+)\s+ч\s+(\d+)\s+мин$/.exec(t);
    if (m) return m[1] + " h " + m[2] + " min";
    m = /^(\d+)\s+мин\s+(\d+)\s+с$/.exec(t);
    if (m) return m[1] + " min " + m[2] + " s";
    m = /^(\d+)\s+с$/.exec(t);
    if (m) return m[1] + " s";
    m = /^(\d+)\s+XP\s+·\s+до\s+«(.+)»\s+(\d+)\s+XP$/.exec(t);
    if (m) { var lv = lookup(m[2]); return m[1] + " XP · to “" + (lv !== null ? lv : m[2]) + "” " + m[3] + " XP"; }
    m = /^(\d+)\s+XP\s+·\s+максимальный уровень$/.exec(t);
    if (m) return m[1] + " XP · maximum level";
    m = /^Показано\s+(\d+)\s+из\s+(\d+)$/.exec(t);
    if (m) return "Showing " + m[1] + " of " + m[2];
    m = /^Найдено:\s*(\d+)\.?$/.exec(t);
    if (m) return "Found: " + m[1] + ".";
    m = /^Пункт\s+([\d.]+)\.\s*(.*)$/.exec(t);
    if (m) { var nt = lookup(m[2]); return "Item " + m[1] + ". " + (nt !== null ? nt : m[2]); }
    m = /^Статья\s+([\d.]+)\.\s*(.*)$/.exec(t);
    if (m) { var st2 = lookup(m[2]); return "Article " + m[1] + ". " + (st2 !== null ? st2 : m[2]); }
    m = /^Статья\s+([\d.]+)$/.exec(t);
    if (m) return "Article " + m[1];
    m = /^(Пункт|Часть)\s+([\d.]+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return (m[1] === "Часть" ? "Part " : "Clause ") + m[2] + " · key rule";
    m = /^Подпункт\s+([\d.]+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return "Sub-item " + m[1] + " · key rule";
    m = /^Пункт\s+([\d.]+)\s+части\s+(\d+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return "Clause " + m[1] + " of part " + m[2] + " · key rule";
    m = /^Цикл\s+(\d+):\s*(.*)$/.exec(t);
    if (m) { var ct = AUTO[m[2]] || DICT[m[2]]; return "Cycle " + m[1] + ": " + (ct || m[2]); }
    return raw;
  }

  function translateStringZh(raw) {
    var t = normalize(raw);
    if (!t) return raw;
    var hit = lookupZh(t);
    if (hit !== null) return hit;

    if (/·\s*ключевая норма$/.test(t)) {
      var base = normalize(t.replace(/·\s*ключевая норма$/, ""));
      var bh = lookupZh(base);
      return (bh !== null ? bh : base) + " · 关键条款";
    }
    var m = /^(Порядок|Приказ|Приложение)\s*(№\s*[\d.]+)?\.?\s*(.*)$/.exec(t);
    if (m) {
      var rest = m[3] || "";
      var rh = lookupZh(rest);
      var mark = { "Порядок": "程序", "Приказ": "命令", "Приложение": "附件" }[m[1]];
      return mark + (m[2] ? " " + m[2].replace("№", "第") + " 号" : "") + (rest ? "。" + (rh !== null ? rh : rest) : "");
    }
    if (t.charAt(0) === "/") {
      var rr = normalize(t.slice(1));
      var rh2 = lookupZh(rr);
      if (rh2 !== null) return "/ " + rh2;
      var mc = /^Часть\s+(\d+)$/.exec(rr);
      if (mc) return "/ 第 " + mc[1] + " 部分";
    }
    if (t.indexOf(" / ") !== -1) {
      var parts = t.split(" / ");
      var changed = false;
      var mapped = parts.map(function (p) {
        var pp = normalize(p);
        var lh = lookupZh(pp);
        if (lh !== null) { changed = true; return lh; }
        return p;
      });
      if (changed) return mapped.join(" / ");
    }
    m = /^Источник:\s*(.+)$/.exec(t);
    if (m) {
      var sh = lookupZh(m[1]);
      return "来源：" + (sh !== null ? sh : m[1]);
    }
    m = /^(\d+)\s+из\s+(\d+)$/.exec(t);
    if (m) return m[1] + " / " + m[2];
    m = /^Этап\s+(\d+)\s+из\s+(\d+)(.*)$/.exec(t);
    if (m) return "第 " + m[1] + " 阶段，共 " + m[2] + " 阶段" + m[3];
    m = /^Вопросов:\s*(\d+)$/.exec(t);
    if (m) return "题目数：" + m[1];
    m = /^Вопрос\s+(\d+)\s+из\s+(\d+)$/.exec(t);
    if (m) return "第 " + m[1] + " 题，共 " + m[2] + " 题";
    m = /^Выполнено\s+(\d+)\s+из\s+(\d+)$/.exec(t);
    if (m) return "已完成 " + m[1] + " / " + m[2];
    m = /^(\d+)\s+(этап|этапа|этапов)$/.exec(t);
    if (m) return m[1] + " 个阶段";
    m = /^Часть\s+(\d+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return "第 " + m[1] + " 部分 · 关键条款";
    m = /^Часть\s+(\d+)$/.exec(t);
    if (m) return "第 " + m[1] + " 部分";
    m = /^Наложен в\s+(\d{1,2}:\d{2})\s*·\s*прошло\s+(.+)$/.exec(t);
    if (m) return "于 " + m[1] + " 绑扎 · 已过 " + translateDurationZh(m[2]);
    m = /^(\d+)\s+ч\s+(\d+)\s+мин$/.exec(t);
    if (m) return m[1] + " 小时 " + m[2] + " 分钟";
    m = /^(\d+)\s+мин\s+(\d+)\s+с$/.exec(t);
    if (m) return m[1] + " 分 " + m[2] + " 秒";
    m = /^(\d+)\s+с$/.exec(t);
    if (m) return m[1] + " 秒";
    m = /^(\d+)\s+XP\s*·\s*до\s+«(.+)»\s+(\d+)\s+XP$/.exec(t);
    if (m) {
      var lv = lookupZh(m[2]);
      return m[1] + " XP · 至“" + (lv !== null ? lv : m[2]) + "” " + m[3] + " XP";
    }
    m = /^(\d+)\s+XP\s*·\s*максимальный уровень$/.exec(t);
    if (m) return m[1] + " XP · 最高等级";
    m = /^Показано\s+(\d+)\s+из\s+(\d+)$/.exec(t);
    if (m) return "显示 " + m[1] + " / " + m[2];
    m = /^Найдено:\s*(\d+)\.?$/.exec(t);
    if (m) return "找到：" + m[1] + "。";
    m = /^Пункт\s+([\d.]+)\.\s*(.*)$/.exec(t);
    if (m) {
      var nt = lookupZh(m[2]);
      return "第 " + m[1] + " 项。" + (nt !== null ? nt : m[2]);
    }
    m = /^Статья\s+([\d.]+)\.\s*(.*)$/.exec(t);
    if (m) {
      var st = lookupZh(m[2]);
      return "第 " + m[1] + " 条。" + (st !== null ? st : m[2]);
    }
    m = /^Статья\s+([\d.]+)$/.exec(t);
    if (m) return "第 " + m[1] + " 条";
    m = /^(Пункт|Часть)\s+([\d.]+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return (m[1] === "Часть" ? "第 " : "第 ") + m[2] + (m[1] === "Часть" ? " 部分" : " 项") + " · 关键条款";
    m = /^Подпункт\s+([\d.]+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return "第 " + m[1] + " 小项 · 关键条款";
    m = /^Пункт\s+([\d.]+)\s+части\s+(\d+)\s*·\s*ключевая норма$/.exec(t);
    if (m) return "第 " + m[2] + " 部分第 " + m[1] + " 项 · 关键条款";
    m = /^Цикл\s+(\d+):\s*(.*)$/.exec(t);
    if (m) {
      var ct = lookupZh(m[2]);
      return "第 " + m[1] + " 轮：" + (ct !== null ? ct : m[2]);
    }
    m = /^Ключ:\s*(.+)$/.exec(t);
    if (m) return "答案：" + m[1];
    return raw;
  }

  function translateDurationZh(s) {
    var m = /^(\d+)\s+ч\s+(\d+)\s+мин$/.exec(s);
    if (m) return m[1] + " 小时 " + m[2] + " 分钟";
    m = /^(\d+)\s+мин\s+(\d+)\s+с$/.exec(s);
    if (m) return m[1] + " 分 " + m[2] + " 秒";
    m = /^(\d+)\s+с$/.exec(s);
    if (m) return m[1] + " 秒";
    return s;
  }

  function translateDuration(s) {
    var m = /^(\d+)\s+ч\s+(\d+)\s+мин$/.exec(s);
    if (m) return m[1] + " h " + m[2] + " min";
    m = /^(\d+)\s+мин\s+(\d+)\s+с$/.exec(s);
    if (m) return m[1] + " min " + m[2] + " s";
    m = /^(\d+)\s+с$/.exec(s);
    if (m) return m[1] + " s";
    return s;
  }

  var TOPIC_WORDS = {
    "кровотечения": "bleeding", "травмы": "injuries", "ожоги": "burns",
    "отравления": "poisoning", "утопление": "drowning", "реанимация": "resuscitation",
    "судороги": "seizures", "удушье": "choking", "ожоги, холод и перегрев": "burns, cold and heat"
  };

  function polish(s) {
    var out = String(s)
      .replace(/приложение\s+№\s*(\d+)\s+к\s+приказу\s+№\s*220н/gi, "Appendix No. $1 to Order No. 220n")
      .replace(/приказу\s+№\s*220н/gi, "Order No. 220n")
      .replace(/Порядка\s+№\s*220н/g, "Procedure No. 220n")
      .replace(/ФЗ-323/g, "Federal Law No. 323-FZ")
      .replace(/ФЗ-3(?![0-9])/g, "Federal Law No. 3-FZ")
      .replace(/Статья\s+(\d+)/g, "Article $1")
      .replace(/статья\s+(\d+)/g, "Article $1")
      .replace(/статьи\s+(\d+)/g, "Article $1")
      .replace(/Пункт\s+(\d+)/g, "Clause $1")
      .replace(/пункт\s+(\d+)/g, "clause $1")
      .replace(/Подпункт\s+([\d.]+)/g, "Clause $1")
      .replace(/подпункт\s+([\d.]+)/g, "clause $1")
      .replace(/«О полиции»/g, "On the Police")
      .replace(/СЛР/g, "CPR")
      .replace(/АНД/g, "AED")
      .replace(/НПА/g, "legal acts")
      .replace(/Минздрава/g, "Ministry of Health")
      .replace(/Порядка №/g, "Procedure No.")
      .replace(/\s{2,}/g, " ");
    out = out.replace(/to order No\./g, "to Order No.");
    return out.replace(/\(([^)]+)\)/g, function (m, w) {
      var k = w.toLowerCase().trim();
      return TOPIC_WORDS[k] ? "(" + TOPIC_WORDS[k] + ")" : m;
    });
  }

  // Respect the HTML translate attribute, including the nearest explicit
  // nested override. Carrier elements can contain independently localised UI.
  function translationAllowed(element) {
    for (var el = element; el; el = el.parentElement) {
      var value = el.getAttribute("translate");
      if (value === null) continue;
      value = value.toLowerCase();
      if (value === "no") return false;
      if (value === "yes" || value === "") return true;
    }
    return true;
  }

  function translateNode(node) {
    if (!translationAllowed(node.parentElement)) return;
    var raw = node.nodeValue;
    if (!raw || !normalize(raw)) return;
    var lang = getLang();
    if (lang === "en" || lang === "zh") {
      if (!origText.has(node)) origText.set(node, raw);
      var src = origText.get(node);
      var out = translateString(src);
      var lead = raw.match(/^\s*/)[0];
      var tail = raw.match(/\s*$/)[0];
      if (out !== src) {
        if (lang === "en") out = polish(out);
        node.nodeValue = lead + out.trim() + tail;
      } else if (lang === "en") {
        var pol = polish(src);
        if (pol !== src) node.nodeValue = lead + pol.trim() + tail;
      } else {
        node.nodeValue = lead + src.trim() + tail;
      }
    } else if (origText.has(node)) {
      node.nodeValue = origText.get(node);
      origText.delete(node);
    }
  }

  function translateAttrs(el) {
    if (!translationAllowed(el)) return;
    var lang = getLang();
    var ph = el.getAttribute && el.getAttribute("placeholder");
    if (ph && lang !== "ru") {
      var store = origAttr.get(el) || {};
      if (!store.ph) store.ph = ph;
      origAttr.set(el, store);
      var phOut = null;
      if (lang === "en") {
        phOut = PLACEHOLDERS[normalize(store.ph)] || null;
        if (!phOut) {
          var lh0 = lookup(normalize(store.ph));
          if (lh0 !== null) phOut = lh0;
        }
      }
      if (!phOut) phOut = translateString(store.ph);
      if (phOut) el.setAttribute("placeholder", phOut);
    } else if (ph && lang === "ru") {
      var st = origAttr.get(el);
      if (st && st.ph) {
        el.setAttribute("placeholder", st.ph);
        st.ph = null;
        origAttr.set(el, st);
      }
    }
    var aria = el.getAttribute && el.getAttribute("aria-label");
    if (aria && lang !== "ru") {
      var ah = translateString(aria);
      if (ah) el.setAttribute("aria-label", ah);
    }
  }

  function walk(node) {
    var child = node.firstChild;
    while (child) {
      var next = child.nextSibling;
      if (child.nodeType === 3) {
        translateNode(child);
      } else if (child.nodeType === 1) {
        var tag = child.tagName;
        if (tag !== "SCRIPT" && tag !== "STYLE" && tag !== "CODE" && tag !== "PRE" && tag !== "TEXTAREA") {
          translateAttrs(child);
          walk(child);
        }
      }
      child = next;
    }
  }

  function applyTitle() {
    var file = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    var lang = getLang();
    if (lang !== "ru") {
      if (origTitle === null) origTitle = document.title;
      var map = lang === "zh" ? TITLES_ZH : TITLES;
      if (map[file]) document.title = map[file];
    } else if (origTitle !== null) {
      document.title = origTitle;
    }
  }

  function rewriteMedia() {
    var lang = getLang();
    var prefix = lang === "ru" ? "" : lang + "/";
    var imgs = document.querySelectorAll("img[src]");
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      var orig = img.getAttribute("data-orig-src");
      var cur = img.getAttribute("src") || "";
      if (!orig) {
        if (cur.indexOf("scenarios/media/") === 0 || cur.indexOf("en/scenarios/media/") === 0 || cur.indexOf("zh/scenarios/media/") === 0) {
          orig = cur.replace(/^(en|zh)\//, "");
          img.setAttribute("data-orig-src", orig);
        }
      }
      if (orig) {
        img.setAttribute("src", prefix + orig);
      }
    }
  }

  function applyLang(next) {
    var knowledge = window.PP_KNOWLEDGE_LOCALE;
    // Only the live catalogue commits a new in-document locale. Other pages
    // deliberately reload after persisting a preference.
    if (knowledge && knowledge.request && /^(ru|en|zh)$/.test(next)) documentLang = next;
    var lang = getLang();
    document.documentElement.setAttribute("lang", lang);
    if (knowledge && knowledge.request) {
      knowledge.localize(lang);
      var styleButton = document.querySelector("[data-style-btn]");
      if (styleButton) {
        styleButton.setAttribute("aria-label", T("Оформление", "Appearance", "外观"));
        styleButton.title = T("Тема", "Theme", "主题");
      }
    } else {
      translating = true;
      try {
        // These verified Russian documents start with native Russian markup
        // and their locale cannot change in place. There is no translated text
        // or attribute to restore, so the initial tree walk is a no-op. Keep
        // other pages and live catalogue switching on their existing path.
        var nativeRuPage=lang === "ru" && ["index.html","teachers.html","reference.html","tests.html"].indexOf(currentFile())!==-1;
        if (!nativeRuPage) walk(document.body);
        rewriteMedia();
        applyTitle();
      } finally {
        translating = false;
      }
    }
    var langBtns = document.querySelectorAll("[data-lang-select]");
    for (var j = 0; j < langBtns.length; j++) {
      langBtns[j].value = lang;
      langBtns[j].setAttribute("aria-label", (lang === "zh" ? "语言：" : lang === "en" ? "Language: " : "Язык: ") + (lang === "ru" ? "Русский" : lang === "en" ? "English" : "中文"));
    }
  }

  var styleModal = null;
  var styleLastFocus = null;

  function buildStylePanel() {
    if (styleModal) return styleModal;
    styleModal = document.createElement("div");
    styleModal.className = "pp-style-modal";
    styleModal.hidden = true;
    styleModal.innerHTML =
      '<div class="pp-style-panel" role="dialog" aria-modal="true" aria-labelledby="pp-style-title">' +
        '<div class="pp-style-head">' +
          '<div><h2 id="pp-style-title">' + T("Оформление", "Appearance", "外观") + "</h2>" +
          "<p>" + T("Светлая или тёмная основа, цветовая схема и свой акцент.", "Light or dark base, a colour scheme and your own accent.", "浅色或深色基础、配色方案和自定义强调色。") + "</p></div>" +
          '<button type="button" class="pp-style-close" data-style-close aria-label="' + T("Закрыть", "Close", "关闭") + '">×</button>' +
        "</div>" +
        '<section class="pp-style-section"><h3>' + T("Режим", "Mode", "模式") + '</h3><div class="pp-style-modes">' +
          '<button type="button" data-style-mode="light">' + T("Светлая", "Light", "浅色") + "</button>" +
          '<button type="button" data-style-mode="dark">' + T("Тёмная", "Dark", "深色") + "</button>" +
          '<button type="button" data-style-mode="auto">' + T("Как в системе", "System", "跟随系统") + "</button>" +
        "</div></section>" +
        '<section class="pp-style-section"><h3>' + T("Цветовая схема", "Colour scheme", "配色方案") + '</h3><div class="pp-style-grid" id="pp-style-grid"></div></section>' +
        '<section class="pp-style-section"><h3>' + T("Свой акцент", "Custom accent", "自定义强调色") + '</h3>' +
          '<div class="pp-style-custom"><label for="pp-accent-input"><input type="color" id="pp-accent-input" value="#c2410c"><span>' + T("Выбрать цвет", "Choose colour", "选择颜色") + '</span></label><code id="pp-accent-value"></code></div>' +
          '<div class="pp-style-actions"><button type="button" class="pp-style-reset" data-accent-reset>' + T("Сбросить акцент", "Reset accent", "重置强调色") + "</button></div>" +
        "</section>" +
        '<section class="pp-style-section pp-motion-settings"><h3>' + T("Движение", "Motion", "动态效果") + '</h3>' +
          '<button class="pp-switch" type="button" role="switch" aria-checked="true" data-motion-toggle>' +
            T("Плавные переходы", "Smooth transitions", "平滑过渡") + '<span aria-hidden="true"></span></button>' +
          '<button class="pp-switch" type="button" data-splash-toggle>' +
            T("Заставка при входе", "Opening animation", "开场动画") + '<span aria-hidden="true"></span></button>' +
          '<p class="pp-style-hint" data-motion-hint></p></section>' +
        '<p class="pp-style-hint" data-style-reset-status role="status" aria-live="polite" aria-atomic="true"></p>' +
        '<div class="pp-style-actions"><button type="button" class="pp-style-reset" data-style-reset>' + T("Сбросить оформление", "Reset appearance", "重置外观") + '</button><button type="button" class="pp-style-done" data-style-close>' + T("Готово", "Done", "完成") + "</button></div>" +
      "</div>";
    document.body.appendChild(styleModal);

    var grid = styleModal.querySelector("#pp-style-grid");
    for (var i = 0; i < STYLE_IDS.length; i++) {
      var id = STYLE_IDS[i];
      var btn = document.createElement("button");
      btn.type = "button";
      btn.setAttribute("data-style-option", id);
      btn.innerHTML = '<span class="pp-style-swatch ' + id + '"></span><span>' + styleLabel(id) + "</span>";
      grid.appendChild(btn);
    }

    styleModal.addEventListener("click", function (e) {
      var mode = e.target.closest("[data-style-mode]");
      if (mode) { setTheme(mode.getAttribute("data-style-mode")); return; }
      var option = e.target.closest("[data-style-option]");
      if (option) { setStyle(option.getAttribute("data-style-option")); return; }
      if (e.target.closest("[data-accent-reset]")) { clearAccent(); return; }
      if (e.target.closest("[data-motion-toggle]")) {
        var off = !motionOff(), expected = off ? "0" : "1", observed;
        try { localStorage.setItem(MOTION_KEY, expected); } catch (err) {}
        try { observed = localStorage.getItem(MOTION_KEY); } catch (err) {}
        var confirmed = observed === expected;
        // An explicit disable may safely take effect for this document even if
        // persistence fails. Never enable motion until the user's opt-in is
        // confirmed durable; on reload only the actual saved value is known.
        applyMotion(off || !confirmed);
        var status = styleModal.querySelector("[data-style-reset-status]");
        if (status) status.textContent = confirmed ? "" :
          T("Не удалось подтвердить сохранение настройки. Движение отключено на этой странице; после перезагрузки настройка может отличаться.",
            "The preference could not be confirmed as saved. Motion is off on this page; it may differ after reload.",
            "无法确认设置已保存。当前页面已关闭动态效果；重新加载后设置可能不同。");
        return;
      }
      if (e.target.closest("[data-splash-toggle]")) {
        try { localStorage.setItem(SPLASH_KEY, localStorage.getItem(SPLASH_KEY) === "0" ? "1" : "0"); }
        catch (err) {}
        syncStylePanel();
        return;
      }
      if (e.target.closest("[data-style-reset]")) { resetAppearance(); return; }
      if (e.target.closest("[data-style-close]") || e.target === styleModal) { closeStylePanel(); return; }
    });

    var color = styleModal.querySelector("#pp-accent-input");
    color.addEventListener("input", function () { setAccent(color.value); });
    color.addEventListener("change", function () { setAccent(color.value); });
    return styleModal;
  }

  function syncStylePanel() {
    if (!styleModal) return;
    var mode = getTheme();
    var modes = styleModal.querySelectorAll("[data-style-mode]");
    for (var i = 0; i < modes.length; i++) {
      modes[i].setAttribute("aria-pressed", modes[i].getAttribute("data-style-mode") === mode ? "true" : "false");
    }
    var style = getStyle();
    var options = styleModal.querySelectorAll("[data-style-option]");
    for (var j = 0; j < options.length; j++) {
      options[j].setAttribute("aria-pressed", options[j].getAttribute("data-style-option") === style ? "true" : "false");
    }
    var accent = getAccent();
    var input = styleModal.querySelector("#pp-accent-input");
    var code = styleModal.querySelector("#pp-accent-value");
    // A hidden color picker needs no synchronous palette/style flush. The
    // actual current palette is read when it is revealed, with no cache.
    if (input && (accent || !styleModal.hidden)) {
      var current = accent || rgbHex(cssColor("--v2-accent-fill", { r: 194, g: 65, b: 12 }));
      input.value = current;
    }
    if (code) code.textContent = accent ? accent : T("из схемы", "from scheme", "来自配色");
    var reset = styleModal.querySelector("[data-accent-reset]");
    if (reset) reset.disabled = !accent;
    var reduced = !!(reduceMotion && reduceMotion.matches);
    var motion = styleModal.querySelector("[data-motion-toggle]");
    var enabled = !reduced && !motionOff();
    motion.disabled = reduced;
    motion.setAttribute("aria-checked", String(enabled));
    var hint = styleModal.querySelector("[data-motion-hint]");
    var text = reduced ? T("В системе включено уменьшение движения.", "Reduced motion is on in your device settings.", "系统已开启减弱动态效果。") :
      enabled ? T("Заставку на главной можно пропустить касанием.", "Tap to skip the opening animation on the home page.", "轻触即可跳过首页开场动画。") :
      T("Переходы и заставка отключены.", "Transitions and the opening animation are off.", "已关闭过渡和开场动画。");
    if (hint.textContent !== text) hint.textContent = text;
    var splashBtn = styleModal.querySelector("[data-splash-toggle]");
    if (splashBtn) {
      var splashOn = true;
      try { splashOn = localStorage.getItem(SPLASH_KEY) !== "0"; } catch (e) {}
      splashBtn.disabled = !enabled;
      splashBtn.setAttribute("aria-pressed", String(enabled && splashOn));
    }
  }

  function openStylePanel() {
    buildStylePanel();
    styleLastFocus = document.activeElement;
    styleModal.hidden = false;
    syncStylePanel();
    document.body.classList.add("pp-style-open");
    var close = styleModal.querySelector(".pp-style-close");
    if (close) close.focus();
  }

  function closeStylePanel() {
    if (!styleModal || styleModal.hidden) return;
    styleModal.hidden = true;
    document.body.classList.remove("pp-style-open");
    if (styleLastFocus && styleLastFocus.focus) styleLastFocus.focus();
  }

  // Appearance is an aria-modal dialog, not part of the surrounding tab order.
  // Recompute the visible/enabled controls because changing an accent can
  // enable or disable its reset button while this dialog remains open.
  function activeStyleDialog() {
    return styleModal && !styleModal.hidden
      ? styleModal.querySelector('[role="dialog"][aria-modal="true"]') : null;
  }

  function styleTabStops(dialog) {
    return Array.prototype.filter.call(
      dialog.querySelectorAll('a[href],button,input,select,textarea,[tabindex]'),
      function (node) {
        return node.tabIndex >= 0 && !node.matches(":disabled") &&
          !node.closest("[inert],[hidden]") && node.getClientRects().length > 0 &&
          getComputedStyle(node).visibility === "visible";
      }
    );
  }

  function styleKeyboard(event) {
    var dialog = activeStyleDialog();
    if (!dialog) return;
    if (event.key === "Escape") {
      event.preventDefault();
      // Do not close a background navigation menu or other page control.
      event.stopImmediatePropagation();
      closeStylePanel();
      return;
    }
    if (event.key !== "Tab") return;
    var stops = styleTabStops(dialog);
    if (!stops.length) {
      event.preventDefault();
      dialog.tabIndex = -1;
      dialog.focus();
      return;
    }
    var first = stops[0], last = stops[stops.length - 1], active = document.activeElement;
    if (stops.indexOf(active) === -1 || (!event.shiftKey && active === last) ||
        (event.shiftKey && active === first)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  function keepStyleFocus(event) {
    var dialog = activeStyleDialog();
    if (!dialog || dialog.contains(event.target)) return;
    var first = styleTabStops(dialog)[0];
    if (first) first.focus({ preventScroll: true });
    else {
      dialog.tabIndex = -1;
      dialog.focus({ preventScroll: true });
    }
  }

  function ensureControls() {
    var topbar = document.querySelector(".topbar-inner");
    if (!topbar) return;
    if (topbar.querySelector(".pp-controls")) return;
    var wrap = document.createElement("div");
    wrap.className = "pp-controls";

    var styleBtn = document.createElement("button");
    styleBtn.type = "button";
    styleBtn.className = "pp-icon-btn";
    styleBtn.setAttribute("data-style-btn", "1");
    styleBtn.setAttribute("aria-label", T("Оформление", "Appearance", "外观"));
    styleBtn.title = "Theme / Тема / 主题";
    styleBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1.3a2.7 2.7 0 0 0 0-5.4H12a2.2 2.2 0 0 1 0-4.4h4.7A4.3 4.3 0 0 0 21 7.3 4.3 4.3 0 0 0 16.7 3H12z"/><circle cx="7.2" cy="8.2" r="1.1" fill="currentColor" stroke="none"/><circle cx="10" cy="5.6" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.4" cy="5.6" r="1.1" fill="currentColor" stroke="none"/><circle cx="17.2" cy="8.2" r="1.1" fill="currentColor" stroke="none"/></svg>';
    styleBtn.addEventListener("click", openStylePanel);
    wrap.appendChild(styleBtn);

    var langBtn = document.createElement("select");
    langBtn.className = "pp-icon-btn pp-lang pp-lang-select";
    langBtn.setAttribute("data-lang-select", "1");
    langBtn.setAttribute("aria-label", "Язык");
    langBtn.title = "Language / Язык / 语言";
    [["ru", "РУ"], ["en", "EN"], ["zh", "中文"]].forEach(function (pair) {
      var opt = document.createElement("option");
      opt.value = pair[0];
      opt.textContent = pair[1];
      langBtn.appendChild(opt);
    });
    langBtn.value = getLang();
    langBtn.setAttribute("data-current-lang", getLang());
    var languageNotice, languageNoticeTimer;
    function cancelLanguageReload(current, messages, journal) {
      langBtn.value = current;
      var message = messages[current] || messages.ru;
      var journalStatus = journal && document.getElementById("pc-status");
      if (journalStatus && typeof journal.showNotice === "function") {
        journalStatus.textContent = message;
        journalStatus.setAttribute("data-state", "warning");
        journal.showNotice(message, true);
        return;
      }
      if (!languageNotice) {
        languageNotice = document.createElement("div");
        languageNotice.className = "pp-toast is-on";
        languageNotice.setAttribute("role", "status");
        document.body.appendChild(languageNotice);
      }
      languageNotice.hidden = false;
      languageNotice.textContent = message;
      clearTimeout(languageNoticeTimer);
      languageNoticeTimer = setTimeout(function () { languageNotice.hidden = true; }, 8000);
    }
    langBtn.addEventListener("change", function () {
      var next = langBtn.value;
      if (window.PP_KNOWLEDGE_LOCALE && window.PP_KNOWLEDGE_LOCALE.request) {
        window.PP_KNOWLEDGE_LOCALE.request(next);
        return;
      }
      var pageLanguage = document.documentElement.lang;
      var current = /^(ru|en|zh)$/.test(pageLanguage) ? pageLanguage : getLang();
      var journal = window.PP_CLASSROOM_APP;
      if (window.PP_PROTOCOL && window.PP_PROTOCOL.hasUnsavedChanges()) {
        cancelLanguageReload(current, {
          ru: "Язык не изменён. В протоколе есть несохранённые изменения. Скопируйте или распечатайте черновик до перезагрузки.",
          en: "Language unchanged. The protocol has unsaved changes. Copy or print the draft before reloading.",
          zh: "语言未切换。记录有未保存的更改。请在刷新前复制或打印草稿。"
        });
        return;
      }
      if (journal && journal.isTemporary() && journal.getState().sessions.length) {
        cancelLanguageReload(current, {
          ru: "Язык не изменён: записи журнала пока только в этой вкладке. В разделе «Экспорт и резервные копии» нажмите «Резервная копия JSON» и проверьте скачанный файл до перезагрузки.",
          en: "Language unchanged: some journal records are stored only in this tab. Under Export and backups, choose JSON backup and check the downloaded file before reloading.",
          zh: "语言未切换：日志记录仍只保存在此标签页。请在“导出与备份”中选择“JSON 备份”，确认下载的文件后再重新加载。"
        }, journal);
        return;
      }
      if (next !== current && window.PP_TEST_PAGE && window.PP_TEST_PAGE.hasUnsavedAnswers() &&
          !window.confirm(T("Смена языка перезагрузит страницу. Ответы текущего теста будут потеряны. Продолжить?",
            "Changing the language reloads the page. Answers in the current test will be lost. Continue?",
            "切换语言将重新加载页面，当前测验的答案会丢失。是否继续？"))) {
        cancelLanguageReload(current, {
          ru: "Язык не изменён. Ответы текущего теста сохранены в этой вкладке.",
          en: "Language unchanged. Your current test answers remain in this tab.",
          zh: "语言未切换。当前测验的答案仍保留在此标签页。"
        });
        return;
      }
      if (next !== current && window.PP_TEST_PAGE && window.PP_TEST_PAGE.hasUnsavedBuilder() &&
          !window.confirm(T("Смена языка перезагрузит страницу. Изменённые настройки конструктора теста будут потеряны. Продолжить?",
            "Changing the language reloads the page. Changes to the test builder settings will be lost. Continue?",
            "切换语言将重新加载页面，已修改的组卷设置会丢失。是否继续？"))) {
        cancelLanguageReload(current, {
          ru: "Язык не изменён. Настройки конструктора теста остались в этой вкладке.",
          en: "Language unchanged. Your test builder settings remain in this tab.",
          zh: "语言未切换。组卷设置仍保留在此标签页。"
        });
        return;
      }
      if (next !== current && window.PP_SCENARIO_PAGE && window.PP_SCENARIO_PAGE.isAssignedExamActive()) {
        cancelLanguageReload(current, {
          ru: "Язык не изменён: идёт экзаменационное задание. Завершите его или явно выйдите из попытки, прежде чем менять язык.",
          en: "Language unchanged: an assigned exam is in progress. Finish it or explicitly exit the attempt before changing language.",
          zh: "语言未切换：当前正在执行考试任务。请先完成或明确退出本次考试，再切换语言。"
        });
        return;
      }
      if (next !== current && window.PP_SCENARIO_PAGE && window.PP_SCENARIO_PAGE.isTimedPracticeActive()) {
        cancelLanguageReload(current, {
          ru: "Язык не изменён: идёт тренировка на время. Завершите её или явно выйдите из попытки, прежде чем менять язык.",
          en: "Language unchanged: the timed practice countdown is running. Finish or explicitly exit before changing language.",
          zh: "语言未切换：限时练习正在计时。请先完成或明确退出本次练习，再切换语言。"
        });
        return;
      }
      if (next !== current && window.PP_SCENARIO_PAGE && window.PP_SCENARIO_PAGE.hasUnsavedPractice() &&
          !window.confirm(T("Смена языка перезагрузит страницу. Путь текущей тренировки и личная заметка будут потеряны. Продолжить?",
            "Changing the language reloads the page. The current practice route and private note will be lost. Continue?",
            "切换语言将重新加载页面，当前练习路径和个人笔记会丢失。是否继续？"))) {
        cancelLanguageReload(current, {
          ru: "Язык не изменён. Текущая тренировка и личная заметка остались в этой вкладке.",
          en: "Language unchanged. Your current practice and private note remain in this tab.",
          zh: "语言未切换。当前练习和个人笔记仍保留在此标签页。"
        });
        return;
      }
      if (next !== current && window.PP_LEARNER_PAGE && window.PP_LEARNER_PAGE.hasUnsavedDraft() &&
          !window.confirm(T("Смена языка перезагрузит страницу. Несохранённое задание, код и настройки будут потеряны. Ранее открытое задание может появиться снова. Продолжить?",
            "Changing the language reloads the page. The unsaved assignment, code and settings will be lost. A previously started assignment may reappear. Continue?",
            "切换语言将重新加载页面，尚未保存的任务、代码和设置会丢失。之前开始的任务可能再次显示。是否继续？"))) {
        cancelLanguageReload(current, {
          ru: "Язык не изменён. Текущее задание и код остались в этой вкладке.",
          en: "Language unchanged. Your current assignment and code remain in this tab.",
          zh: "语言未切换。当前任务和代码仍保留在此标签页。"
        });
        return;
      }
      try {
        localStorage.setItem(LANG_KEY, next);
        if (localStorage.getItem(LANG_KEY) !== next) throw new Error("Language preference not confirmed");
      }
      catch (error) {
        cancelLanguageReload(current, {
          ru: "Не удалось подтвердить сохранение настройки. Язык страницы не изменён.",
          en: "The setting could not be confirmed. The page language has not changed.",
          zh: "无法确认设置已保存，页面语言未更改。"
        }, journal);
        return;
      }
      location.reload();
    });
    wrap.appendChild(langBtn);

    topbar.appendChild(wrap);
  }

  var transTimer = null;

  // Reverse learning-search results and status already use the catalogue's
  // selected language and explicitly opt out of generic text translation.
  // Avoid a complete document walk for those particular mutations, while
  // retaining nested translation overrides and media-path rewriting.
  function needsScheduledTranslation(mutation) {
    if (!mutation.addedNodes.length) return false;
    var target=mutation.target;
    if (currentFile() !== "reference.html" || !target.closest ||
        !target.closest('#reference-learning[translate="no"]') ||
        !target.closest('#ref-reverse-results,#ref-reverse-status')) return true;
    return Array.prototype.some.call(mutation.addedNodes,function(node){
      if (node.nodeType === 3) return translationAllowed(target);
      if (node.nodeType !== 1 || translationAllowed(node)) return true;
      var explicitOrMedia='[translate="yes" i],[translate=""],img[src]';
      return node.matches(explicitOrMedia) || !!node.querySelector(explicitOrMedia);
    });
  }

  function scheduleTranslate() {
    if (transTimer) return;
    transTimer = setTimeout(function () {
      transTimer = null;
      if (getLang() === "ru") return;
      translating = true;
      try {
        walk(document.body);
        rewriteMedia();
        applyTitle();
      } finally {
        translating = false;
      }
    }, 80);
  }

  var zhDictionaryLoad = null;

  function ensureZh(done) {
    if (window.PP_I18N_ZH && typeof window.PP_I18N_ZH === "object" &&
        Object.keys(window.PP_I18N_ZH).length > 0) {
      AUTO_ZH = window.PP_I18N_ZH;
      done();
      return;
    }

    // Load the dictionary as JSON first. This avoids executing a large
    // generated script and gives the browser a verifiable HTTP/JSON response.
    // Keep the legacy script as a fallback for older deployments.
    if (!zhDictionaryLoad) {
      window.__ppZhLoadDiagnostics = {
        source: null,
        jsonStatus: null,
        scriptStatus: null,
        error: null
      };
      zhDictionaryLoad = window.PP_TRUST.data("js/i18n-zh.json?v=9.73").then(function (response) {
        window.__ppZhLoadDiagnostics.jsonStatus = response.status;
        if (!response.ok) throw new Error("Chinese dictionary JSON HTTP " + response.status);
        return response.json();
      }).then(function (dictionary) {
        if (!dictionary || typeof dictionary !== "object" ||
            Object.keys(dictionary).length === 0 ||
            !Object.prototype.hasOwnProperty.call(dictionary, "Главная")) {
          throw new Error("Chinese dictionary JSON is empty or missing navigation keys");
        }
        AUTO_ZH = dictionary;
        window.PP_I18N_ZH = dictionary;
        window.__ppZhLoadDiagnostics.source = "json";
      }).catch(function (jsonError) {
        window.__ppZhLoadDiagnostics.error = String(jsonError && jsonError.message || jsonError);
        return new Promise(function (resolve) {
          var el = document.createElement("script");
          el.integrity = window.PP_TRUST.hash("js/i18n-zh.js");
          el.src = "js/i18n-zh.js" + (location.protocol === "file:" ? "" : "?v=9.72");
          el.setAttribute("data-i18n-zh", "1");
          el.onload = function () {
            var dictionary = window.PP_I18N_ZH;
            if (dictionary && typeof dictionary === "object" && Object.keys(dictionary).length > 0) {
              dictionary["Справочник"] = dictionary["Справочник"] || "急救手册";
              AUTO_ZH = dictionary;
              window.__ppZhLoadDiagnostics.source = "script-fallback";
            } else {
              window.__ppZhLoadDiagnostics.error += "; fallback script did not expose a dictionary";
              zhDictionaryLoad = null;
            }
            resolve();
          };
          el.onerror = function () {
            window.__ppZhLoadDiagnostics.scriptStatus = "load-error";
            window.__ppZhLoadDiagnostics.error += "; fallback script failed to load";
            zhDictionaryLoad = null;
            resolve();
          };
          document.head.appendChild(el);
        });
      });
    }

    zhDictionaryLoad.then(done);
  }

  function ensureEn(done) {
    if (window.PP_I18N && typeof window.PP_I18N === "object") {
      AUTO = window.PP_I18N;
      done();
      return;
    }
    var tag = document.querySelector("script[data-i18n-en]");
    if (tag) {
      tag.addEventListener("load", function () {
        AUTO = window.PP_I18N || {};
        done();
      });
      tag.addEventListener("error", done);
      return;
    }
    var el = document.createElement("script");
    el.integrity = window.PP_TRUST.hash("js/i18n.js");
          el.src = "js/i18n.js" + (location.protocol === "file:" ? "" : "?v=9.26");
    el.setAttribute("data-i18n-en", "1");
    el.onload = function () { AUTO = window.PP_I18N || {}; done(); };
    el.onerror = done;
    document.head.appendChild(el);
  }

  function playSplash() {
    var root = document.documentElement;
    if (!root.classList.contains("pp-splash-pending")) return;
    var lang = getLang();
    var copy = lang === "en"
      ? ["For a police officer", "First aid", "The shield outside. The knowledge within."]
      : lang === "zh"
        ? ["面向警务人员", "急救", "盾在外。知识在内。"]
        : ["Сотруднику полиции", "Первая помощь", "Щит снаружи. Знание внутри."];
    var splash = document.createElement("div");
    splash.className = "pp-splash";
    splash.innerHTML =
      '<div class="pp-splash-stage">' +
        '<svg class="pp-splash-mark" viewBox="0 0 120 150" aria-hidden="true">' +
          '<path class="pp-splash-shield" d="M60 6 L110 22 V70 C110 104 88 126 60 144 C32 126 10 104 10 70 V22 Z"/>' +
          '<path class="pp-splash-book" d="M60 58 V104"/>' +
          '<path class="pp-splash-book" d="M60 64 C49 55 33 57 22 68 V102 C35 91 49 91 60 102"/>' +
          '<path class="pp-splash-book" d="M60 64 C71 55 87 57 98 68 V102 C85 91 71 91 60 102"/>' +
        "</svg>" +
        '<p class="pp-splash-copy pp-splash-kicker"></p>' +
        '<p class="pp-splash-copy pp-splash-title"></p>' +
        '<p class="pp-splash-copy pp-splash-line"></p>' +
      "</div>";
    var nodes = splash.querySelectorAll(".pp-splash-copy");
    for (var i = 0; i < nodes.length; i++) nodes[i].textContent = copy[i];
    document.body.appendChild(splash);
    var left = false;
    function finish() {
      splash.remove();
      root.classList.remove("pp-splash-pending");
      root.classList.remove("pp-splash-leaving");
      document.removeEventListener("keydown", onKey);
    }
    function leave() {
      if (left) return;
      left = true;
      root.classList.add("pp-splash-leaving");
      splash.classList.add("is-leaving");
      var mark = splash.querySelector(".pp-splash-mark");
      var target = document.querySelector(".brand-mark");
      if (mark && target && target.getClientRects().length) {
        var from = mark.getBoundingClientRect();
        var to = target.getBoundingClientRect();
        var dx = (to.left + to.width / 2) - (from.left + from.width / 2);
        var dy = (to.top + to.height / 2) - (from.top + from.height / 2);
        var scale = Math.max(0.08, to.width / from.width);
        requestAnimationFrame(function () {
          mark.style.transform = "translate(" + dx + "px," + dy + "px) scale(" + scale + ")";
        });
      }
      setTimeout(finish, 340);
    }
    function onKey(e) {
      if (e.key === "Escape" || e.key === "Enter" || e.key === "Tab") {
        // Native keyboard focus must not land behind the decorative overlay.
        // Keep the key's own browser action, but remove the intro right away.
        left = true;
        finish();
      }
    }
    splash.addEventListener("click", leave);
    document.addEventListener("keydown", onKey);
    setTimeout(leave, 1220);
  }

  function init() {
    buildStylePanel();
    applyStyle();
    ensureControls();
    var lang = getLang();
    if (window.PP_KNOWLEDGE_LOCALE && window.PP_KNOWLEDGE_LOCALE.request) {
      applyLang();
      applyTheme();
      document.addEventListener("pp:knowledge-locale", function () {
        closeStylePanel();
        if (styleModal) styleModal.remove();
        styleModal = null;
        styleLastFocus = null;
        buildStylePanel();
        applyTheme();
        applyStyle();
      });
    } else if (lang === "en") {
      ensureEn(function () {
        applyLang();
        applyTheme();
      });
    } else if (lang === "zh") {
      ensureZh(function () {
        applyLang();
        applyTheme();
      });
    } else {
      applyLang();
      applyTheme();
    }
    if (typeof MutationObserver !== "undefined" &&
        !(window.PP_KNOWLEDGE_LOCALE && window.PP_KNOWLEDGE_LOCALE.request)) {
      var mo = new MutationObserver(function (mutations) {
        if (translating) return;
        for (var i = 0; i < mutations.length; i++) {
          if (needsScheduledTranslation(mutations[i])) {
            scheduleTranslate();
            return;
          }
        }
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      var onScheme = function () { if (getTheme() === "auto") applyTheme(); };
      if (mq.addEventListener) mq.addEventListener("change", onScheme);
      else if (mq.addListener) mq.addListener(onScheme);
    }
    if (reduceMotion) {
      if (reduceMotion.addEventListener) reduceMotion.addEventListener("change", syncStylePanel);
      else if (reduceMotion.addListener) reduceMotion.addListener(syncStylePanel);
    }
    window.addEventListener("pageshow", function (event) { if (event.persisted) restoreMotion(); });
    window.addEventListener("storage", function (event) {
      if (!event.key || event.key === MOTION_KEY || event.key === SPLASH_KEY) restoreMotion();
    });
    document.addEventListener("keydown", styleKeyboard, true);
    document.addEventListener("focusin", keepStyleFocus, true);
  }

  // The three explicit tab titles, and two short neutral page headings,
  // do not require the large asynchronous language dictionary. Applying
  // these known UI labels at script initialization avoids another late
  // heading reflow when that dictionary arrives. Preserve original text
  // via the same walker used by the normal translation lifecycle.
  if (getLang() !== "ru" && /^(reference|field|memo)\.html$/.test(currentFile())) {
    applyTitle();
    if (currentFile() !== "reference.html") {
      var pageHeading = document.querySelector("main h1");
      if (pageHeading) walk(pageHeading);
    }
  }

  // Existing static bilingual leaf labels do not depend on the asynchronous
  // dictionary or catalogue. Keep the original source for atomic knowledge
  // locale restores; no markup, form values, or translated prose is guessed.
  var earlyAtlasLang = getLang();
  if (earlyAtlasLang === "en" || earlyAtlasLang === "zh") {
    document.querySelectorAll("[data-atlas-en][data-atlas-zh]").forEach(function (el) {
      if (el.childElementCount || !translationAllowed(el)) return;
      var value = el.getAttribute("data-atlas-" + earlyAtlasLang);
      if (value === null) return;
      if (!el.hasAttribute("data-atlas-ru")) el.setAttribute("data-atlas-ru", el.textContent);
      if (el.textContent !== value) el.textContent = value;
    });
  }

  // Style and theme are applied in the same synchronous startup task;
  // accent computation belongs after both attributes have been selected.
  applyStyle(true);
  applyTheme();
  playSplash();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.PP_SETTINGS = { getLang: getLang, getTheme: getTheme, applyLang: applyLang, translate: function (t) { return translateString(t); } };
})();
