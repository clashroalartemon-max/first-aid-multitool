#!/usr/bin/env bash
# Read the binary APK manifest, not just the Gradle inputs.
set -euo pipefail

fail() { printf 'APK manifest verification failed: %s\n' "$*" >&2; exit 1; }

[[ $# -eq 3 ]] || fail 'usage: verify_apk_manifest.sh APKANALYZER APK debug|release'
analyzer=$1
apk=$2
case "$3" in
  debug) version=4.9-debug ;;
  release) version=4.9 ;;
  *) fail 'expected debug or release variant' ;;
esac
[[ -f "$analyzer" && -x "$analyzer" ]] || fail 'apkanalyzer is missing or not executable'
[[ -f "$apk" && -s "$apk" ]] || fail 'APK is missing or empty'

summary=$("$analyzer" apk summary "$apk") || fail 'could not read APK application ID, version code and version name'
min_sdk=$("$analyzer" manifest min-sdk "$apk") || fail 'could not read APK minimum SDK'
printf 'APK manifest: %s (minimum API %s)\n' "$summary" "$min_sdk"
# Command-line tools currently print tabs; the documentation shows spaces.
tab_summary=$(printf 'ru.firstaid.police\t31\t%s' "$version")
[[ ( "$summary" == "ru.firstaid.police 31 $version" || "$summary" == "$tab_summary" ) && "$min_sdk" == 24 ]] ||
  fail "expected application ID ru.firstaid.police, versionCode 31, versionName $version, minSdk 24"
