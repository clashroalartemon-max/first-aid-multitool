# Plan90-17.3 · десять измеримых технических черновиков

Точный подписанный локальный кандидат 2026.12.29.16, ожидаемый pin `c909d0824d47b51ad257bbe567feccc389c8c0000257e4dc735d028acecabf71`. Browser Chromium, 1366×768, local HTTP, new disposable context, SW blocked to isolate actual page behavior. Initial catalog load excluded; ten successive pre-defined synthetic inputs after catalog readiness. `fillAndRenderMs` counts form entry, choices, Generate activation and verified visible draft. `generateToRenderMs` includes automation dispatch overhead. `exportAfterRenderMs` includes actual file download/read/JSON parse; `totalToValidatedDownloadMs` stops at parsed download, independent content assertions immediately follow (validation runtime not included). These are local automation measurements, not instructor time or clinical/educational efficacy.

Run against immutable signed local root:

```bash
ROOT=/absolute/path/to/exact-16
(cd "$ROOT" && node tools/release.cjs --verify c909d0824d47b51ad257bbe567feccc389c8c0000257e4dc735d028acecabf71)
python -m http.server 4194 --bind 127.0.0.1 --directory "$ROOT" &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
SMOKE_BASE_URL=http://127.0.0.1:4194 CHROMIUM_EXECUTABLE_PATH=/path/to/chromium node tests/night-teacher-plan-timing.cjs "$ROOT"
```

10 topics, 45/90 minutes, levels 1–3, two valid selected scenarios each, nine selected tests and one no-test plan; six stage links each, signed paths and appropriate test number. Ten actual JSON downloads. Six invalid import attempts rejected: absent topic/scenario/test, another topic scenario, external URL, mismatched test parameter. No mutation of current valid draft or saved storage, page errors zero. No participant data, no teacher-approved status implied. The exact raw measurements are in `evidence-night-20261229/teacher-plan-timing.jsonl`; min/median/max are single-machine results, not SLA or promised performance.

Measured medians: fill+render 1177.9 ms (528.5–2046.1), Generate→render 114.5 ms (64.1–374.1), fill→parsed download 1272.6 ms (598.5–2253.1). One machine only.
