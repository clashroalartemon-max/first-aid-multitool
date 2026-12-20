# Release acceptance: website and Android from one source revision

Record the **tested commit SHA** from the job summary. On a pull request,
GitHub can test a synthetic merge commit; the PR head is not evidence that
code from a different SHA passed. Verify the website release manifest and
compare both checkout SHAs in the Android job. Candidate CI is not evidence
that the public Pages deployment has changed.

## Candidate gates

1. Keep all work on the candidate branch. Run content validation, browser
   smoke, multilingual catalogue recovery, the signed cache upgrade test,
   and Android debug instrumentation. Record failing or skipped checks as
   such. The two knowledge routes must load their own RU/EN/ZH sources, show
   a localized error instead of Russian fallback on EN/ZH load failure,
   and recover when data is available. This is a technical check, not an
   editorial review or no-reload language switching.
2. Keep the candidate's debuggable APK out of public release downloads.
   The Actions debug artifact can only be used for testing, preferably on
   an emulator or separate test device. It cannot verify an in-place
   upgrade from the publicly signed v4.7. Do not remove the production app
   from a participant's phone to make the test pass.
3. For an accepted production revision, re-run the checks against the
   actual commit on main. Verify the public site's version over HTTPS and
   exercise a cold offline launch and upgrade in a retained test profile.

## Signed Android acceptance

1. Dispatch the release workflow on accepted main with the same full
   Android and website commit SHA. It verifies the site's signed manifest
   and rejects a different signing lineage.
2. Verify the artifact with Android SDK `apksigner verify --verbose
   --print-certs`. There must be one matching v4.7 signer (certificate
   SHA-256 `9fe847a3e22685791634400a499e7b8b12575e3cf3bd888d1e29d98af1669b97`).
   Record the APK SHA-256 separately; the artifact checksum and certificate
   fingerprint are different values.
3. On a physical test phone, use a synthetic journal and saved settings.
   Upgrade the signed v4.7 in place, check that the journal and settings
   remain, then run import, export, native print, Back, rotation, TalkBack
   and cold offline startup. Separately test a fresh install. Record phone
   model, Android version, exact APK checksum and failures. Do not put
   personal records or signing materials in the evidence.
4. Only after acceptance, publish the signed .apk, version, minimum
   Android version, checksum, release notes and installation instructions.
   Download the published file without authorization and compare its
   checksum with the tested APK before linking it from the site.

Independent medical and legal review and real contest pilots are separate
gates. Passing automated release checks does not close them.

## Local evidence for website candidate 2026.12.20.15

- Chromium: all 19 public routes at desktop and mobile widths; RU/EN/ZH
  navigation checks, existing classroom/scenario routes, and offline smoke.
- Targeted catalogue tests: 4 category cards, 9 source cards, 5 special
  condition cards per language; controlled 503 in EN/ZH showed the local
  error, never made a Russian fallback request, and recovered on reload.
- Signed cache upgrade: separate .20.14 fixture rebuilt with the prior
  cache-prefix version and a new test-only release signature. Updated at
  the same local origin to .20.15; the prior cache disappeared, other
  scopes remained, and a cold offline training launch retained English.
  This was a laboratory check, not a production CDN or field performance
  measurement.
- Firefox/WebKit acceptance not verified in this environment.
