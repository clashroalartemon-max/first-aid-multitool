#!/usr/bin/env python3
"""Validate the medical-content review register and guard corrected legal wording.

This is a traceability/regression check, not a medical or legal correctness test.
Release integrity metadata must be regenerated whenever signed JSON assets change.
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

    # Structural checks never close clinical or legal expert-review findings; signed asset changes require a fresh release signature.
    # CSS/HTML/JSON updates require a newly signed static release candidate.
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

    # Guard the multilingual glossary against drifting from Appendix No. 1 to Order 220n.
    order = load_json(ROOT / "data" / "npa-220n.json")
    states = None
    if isinstance(order, dict):
        article = next((item for item in order.get("articles", []) if item.get("id") == "prilozhenie-1"), None)
        block = next((item for item in (article or {}).get("blocks", []) if item.get("kind") == "states"), None)
        states = (block or {}).get("items")
    if not isinstance(states, list) or len(states) != 9:
        fail("Order 220n Appendix No. 1: expected exactly nine source states")
    localized_glossaries = {
        "data/glossary.json": ("Девять состояний", "Восемь состояний"),
        "en/data/glossary.json": ("Nine conditions", "Eight conditions"),
        "zh/data/glossary.json": ("提供急救的九种情况", "提供急救的八种情况"),
    }
    for relative, (expected_prefix, obsolete_prefix) in localized_glossaries.items():
        glossary = load_json(ROOT / relative)
        item = next((entry for entry in (glossary or {}).get("items", []) if entry.get("id") == "perechen-sostoyaniy"), None)
        definition = (item or {}).get("definition", "")
        if not definition.startswith(expected_prefix) or obsolete_prefix in definition:
            fail(f"{relative}: state-list glossary must describe nine conditions, not the obsolete eight-condition list")
        if relative == "data/glossary.json" and isinstance(states, list):
            missing = [state for state in states if state.rstrip(".").casefold() not in definition.casefold()]
            if missing:
                fail("data/glossary.json: missing Order 220n Appendix No. 1 states: " + "; ".join(missing))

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
