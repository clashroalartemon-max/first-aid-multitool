# Atlas16 — early existing explicit static labels, measured improvement

Prototype based on exact signed .13 baseline from Atlas15 and privately signed `2026.12.29.13` candidate pin d14b89b37d91f341b911c18d789b071fa54bf0437400dad089cbf07bfb029b1f. Only 14 added lines in `js/settings.js` (SHA 9b27791f18077ac4054cfee7a1157ad2084b44b019304e464c263414598f5b6a), same already-existing bilingual leaf attributes are applied at existing settings-script execution instead of waiting for later UI/catalogue mount. If the requested locale value is absent, has child markup or inherits `translate=no`, the early pass leaves the element alone. The original text is kept in `data-atlas-ru` for exact language rollback; existing dictionary, content, normal UI localizer, live catalogue atomic switch, teacher/learner guards and storage are unchanged. No inverted text, arbitrary height, hidden content, font reduction, or new clinical/legal translations. No publication or shared edit by this agent.

## Comparative browser evidence

Same exact cold synthetic conditions as Atlas15: fresh Chromium 390×844 CSS px, no input, 500ms fonts/i18n delay, no external network, no SW, 21 routes × 3 locales = 63 initial, then two readings each of 16 initial baseline failures = 32. **95 measurements for each version.** Baseline 49/95 <=.1; candidate 61/95 <=.1 (both full-load sum and maximum CLS session window). Initial 47/63→52/63; no new initial threshold failure, no overflow, no navigation errors and all 63 final document titles match baseline exactly. This is a bounded lab observation, not field Web Vitals or medical review. Worst session-window value was .2934 baseline and .3041 prototype: not a sitewide CLS solution.

|Route|Locale|Baseline CLS sum (3)|Prototype CLS sum (3)|Prototype ≤.1|
|---|---|---|---|---:|
|npa.html|en|0.1197, 0.1197, 0.1197|0.1207, 0.1194, 0.1194|0/3|
|npa.html|zh|0.1836, 0.1836, 0.1836|0.1836, 0.1836, 0.1836|0/3|
|alg.html|en|0.1052, 0.1647, 0.1649|0.0165, 0.0165, 0.0165|3/3|
|alg.html|zh|0.3033, 0.3032, 0.3034|0.3034, 0.3041, 0.3041|0/3|
|method.html|en|0.2775, 0.2759, 0.2759|0.1172, 0.2769, 0.2769|0/3|
|method.html|zh|0.2934, 0.2948, 0.2934|0.2948, 0.2948, 0.2948|0/3|
|special-conditions.html|zh|0.1806, 0.1808, 0.1806|0.0002, 0.0002, 0.0002|3/3|
|international.html|en|0.1060, 0.1278, 0.1058|0.0003, 0.0002, 0.1058|2/3|
|international.html|zh|0.1619, 0.1619, 0.1619|0.0002, 0.0002, 0.0002|3/3|
|tools.html|zh|0.1457, 0.1458, 0.1468|0.1467, 0.1468, 0.1458|0/3|
|learner.html|zh|0.2036, 0.2039, 0.2039|0.2036, 0.2039, 0.2039|0/3|
|progress.html|en|0.2155, 0.2155, 0.1636|0.1637, 0.1636, 0.1259|0/3|
|progress.html|zh|0.2274, 0.1848, 0.1858|0.1847, 0.1846, 0.1847|0/3|
|guide.html|en|0.1246, 0.0968, 0.0968|0.0969, 0.0969, 0.0968|3/3|
|guide.html|zh|0.2165, 0.2167, 0.2167|0.2161, 0.2165, 0.2165|0/3|
|about.html|zh|0.2397, 0.2413, 0.2398|0.2398, 0.2414, 0.2414|0/3|

Reliable three-for-three measured improvement: algorithm EN .1052–.1649→.0165; special-conditions ZH .1806–.1808→.00024; international ZH .1619→.00017. International EN 2/3 .00021–.0003, 1/3 .10576; body-end settings may arrive after first paint (observed H1/lead/warning shift at 1109ms). Guide EN was already noisy (.1246 then two .0968); its 3/3 pass is not credited as a reliable correction. Remaining slow-dictionary main content (NPA, method, tools, learner, progress, guide ZH, about and alg ZH) is not addressed by existing static explicit labels. No stronger claim.

### Small navigation-load sample

Eight additional exact-baseline loads on four affected route/locale pairs, compared with corresponding two prototype repeats, same nominal delays. `loadEventEnd` and `domContentLoadedEventEnd` are local synthetic wall times; unrelated container load varies, comparison is descriptive, not a causal speed benchmark.

|Route|Locale|Median baseline loadEventEnd ms|Median prototype loadEventEnd ms|
|---|---|---:|---:|
|alg.html|en|2103|841|
|special-conditions.html|zh|1240|824|
|international.html|en|1769|1041|
|international.html|zh|967|1038|

No generalized load-speed improvement is asserted. Raw timings include `responseEnd`, `domContentLoaded`, and `load`; later asynchronous dictionary work can occur after the load event itself.

## Regression evidence

- Actual Chromium six checks: cold EN/ZH on both knowledge pages before catalogue completes, exact original Russian source attributes retained, switch back to Russian byte-equivalent static text, no overflow (4/4); missing EN and ZH dictionary still renders explicit translated nav and visible/nonempty original fallback text (2/2).
- Existing actual knowledge-live-locale browser test PASS: both RU→EN→RU→ZH→RU, no navigation, atomic failure and trust state, preserved consented progress and appearance, mobile, settings, search, ordinary reload behavior.
- Existing teacher locale drafts browser PASS: RU→EN→ZH→RU pending-save veto, localized source disclosure, temporary journal veto, exact saved draft bytes, one native confirmation, focus, reload cancellation, discard and recovery.
- Existing localization tests PASS: 441 teacher/learner required EN/ZH strings, knowledge source ID/content parity/completeness. No translation content changed.

Use original Atlas15 scan script for first 63; the included comparison script adds navigation timing and repeat jobs. Existing tests ran on privately signed candidate. Root should integrate the exact source only if desired, re-sign and run full CI before publication. This is not a certification or a substitute for real device/field testing.
