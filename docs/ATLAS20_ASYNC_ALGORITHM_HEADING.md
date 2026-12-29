# Atlas20 — optional async Algorithm heading locale acceleration

Exact signed .17 + accepted Atlas19 Algorithm CSS contextual patch, privately re-signed baseline 633 core assets, all matching. Final async candidate privately signed .17 with 634 core assets, all matching. Source scope: new `js/alg-static-locale.js` (2,279 bytes), `<script async>` on Algorithm page head with SRI, one `./js/alg-static-locale.js` CORE list entry. No changed trust/verifier logic, CSP, security gates, storage writes, medical/legal text, existing links, dynamic controls, or scoring. Independent byte comparison: `site-trust.js` identical except generated signing key; SW identical except generated key and one new CORE path; CSP exact unchanged. Proof in `evidence/security-and-identity.json`.

Only existing signed static explicit leaf `data-atlas-en`/`data-atlas-zh` labels inside Algorithm `.page-head`, never dynamic controls, are accelerated. Observer waits for next `.alg-top` parser sentinel (heading fully parsed), retains exact original Russian, honors inherited translate=no, sets leaf language, disconnects. Root language/normal locale settings remain canonical. If async asset arrives after normal PP_SETTINGS, or locale preference changed before sentinel, skip entirely. Denied storage/blocked asset leads to ordinary existing fallback. No HTML content visibility changes, no invented text.

**Integration:** copy `js/alg-static-locale.js`; apply `alg-static-head-async.patch` (head insertion and CORE path only, no generated site-trust key/SRI edits), re-sign normally. Root current worktree dry-run head hunk succeeds with fuzz 2 because generated site-trust context differs; inspect script placement. `sources/` exact reference derivatives only: do not overwrite newer SW. Existing signing tool generates correct SRI and manifest.

## Actual cold heading stress

Fresh Chromium 320/390 CSS px, RU/EN/ZH × two widths × three repeats =18 per version. Body-end settings held ~650ms after initial markup/fonts, fonts and dictionary delayed 500ms, no user input while measuring, SW blocked. Deliberate adverse lab stress, not field telemetry. Baseline15/18 ≤.1; async candidate **18/18 ≤.1**, max .0461, zero errors/new threshold failures. All EN/ZH exact four heading labels and original RU verified before held settings/after locale, header height unchanged; root lang stays original until normal settings and dynamic tab text is not changed by early asset.

|Locale|Width|Baseline CLS sums|Async CLS sums|Baseline header before→after|Async header before→after|
|---|---:|---|---|---|---|
|ru|320|0.0001, 0.0001, 0.0001|0.0001, 0.0001, 0.0001|364.2→364.2px|364.2→364.2px|
|ru|390|0.0461, 0.0461, 0.0461|0.0461, 0.0461, 0.0461|338.2→338.2px|338.2→338.2px|
|en|320|0.0540, 0.0540, 0.0540|0.0001, 0.0001, 0.0001|364.2→301.1px|301.1→301.1px|
|en|390|0.0995, 0.0995, 0.0995|0.0000, 0.0000, 0.0000|338.2→275.1px|275.1→275.1px|
|zh|320|0.0994, 0.0994, 0.0994|0.0012, 0.0012, 0.0012|364.2→249.1px|249.1→249.1px|
|zh|390|0.1458, 0.1458, 0.1146|0.0010, 0.0010, 0.0010|338.2→223.1px|223.1→223.1px|

## Normal cold timing: async chosen, blocking rejected

First blocking prototype solved stress but paired RU median FCP436→532/load758→1327ms; EN280→628/load542→1114; ZH312→288/load551→629. Rejected deliberately blocking head candidate as possible latency tradeoff, raw evidence retained. Final async makes no deliberate parser wait. Still one extra resource request; load event can await async. Three alternating paired normal cold samples per locale, same host/browser, fresh context, no artificial locale/font delays, noisy CPU—not causal speed measurements. Asset encoded 2,279 bytes / local transfer 2,579; actual duration14.4–115.8ms across async paired runs.

|Locale|Baseline median FCP ms|Async median FCP ms|Baseline median load ms|Async median load ms|
|---|---:|---:|---:|---:|
|ru|392|384|846|600|
|en|236|308|510|507|
|zh|264|224|731|410|

No systematic parser-blocking cost in this small async sample, EN FCP median still +72ms; no generalized speedup claimed. All normal CLS pass; occasional baseline EN .0311/ZH .0777 now zero/.001. Artificial 150ms delayed async asset normal one sample per locale likewise pass (RU .0149, EN .0311, ZH .001); measured elapsed asset RU757.7ms amid competing workload, EN171.6ms, ZH165.4ms. If optional asset is late, canonical settings handle locale and early benefit may disappear; no guarantee on slow networks. Prefer async for measured severe heading shift with explicit request overhead, not blocking variant.

## Functional integrity

Final exact CI-ready actual browser test PASS 6/6: EN/ZH early exact static heading, original RU retained, root RU and dynamic tab unchanged, valid SRI; native language switch exact next and RU restore; denied locale storage original RU fallback/no exception; late async asset with changed saved preference after live settings does not override; EN/ZH blocked optional asset ordinary settings exact fallback and existing `PP_TRUST.sensitive` remains false. Streamed exact signed HTML deliberately split mid-Russian lead EN/ZH 2/2 exact full original/translated text and no partial duplicate. Existing algorithm reset actual 3/3 PASS. First async functional attempt demanded explicit per-leaf lang on a later normal reload although ordinary settings already gave correct inherited root language; corrected only test to accept inherited correct lang or explicit current lang, still exact text original and root checks. Both logs retained. No source/production edit by agent, no physical device/clinical/WCAG or field Web Vitals claim.
