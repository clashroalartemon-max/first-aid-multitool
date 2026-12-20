# Отчёт о выпуске Android

Публично подтверждён только [APK v4.7](https://github.com/clashroalartemon-max/first-aid-multitool/releases/download/v4.7/pervaya-pomoshch-4.7.apk): пакет `ru.firstaid.police`, versionCode 24, 44 175 415 байт, скачивание без входа. У файла один подписант; apksigner подтвердил v2/v3. SHA-256: `fa619d0aa9dcf6f107dee6ae817d33afaa3e28851998c3842208ad4bf6347f04`.

| Сценарий кандидата | Android 15, debug, веб `ccc5089c` |
|---|---|
| Учебное задание и печать | [50607884151](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/50607884151): на Android `ec841bc` импорт, запуск и системная печать только листа прошли отдельными тестами. |
| Резервная копия журнала | [50609592076](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/50609592076): на `c4da18d` подтверждены точные исходные байты, чтение из записанного URI и отмена без записи при контролируемом выборе назначения. Чистый перенос — [#143](https://github.com/clashroalartemon-max/first-aid-multitool/pull/143), три файла идентичны; временный workflow из #142 не перенесён. |

До публичного 4.9: закрепить точный проверенный веб-SHA, подтвердить совместимость ключа с v4.7, на физическом устройстве проверить установку/обновление без потери данных, ручной выбор и сохранение, навигацию и офлайн. Только после приёмки опубликовать подписанный APK, его SHA-256 и проверенную прямую ссылку. Debug и эмулятор эти условия не закрывают.
