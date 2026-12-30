# Plan90-01.5 / 16.5 · controlled signed rollback rehearsal

Read-only exact local signed fixtures: `.16` integrated-08 (pin `c909d0824d47b51ad257bbe567feccc389c8c0000257e4dc735d028acecabf71`); `.14` integrated-06 (pin from local signed release `361f533996db28262373bf1e5deabb673f83285161de4eab748edb1d6b4d3276`). Both independently validated using their release verifiers before comparing. The local pin for .14 is not an externally recorded public deployment pin. Neither release was publicly rolled back.

Run from machine with Node.js, Playwright, and Chromium installed. No production URLs, credentials or actual records needed. Each fixture is served from an isolated localhost origin, an automatically selected port and a new disposable browser context; the two fixture directories are not edited.

```bash
(cd /path/to/exact-16 && node tools/release.cjs --verify c909d0824d47b51ad257bbe567feccc389c8c0000257e4dc735d028acecabf71)
(cd /path/to/exact-14 && node tools/release.cjs --verify 361f533996db28262373bf1e5deabb673f83285161de4eab748edb1d6b4d3276)
CHROMIUM_EXECUTABLE_PATH=/path/to/chromium node tests/night-local-signed-rollback.cjs /path/to/exact-16 /path/to/exact-14
```

Sequence: consented synthetic training fixture via actual consent controls and actual teacher student/grade, teacher pult create, completed relay A and active B; server switches to previous release but returns HTTP503 for one required candidate resource. Candidate should be discarded, current SW/controller/cache and raw data should remain intact, offline teacher route verified. Then network restored with complete old signed tree, worker installs and activates, application remains on current document; decline update then explicitly accept, active B becomes interrupted (not completed/scored), A preserved. Verify old signed offline relay and teacher navigation (BOM-aware CDP body plus exact raw `fetch().arrayBuffer()` WebCrypto SHA). Compare all six consent/progress/journal keys and one actual pult key byte-for-byte; read existing teacher score. No writes via old teacher writer after downgrade.

Observed single local trial: 2213 ms failure+offline verification; 6175 ms restoration-to-verified offline old teacher after retry; 8404 ms total. Zero committed relay rows lost, exact 6 durable keys plus pult bytes preserved, one active relay attempt recorded as interrupted. Grade 2 retained. These are elapsed local test intervals, not production availability, SLA/RTO guarantee, general recovery of arbitrary data, or human cohort results. Old teacher writer is not proven compatible with newer durable revision locks; mixed old/new writers unsupported. External recovery/organizational ownership remains open. No attempted old-schema writes or deletion. No external network requests or users were involved.

Raw local verification output: `evidence-night-20261229/local-rollback.txt`. These exact signed fixtures are historical local candidates. A later re-signed build requires a new independent test; prior pin evidence is never relabelled as new.
