# Atlas17 — existing localized text available earlier, exact content retained

Exact signed .14 baseline `firstaid-night-integrated-06`, 632/632 core hashes matched, release SHA 975543990d91ebbdca8b7323c2fc650037045b8e07a5230ba10266ca389fd8f3. Private candidate signed .14 pin 78522cf358738aea82ed93ffb016597cfb42ddea84d0f00b6398e25f14ee7198. Only six HTML pages: npa, method, tools, alg, progress, guide. 47 added static bilingual leaf labels from **already rendered exact .14 values**, 0 guessed translations; for mixed text only an inline span wraps the same original raw text, preserving all links and strong formatting. `method-intro` values exactly match signed current RU/EN/ZH `method-index.json` (the dynamic canonical loader still sets the actual intro). The existing Atlas16 static locale path applies values early. No scoring, clinical/legal content change, hiding or arbitrary padding. The original RU static raw text remains identical in all six whole HTML files (independent lxml text-content equality), and actual 60/60 targeted rendered blocks match `textContent` AND `innerText` exactly across all 18 page-locale routes. No change to dictionary, JS, source data or active production.

**Use `localized-static-markup.patch`**, not whole old HTML replacements. This is source-only contextual patch (does not contain generated pin/SRI), dry-run succeeded against latest shared current. Newer progress backup mounts and other newer sections are not in the patch context and must remain; root re-signs and checks integration. The `sources` folder contains pre-sign exact .14 reference derivatives, not a directive to overwrite newer source files.

## Real Chromium measured effect

Fresh 390×844 browser contexts, no user input, 500ms font+i18n artificial delay, no SW, local exact signed files. Six pages × three locales × 3 runs = **54 per version**, 108 total. Full-load layout-shift sum <=.1: **24/54→47/54**; 0 navigation errors, 0 document overflow, no initially passing pair became failing. All RU readings still <=.1. This is a synthetic measurement only, no field guarantee.

|Page|Locale|Baseline CLS sums (3)|Candidate CLS sums (3)|Candidate ≤.1|
|---|---|---|---|---:|
|npa.html|ru|0.0393, 0.0393, 0.0393|0.0393, 0.0393, 0.0393|3/3|
|npa.html|en|0.1197, 0.1197, 0.1207|0.0895, 0.0895, 0.0895|3/3|
|npa.html|zh|0.1836, 0.1836, 0.1836|0.1080, 0.1080, 0.1080|0/3|
|method.html|ru|0.0671, 0.0671, 0.0671|0.0671, 0.0696, 0.0696|3/3|
|method.html|en|0.2762, 0.2762, 0.2775|0.0933, 0.0927, 0.0933|3/3|
|method.html|zh|0.2948, 0.2934, 0.2742|0.1243, 0.1243, 0.1243|0/3|
|tools.html|ru|0.0170, 0.0180, 0.0180|0.0170, 0.0171, 0.0171|3/3|
|tools.html|en|0.0522, 0.0523, 0.0522|0.0109, 0.0109, 0.0110|3/3|
|tools.html|zh|0.1457, 0.1457, 0.1457|0.0014, 0.0013, 0.0014|3/3|
|alg.html|ru|0.0465, 0.0462, 0.0465|0.0461, 0.0462, 0.0471|3/3|
|alg.html|en|0.0165, 0.0165, 0.0165|0.0000, 0.0000, 0.0000|3/3|
|alg.html|zh|0.3041, 0.2720, 0.3041|0.0010, 0.0010, 0.1794|2/3|
|progress.html|ru|0.0159, 0.0160, 0.0160|0.0160, 0.0160, 0.0163|3/3|
|progress.html|en|0.1543, 0.1543, 0.1580|0.0226, 0.0228, 0.0225|3/3|
|progress.html|zh|0.1846, 0.1845, 0.1846|0.0517, 0.0519, 0.0515|3/3|
|guide.html|ru|0.0072, 0.0072, 0.0072|0.0072, 0.0075, 0.0072|3/3|
|guide.html|en|0.1028, 0.1028, 0.1028|0.0002, 0.0000, 0.0000|3/3|
|guide.html|zh|0.2165, 0.2161, 0.2161|0.0013, 0.0011, 0.0013|3/3|

Reliable threshold 3/3 improvements: NPA EN, method EN, tools ZH, progress EN+ZH, guide EN+ZH. Algorithm ZH 2/3 ~.0010; one .1794 due late body-end script after first paint, not declared resolved. NPA ZH reduced .1836→.108 but dynamic sidebar nav insertion moves toolbar; Method ZH .27–.29→.1243 with residual toolbar resizing/clear control. No universal CLS fix claimed; investigate residual separately as Atlas18 only with owner approval.

## Evidence and regression

Exact source capture fixture and prototype capture logs, 47 source/translation triples, 108 raw measurements and signed candidate pin retained. `night-static-leaf-capture.cjs` captures the targeted actual DOM groups; `night-static-leaf-cls.cjs` runs PerformanceObserver with job list. For text parity, match route/lang and selector; compare both fields exactly. `night-method-progress-static-locale.cjs` uses the actual browser, canonical intro, mobile keyboard article menu/search, progress opt-in/description and enlarged text. Existing regressions run on the private signed prototype: NPA provenance/unchanged links 3/3, algorithm keyboard reset/loading/failure 3/3, tools storage 15/15, guide localized training/exam recovery 3/3. Remaining exact logs appended before freeze. No qualified medical/legal endorsement is inferred.

Final regression: custom method/progress actual browser PASS 3/3 RU/EN/ZH; mobile keyboard menu opens and navigates, exact current method-index intro, absent search and clear, no-consent local state then actual opt-in, privacy description, 200% text no overflow. Existing cross-tab progress unit PASS. Maximum official session-window CLS baseline .3041→.1784; threshold count 24→47 (same as full-load sum).
