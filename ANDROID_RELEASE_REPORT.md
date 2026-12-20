# Отчёт о подготовке Android 4.9

## Доступный релиз и состояние APK 4.9

Последний опубликованный релиз в проверенном списке GitHub Releases — **v4.7**. Для него опубликован файл `pervaya-pomoshch-4.7.apk` размером 44 175 415 байт. Проверка охватывала метаданные GitHub, без скачивания файла и проверки его сертификата. [Релиз v4.7](https://github.com/clashroalartemon-max/first-aid-multitool/releases/tag/v4.7)

Для **4.9** проверены исходники и шаги CI. В Gradle указаны идентификатор приложения `ru.firstaid.police`, версия `4.9`, код версии `31` и минимальная версия Android 7.0 (API 24). Подписанный постоянным ключом APK 4.9, его сертификат и установка на физическом устройстве пока не подтверждены. [Настройки Gradle](https://github.com/clashroalartemon-max/first-aid-multitool/blob/android/release-4.9-signing/android/app/build.gradle)

## Что проверено в GitHub Actions

| Проверка | Результат | Источник |
| --- | --- | --- |
| PR #130, подготовка 4.9 | Синхронизация сайта, проверка синтаксиса JavaScript и `assembleDebug` завершились успешно. Шаги подписи Release, сборки Release, проверки и загрузки Release пропущены. Единственный артефакт этого запуска содержит APK варианта Debug. | [Запуск 50510327745](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/50510327745), [debug-артефакт](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/50510327745/artifacts/17317904839) |
| Ветка выпуска до открытия PR #130 | Две предыдущие попытки остановились с сообщением `FIRSTAID_KEYSTORE_BASE64 is missing`. Это состояние на момент тех запусков. | [Запуск 50510124599](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/50510124599), [запуск 50510117550](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/50510117550) |
| PR #83, первоначальный WebView-тест | В истории ветки восемь неуспешных запусков. Один из последних завершился тайм-аутом запуска эмулятора, следующий загрузил эмулятор в программном режиме, но процесс инструментации завершился аварийно и выполнил 0 тестов. Для последнего коммита PR запуск Actions не найден. | [PR #83](https://github.com/clashroalartemon-max/first-aid-multitool/pull/83), [тайм-аут](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/49340866106), [сбой инструментации](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/49353945219) |
| PR #131, исходный запуск | Debug APK собрался, но тест не стартовал из-за отсутствия доступного KVM на раннере. | [Запуск 50548041564](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/50548041564) |
| PR #131, повторный запуск с программной эмуляцией | Debug APK и тестовый APK собраны. На момент проверки шаг WebView-теста шёл, завершение теста ещё не подтверждено. | [Запуск 50548247979](https://github.com/clashroalartemon-max/first-aid-multitool/actions/runs/50548247979) |

PR #131 сохраняет проверку WebView отдельно от выпуска. Тест рассчитан на Android 35 и проверяет точный локальный адрес стартовой страницы, русскую разметку, нижнюю навигацию Android, чтение JSON алгоритма и ограничения WebView. В сводке CI фиксируются коммиты Android и сайта. Для выпуска потребуется выбранный стабильный коммит сайта и повторная проверка APK после интеграции.

## Условия выпуска 4.9

1. Владелец подтверждает действующий постоянный ключ и его отдельно записанный SHA-256 отпечаток сертификата. Если прежний ключ действительно утрачен и подходящего постоянного ключа ещё нет, владелец один раз создаёт ключ на доверенном устройстве. Две независимые зашифрованные резервные копии нужно проверить восстановлением до запуска выпуска. [Инструкция для владельца](docs/android-signing-from-android.md)
2. Владелец настраивает секреты `FIRSTAID_KEYSTORE_BASE64`, `FIRSTAID_KEYSTORE_PASSWORD`, `FIRSTAID_KEY_ALIAS` и `FIRSTAID_KEY_PASSWORD` через GitHub Actions. Требуемый псевдоним ключа — `firstaid-release`. Для уже существующего хранилища используйте его реальный формат и параметры. `keytool` современных JDK по умолчанию создаёт PKCS#12 даже при суффиксе `.jks`. Для PKCS#12 в роли пароля ключа обычно используется пароль хранилища. [Документация keytool](https://docs.oracle.com/en/java/javase/17/docs/specs/man/keytool.html)
3. После проверки CI и включения согласованных изменений владелец запускает `android-build.yml` вручную с ветки `android/release-4.9-signing`. В успешном запуске нужно сверить сертификат APK с отдельно сохранённым отпечатком и зафиксировать SHA-256 файла. Имя артефакта подписанной сборки — `firstaid-android-4.9-release`. [Workflow](https://github.com/clashroalartemon-max/first-aid-multitool/blob/android/release-4.9-signing/.github/workflows/android-build.yml)
4. До публикации нужно проверить подписанный файл, пакет, версию и установку на физическом Android. Для установки поверх старой версии Android сравнивает сертификаты. При смене сертификата сначала проверьте экспорт локальных данных и установку на отдельном устройстве. [Руководство по установке](APK_INSTALLATION_GUIDE.md) · [Документация Android](https://developer.android.com/studio/publish/app-signing)

Содержимое секретов, наличие проверенных резервных копий и физическое устройство требуют подтверждения владельца. APK 4.9 можно распространять после выполнения условий выпуска.
