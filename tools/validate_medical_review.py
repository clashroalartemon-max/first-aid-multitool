#!/usr/bin/env python3
"""Validate the medical-content review register and guard corrected legal wording.

This is a traceability/regression check, not a medical or legal correctness test.
"""
import json
import sys
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
ERRORS = []


def fail(message):
    ERRORS.append(message)


def load_json(path):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        fail(f"{path.relative_to(ROOT)}: cannot parse JSON: {exc}")
        return None


def main():
    registry = load_json(ROOT / "data" / "medical-review.json")
    if not isinstance(registry, dict):
        return 1
    if registry.get("version") != 1 or not registry.get("checked_on"):
        fail("medical-review.json: missing version or checked_on date")

    source_ids = set()
    for source in registry.get("sources", []):
        sid, url = source.get("id"), source.get("url", "")
        parsed = urlparse(url)
        if not sid or sid in source_ids:
            fail(f"medical-review.json: missing or duplicate source id {sid!r}")
        source_ids.add(sid)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            fail(f"medical-review.json: invalid source URL for {sid}")

    finding_ids, counts = set(), {}
    for finding in registry.get("findings", []):
        fid, status = finding.get("id"), finding.get("status")
        if not fid or fid in finding_ids:
            fail(f"medical-review.json: missing or duplicate finding id {fid!r}")
        finding_ids.add(fid)
        if status not in {"review_required", "corrected", "closed"}:
            fail(f"{fid}: invalid status {status!r}")
        counts[status] = counts.get(status, 0) + 1
        for source_id in finding.get("sources", []):
            if source_id not in source_ids:
                fail(f"{fid}: unknown source id {source_id}")
        evidence = finding.get("evidence", [])
        for relative in finding.get("paths", []):
            path = (ROOT / relative).resolve()
            if not path.is_relative_to(ROOT) or not path.is_file():
                fail(f"{fid}: missing or unsafe evidence path {relative}")
                continue
            content = path.read_text(encoding="utf-8")
            if evidence and not any(needle in content for needle in evidence):
                fail(f"{fid}: no evidence excerpt found in {relative}")

    method_paths = [
        "data/method/m01-pravovye-osnovy.json",
        "en/data/method/m01-pravovye-osnovy.json",
        "zh/data/method/m01-pravovye-osnovy.json",
    ]
    for relative in method_paths:
        data = load_json(ROOT / relative)
        if not data:
            continue
        combined = json.dumps(data, ensure_ascii=False)
        if "1067" not in combined or "39" not in combined:
            fail(f"{relative}: expected Criminal Code 39 and Civil Code 1067 references")
        if relative.startswith("data/") and "Сама попытка спасти жизнь ценится выше возможной ошибки" in combined:
            fail(f"{relative}: obsolete blanket legal reassurance returned")

    quiz_paths = [
        "tests/test-01-obiazannosti.json",
        "en/tests/test-01-obiazannosti.json",
        "zh/tests/test-01-obiazannosti.json",
    ]
    for relative in quiz_paths:
        data = load_json(ROOT / relative)
        if not data:
            continue
        question = next((q for q in data.get("questions", []) if q.get("id") == "q7"), None)
        if not question or "1067" not in question.get("explanation", ""):
            fail(f"{relative}: q7 must explain the civil-law role of Article 1067")
        if relative.startswith("tests/") and "исключают правонарушение" in question.get("explanation", ""):
            fail(f"{relative}: q7 still incorrectly treats Civil Code Article 1067 as excluding an offence")

    method = load_json(ROOT / "data" / "method" / "m03-krovotecheniya.json")
    if method and not any("Минздрава России" in s.get("label", "") and "2025" in s.get("label", "") for s in method.get("sources", [])):
        fail("m03: missing 2025 Ministry of Health teaching-manual source")
    for relative in [
        "tests/test-04-krovotecheniya.json",
        "en/tests/test-04-krovotecheniya.json",
        "zh/tests/test-04-krovotecheniya.json",
    ]:
        data = load_json(ROOT / relative)
        if not data:
            continue
        for qid in ("q2", "q4", "q5"):
            question = next((q for q in data.get("questions", []) if q.get("id") == qid), None)
            if not question or "2025" not in question.get("source", ""):
                fail(f"{relative}: {qid} must cite the 2025 teaching manual for tourniquet technique")

    # CPR start criteria must be explicit in every published language; this is a wording regression guard, not clinical certification.
    cpr_expectations = {
        "data/method/m04-slr.json": ("СЛР начинают, если пострадавший без сознания и не дышит нормально", "пульс не проверяют"),
        "en/data/method/m04-slr.json": ("Start CPR if the casualty is unconscious and is not breathing normally", "do not check for a pulse"),
        "zh/data/method/m04-slr.json": ("如果伤员失去意识且没有正常呼吸，应立即开始心肺复苏", "不要检查脉搏"),
    }
    for relative, phrases in cpr_expectations.items():
        data = load_json(ROOT / relative)
        if not data:
            continue
        first_paragraph = data.get("sections", [{}])[0].get("paras", [""])[0]
        if any(phrase not in first_paragraph for phrase in phrases):
            fail(f"{relative}: CPR start criteria must state unconsciousness, absent normal breathing, and no pulse check")
        if relative.startswith("data/") and "признаков жизни — дыхания и кровообращения" in first_paragraph:
            fail(f"{relative}: ambiguous circulation wording returned in CPR start criteria")

    # Interim poisoning and snake-bite safeguards must remain present in all locales.
    safety_expectations = {
        "data/method/m10-otravleniya.json": (("Не вызывайте рвоту", "При укусе змеи", "не прикладывайте лёд"), ("Дайте выпить 1–1,5 литра", "вызовите рвоту раздражением", "охлаждение места укуса, обильное питье")),
        "en/data/method/m10-otravleniya.json": (("Do not induce vomiting", "For a snake bite", "apply ice/cold packs"), ("Give 1–1.5 litres", "induce vomiting by irritating", "cool the bite site, give plenty of fluids")),
        "zh/data/method/m10-otravleniya.json": (("不要催吐", "被蛇咬伤时", "不要敷冰或冷敷"), ("喝 1-1.5 升温水", "通过刺激喉咙后部催吐", "冷却咬伤部位，喝大量液体")),
    }
    for relative, (required, forbidden) in safety_expectations.items():
        data = load_json(ROOT / relative)
        if not data:
            continue
        combined = json.dumps(data, ensure_ascii=False)
        for phrase in required:
            if phrase not in combined:
                fail(f"{relative}: missing interim safety phrase: {phrase}")
        for phrase in forbidden:
            if phrase in combined:
                fail(f"{relative}: unsafe legacy first-aid advice returned: {phrase}")

    if ERRORS:
        print(f"Medical review validation failed: {len(ERRORS)} error(s)")
        for error in ERRORS:
            print(f" - {error}")
        return 1

    pending = counts.get("review_required", 0)
    print(
        f"Medical review register passed: {len(finding_ids)} findings, "
        f"{counts.get('corrected', 0)} corrected, {pending} pending expert review. "
        "This check validates traceability and regressions, not clinical correctness."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
