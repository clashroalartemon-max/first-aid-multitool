# Atlas18 — stable Method mobile toolbar and accessible NPA contents

Based on private signed Atlas17 `.14` exact candidate (after the static-label improvements), new private signed release pin b7c11628d3dfd6dfd43fcbcad5c36e4aa350cefcc70570b52d4c696b00cb3ea8. Source scope: `method.html`, `npa.html`, `js/npa.js`, existing `tests/glossary-npa-deeplinks.cjs` (test adaptation for actual disclosure action preserving original assertions), and new targeted browser test. No clinical/legal wording, links, source data, storage, scoring or other pages changed.

## Why the changes are real

Atlas17 remaining NPA ZH .1080: real layout-shift observer reported the entire existing toolbar moved out of view when the async contents list filled on narrow widths. A deliberate **native contents disclosure** now defaults closed on first mobile load (≤980px), open desktop. Summary uses the actual existing Section Contents label (RU/EN/ZH), with loading and failure status using existing localized wording. Main legal documents remain fully visible/accessible; opening the disclosure reveals all existing runtime links. Same-page hash navigation preserves a user's current disclosure state. No duplicated legal content, height placeholders or hidden document. Desktop presentation retains initially open contents and can be manually toggled.

Atlas17 remaining Method ZH .1243: observer captured clear button and content moving on late localized labels, because flex toolbar wrapped. At ≤600 screen CSS px existing search and clear controls use a stable `minmax(0,1fr) auto` grid. Labels remain visible, input usable, button wraps its text naturally if required, no fixed heights or font reductions; desktop unchanged. The exact already-rendered Clear/重置 label is available early; no unrelated translation changes.

## Real cold measurements

Actual Chromium fresh 390×844 contexts, same Atlas17 nominal 500ms font+i18n delay, no simulated input, SW disabled, local exact signed copies. Three repeats each, two pages × three locales =18 per version. Prior Atlas17 12/18 <=.1; candidate **18/18 <=.1**, no navigation errors/document overflow, both sums and official max-window threshold. NPA/Method ZH now repeatedly pass in this synthetic setup, not guaranteed field CLS.

|Page|Locale|Atlas17 CLS sums (3)|Atlas18 CLS sums (3)|
|---|---|---|---|
|npa.html|ru|0.0393, 0.0393, 0.0393|0.0001, 0.0001, 0.0001|
|npa.html|en|0.0895, 0.0895, 0.0895|0.0143, 0.0419, 0.0143|
|npa.html|zh|0.1080, 0.1080, 0.1080|0.0499, 0.0499, 0.0499|
|method.html|ru|0.0671, 0.0696, 0.0696|0.0341, 0.0671, 0.0341|
|method.html|en|0.0933, 0.0927, 0.0933|0.0004, 0.0004, 0.0004|
|method.html|zh|0.1243, 0.1243, 0.1243|0.0024, 0.0024, 0.0024|

## Actual interactive regression

- 9/9 RU/EN/ZH × 320/390/1365: delayed legal data load, NPA toolbar top exactly unchanged before/after, mobile first load collapsed/desktop open; real keyboard summary/link activation and original focus transfer to article, direct deep link works without opening mobile contents; summary/link 200% root text no clipping. Method both mobile grid controls remain one row, fit at normal and 200%; all widths no document overflow, search/clear actual keyboard works.
- 3/3 locales: NPA disclosure visible loading status before data response, visible exact existing load-error wording on failed response, main error visible, no phantom links, keyboard focus remains on summary.
- Existing extended glossary→NPA browser suite 3/3: deep-linked document/article visible, incoming link does not steal focus, pointer activation unchanged, keyboard Enter transfers focus to unobscured article heading. Mobile now uses the actual summary before link selection; no original check weakened. Existing exact source href/provenance browser 3/3 PASS.
- The first custom test failed because it mistakenly regarded a same-document hash update as a cold full navigation. Source unchanged; corrected test to navigate blank before new document. Both initial fail log and final successful run retained. No real navigation regression inferred.

## Integration

Use `npa-method-stable-mobile.patch` as contextual source diff (not generated SRI or pin). Dry-run exact Atlas17 and current shared tree succeeds; shared HTML heads use fuzz 1 due updated CSS integrity context, inspect insertion before `</head>`. Apply after Atlas17 to retain its existing text attrs, re-sign via root. `sources` provides exact source reference; do not overwrite newer files blindly. Add the new test to the repository and run full CI plus manual keyboard/physical device check. No production publication by this agent.
