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

    # Legal-reference provenance: official first publication and consolidated current text are distinct sources.
    legal_documents = {
        "data/npa-220n.json": False,
        "data/npa-323.json": True,
        "data/npa-police.json": True,
    }
    for relative, needs_consolidated in legal_documents.items():
        document = load_json(ROOT / relative)
        source = (document or {}).get("source", {})
        official_url = source.get("url", "")
        if not official_url.startswith("https://publication.pravo.gov.ru/"):
            fail(f"{relative}: official publication URL must use HTTPS")
        current_url = source.get("currentTextUrl", "")
        if needs_consolidated and (not current_url.startswith("https://") or not source.get("currentTextLabel")):
            fail(f"{relative}: missing clearly labeled consolidated current-text link")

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
