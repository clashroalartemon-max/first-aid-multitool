#!/usr/bin/env bash
# Synthetic CLI fixtures. No APK, SDK, signing key or network required.
set -euo pipefail
verify=$(dirname "$0")/verify_apk_manifest.sh

function /bin/true() {
  [[ $# -eq 3 && $3 == /bin/true ]] || return 42
  case "$1 $2" in
    'apk summary') printf '%s\n' "$fixture_summary" ;;
    'manifest min-sdk') [[ "$fixture_min" != error ]] || return 43; printf '%s\n' "$fixture_min" ;;
    *) return 44 ;;
  esac
}

check() {
  local name=$1 expected=$2 variant=$3 fixture_summary=$4 fixture_min=$5 result=0
  ( source "$verify" /bin/true /bin/true "$variant" ) >/dev/null 2>&1 || result=$?
  [[ $result == "$expected" ]] || { printf 'FAIL %s: got %s, expected %s\n' "$name" "$result" "$expected" >&2; exit 1; }
  printf 'PASS %s\n' "$name"
}

check debug 0 debug 'ru.firstaid.police 31 4.9-debug' 24
check release 0 release 'ru.firstaid.police 31 4.9' 24
check debug-tab 0 debug "$(printf 'ru.firstaid.police\t31\t4.9-debug')" 24
check release-tab 0 release "$(printf 'ru.firstaid.police\t31\t4.9')" 24
check mixed-separators 1 debug "$(printf 'ru.firstaid.police\t31 4.9-debug')" 24
check embedded-newline 1 debug "$(printf 'ru.firstaid.police\t31\n4.9-debug')" 24
check extra-field 1 debug "$(printf 'ru.firstaid.police\t31\t4.9-debug\tunexpected')" 24
check wrong-id 1 release 'ru.other 31 4.9' 24
check wrong-code 1 release 'ru.firstaid.police 24 4.9' 24
check wrong-suffix 1 release 'ru.firstaid.police 31 4.9-debug' 24
check wrong-min-sdk 1 debug 'ru.firstaid.police 31 4.9-debug' 23
check analyzer-error 1 debug 'ru.firstaid.police 31 4.9-debug' error
check unknown-variant 1 staging 'ru.firstaid.police 31 4.9' 24
