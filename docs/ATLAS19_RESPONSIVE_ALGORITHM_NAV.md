# Atlas19 — responsive algorithm navigation, partial cold-layout improvement

Exact signed .16 baseline `firstaid-night-integrated-08`, all 633 core hashes matched, release SHA ed2af2a814bc9071435b00670c88acb3317a134024eddca27e5952cb9250f996. Final isolated candidate privately signed .16 pin c5119c7ae82a78ed909995659c605e982fa7f8e9c74ddf97f91d723f8a0f0ea8. Only scoped screen CSS in `alg.html` ≤600px. Existing translated text, links, tabs, ARIA, answer/scoring, reset and medical/legal data untouched. No new resource, JS, SW, dictionary, pin or security changes in source patch.

## Genuine problem and bounded fix

Stress held body-end settings request until after initial markup/actual font paints (~650ms hold), with 500ms fonts/dictionary. Existing Alg Chinese page heading shrank by ~115px after locale; mobile `.alg-top` navigation itself also changed 173.6→164px at 320, 164→114px at 390. Actual 200% root font left baseline tab font at fixed 15px. The candidate makes explicit responsive tab tracks sized relative to font (three tabs in one row at normal 320/390, natural 3-row reflow at enlarged text), 58px real touch controls accommodate existing labels without reducing typography; wraps text naturally and uses relative 0.9375rem tab / 0.8125rem privacy labels. Existing privacy/reset flex row uses a font-relative basis, wraps instead of clipping; only non-layout transitions. No arbitrary heading placeholders, blanking, or hiding of content.

## Actual cold stress and interactive evidence

Fresh Chromium 320/390, RU/EN/ZH, three repeats each, no input during CLS, SW blocked. Computed root zoom 32px verified after settling transitions; actual candidate tab font 30px (baseline 15px), each tab/label fits, no horizontal overflow, real ArrowRight keyboard cycles through all tabs. **18/18** actual test groups on final candidate. Cold CLS (both sum and max session-window threshold) **12/18→15/18 ≤.1**, no new threshold failure. Exact text and source unchanged. Worst max session window .1620→.1458; not a complete cold heading solution.

|Locale|Width|Baseline CLS sums (3)|Final CLS sums (3)|Final nav height before→after locale|
|---|---:|---|---|---|
|ru|320|0.0000, 0.0000, 0.0000|0.0001, 0.0001, 0.0001|168.3→168.3px|
|ru|390|0.0461, 0.0534, 0.0149|0.0461, 0.0461, 0.0149|168.3→168.3px|
|en|320|0.0620, 0.0620, 0.0620|0.0540, 0.0540, 0.0540|168.3→168.3px|
|en|390|0.0995, 0.0995, 0.0995|0.0995, 0.0995, 0.0995|168.3→168.3px|
|zh|320|0.1075, 0.1075, 0.1075|0.0994, 0.0994, 0.0994|168.3→168.3px|
|zh|390|0.1630, 0.1630, 0.1620|0.1458, 0.1458, 0.1458|168.3→166.8px|

The final candidate's nav height changes ≤1.5px when applying locale, compared with 50px in old ZH390. ZH320 crosses threshold .1075→.0994 all 3; ZH390 still .1458 due existing heading reflow after slow script. Chinese 390 normal nav is deliberately taller after translation (166.8px vs old 114px) because consistent touch controls/actions stay in stable rows, **not blank compensation**. This tradeoff is explicit; no claim of a universal layout fix. At root 200% the taller controls are real enlarged text, scrollable and all fit. The intermediate compact grid that caused new EN390 >.1 was rejected, raw exploratory logs retained. Final has no new failing pair.

Existing algorithm reset browser 3/3 PASS (before load, after step, from condition, after load failure). Separate exact .16 guide audit 6/6 RU/EN/ZH ×320/390 at computed 32px: 114/114 control appearances, 60/60 block appearances fit, no document overflow, actual first card keyboard link to appropriate NPA fragment. No guide change warranted.

## Integration

Apply `alg-responsive-navbar.patch` contextual source-only CSS hunk (no generated site-trust pin/SRI). Exact .17 dry-run clean. `sources/alg.html` is the pre-sign .16 reference derivative only; do not overwrite later source blindly. Root re-signs and runs full CI. Raw final stress and exploratory layouts, separate actual baseline zoom, guide audit, regression log and candidate pin included. No production update by this agent. Cold injected settings delay is deliberately severe, not field Web Vitals, and user text test is synthetic CSS root enlargement (not WCAG certification or physical device).
