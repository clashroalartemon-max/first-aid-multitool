# Медицинская сверка: реестр и пакет на независимую проверку

Срез 20.12.2026 UTC. Это рабочая запись, **не медицинское заключение и не сертификация**. Содержательная проверка всех русских, английских и китайских формулировок не завершена. Высокорисковые пункты не закрываются автоматическими тестами.

Текущая очередь [RU](data/medical-review.json) · [EN](en/data/medical-review.json) · [ZH](zh/data/medical-review.json).

В реестре этого дерева семь записей в каждом языке: **пять ожидают независимой проверки** (`review_required`) — MED-CLIN-001, MED-CLIN-002, MED-CLIN-003, MED-CLIN-008 и MED-REF-002. MED-LAW-001 и MED-REF-001 имеют редакционную отметку `corrected`; она не является клиническим или юридическим заключением. Дата реестра и дата добавления строки не подтверждают внешнюю проверку.

25.12.2026 недопустимый статус `confirmed` с этих пяти пунктов снят. Сверка источников записана, учебные формулировки не переписывались, формального закрытия нет. Пакет: [evidence-20261225](docs/contest/evidence-20261225/README.md).

| Пункт | Статус | Предмет внешней проверки |
|---|---|---|
| MED-CLIN-001 · отравление через рот | `review_required` | Токсиколог и специалист по первой помощи сверяют применимость материала; юрист отделяет норму от учебного пояснения. |
| MED-CLIN-002 · укус змеи | `review_required` | Сверить применимость источников по ситуации и аудитории; проверить все языки. |
| MED-CLIN-003 · критерии начала СЛР | `review_required` | Сверить формулировки, задания и обратную связь. Исторический `corrected` из #129 не применяется к этому дереву. |
| MED-CLIN-008 · открытая рана грудной клетки | `review_required` | Сверить статью, алгоритм, задания, изображения и переводы. Не подменять темой MED-CLIN-004 из #129. |
| MED-REF-002 · источники пояснений | `review_required` | Сверить основания, редакции и контекст в [юридическом аудите](LEGAL_AUDIT.md). |

Пока нет подписи по конкретному SHA, языкам и выбранным заданиям, не считать спорные материалы допущенными к самостоятельному применению или оцениванию. Технические тесты и редакционные исправления допуск не заменяют. См. [лист допуска содержания](docs/contest/rc-reviewer-crosswalk.md).

Исторические срезы для сравнения: [публичная база c373b490](https://github.com/clashroalartemon-max/first-aid-multitool/blob/c373b49078caed560e949923e4f1025e43207dff/data/medical-review.json), [кандидат #129](https://github.com/clashroalartemon-max/first-aid-multitool/blob/9183a0e8bfacbe20736619931b7158a9b540ab24/data/medical-review.json), [открытая экспертиза #58](https://github.com/clashroalartemon-max/first-aid-multitool/issues/58). Пакет для рецензента: [карта проверки](docs/contest/medical.md) и [форма заключения](docs/contest/medical-legal-review-pack-2026-12-18.md).

Первичные направления сверки: [Минздрав России — пособие о порядке первой помощи](https://minzdrav.gov.ru/system/attachments/attaches/000/080/129/original/%D0%A3%D1%87%D0%B5%D0%B1%D0%BD%D0%BE%D0%B5_%D0%BF%D0%BE%D1%81%D0%BE%D0%B1%D0%B8%D0%B5_%D0%B4%D0%BB%D1%8F_%D0%BF%D1%80%D0%B5%D0%BF%D0%BE%D0%B4%D0%B0%D0%B2%D0%B0%D1%82%D0%B5%D0%BB%D0%B5%D0%B9.pdf?1766135279), [ERC Guidelines 2025](https://www.erc.edu/science-research/guidelines/guidelines-2025/guidelines-2025-english), [IFRC Guidelines 2025](https://www.ifrc.org/document/ifrc-international-first-aid-resuscitation-and-education-guidelines-2025). Международные рекомендации не подменяют национальную норму. Подписанного заключения нет.
