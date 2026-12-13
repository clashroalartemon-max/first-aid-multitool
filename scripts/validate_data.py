#!/usr/bin/env python3
"""Fast, dependency-free integrity checks for First Aid Multitool data."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
errors: list[str] = []
checks = 0


def fail(message: str) -> None:
    errors.append(message)


def read_json(path: Path):
    global checks
    checks += 1
    try:
        return json.loads(path.read_text(encoding="utf-8-sig"))
    except Exception as exc:
        fail(f"{path.relative_to(ROOT)}: invalid JSON ({exc})")
        return None


def safe_repo_file(relative: str, owner: str) -> Path | None:
    candidate = (ROOT / relative).resolve()
    try:
        candidate.relative_to(ROOT.resolve())
    except ValueError:
        fail(f"{owner}: path escapes repository: {relative}")
        return None
    if not candidate.is_file():
        fail(f"{owner}: referenced file does not exist: {relative}")
        return None
    return candidate


# Verify the offline precache manifest includes existing assets and critical page dependencies.
sw_path = ROOT / "sw.js"
if sw_path.is_file():
    sw_text = sw_path.read_text(encoding="utf-8-sig")
    match = re.search(r"var CORE = \[(.*?)\];", sw_text, re.S)
    if not match:
        fail("sw.js: CORE precache list was not found")
    else:
        core_assets = set(re.findall(r"""["'](\./[^"']+)["']""", match.group(1)))
        required_assets = {
            "./js/alg.js", "./js/faq.js", "./js/feedback.js", "./js/glossary.js",
            "./js/method.js", "./js/npa.js", "./js/progress-page.js",
            "./js/scenarios.js", "./js/search.js", "./js/teachers.js",
            "./js/tests.js", "./js/tools.js",
            "./data/npa-220n.json", "./data/npa-323.json", "./data/npa-police.json",
            "./tests/test-01-obiazannosti.json", "./tests/test-02-algoritm.json",
            "./tests/test-03-slr-and.json", "./tests/test-04-krovotecheniya.json",
            "./tests/test-05-situacii.json",
        }
        missing_required = sorted(required_assets - core_assets)
        if missing_required:
            fail("sw.js: required offline assets missing from CORE: " + ", ".join(missing_required))
        for asset in sorted(core_assets):
            # The root URL resolves to the site entry point during precaching.
            relative = "index.html" if asset == "./" else asset.removeprefix("./")
            safe_repo_file(relative, "sw.js CORE")

# Parse every tracked JSON data file (skip generated translation bundles in js/).
for path in sorted(ROOT.rglob("*.json")):
    if ".git" not in path.parts and "node_modules" not in path.parts:
        read_json(path)

# Quiz index, declared counts, question types and answer references.
test_index_path = ROOT / "tests" / "index.json"
test_index = read_json(test_index_path)
if isinstance(test_index, dict):
    tests = test_index.get("tests", [])
    if not isinstance(tests, list):
        fail("tests/index.json: 'tests' must be an array")
        tests = []
    seen_files: set[str] = set()
    for entry in tests:
        if not isinstance(entry, dict):
            fail("tests/index.json: test entry must be an object")
            continue
        name = entry.get("file")
        if not isinstance(name, str) or not name.endswith(".json") or "/" in name or "\\\\" in name:
            fail(f"tests/index.json: unsafe or missing test filename: {name!r}")
            continue
        if name in seen_files:
            fail(f"tests/index.json: duplicate test file: {name}")
            continue
        seen_files.add(name)
        path = safe_repo_file(f"tests/{name}", "tests/index.json")
        if path is None:
            continue
        data = read_json(path)
        questions = data.get("questions") if isinstance(data, dict) else None
        if not isinstance(questions, list):
            fail(f"tests/{name}: 'questions' must be an array")
            continue
        if entry.get("count") != len(questions):
            fail(f"tests/index.json: {name} declares {entry.get('count')} questions, found {len(questions)}")
        ids: set[str] = set()
        for number, question in enumerate(questions, 1):
            where = f"tests/{name} question {number}"
            if not isinstance(question, dict):
                fail(f"{where}: question must be an object")
                continue
            qid = question.get("id")
            if qid is not None and qid in ids:
                fail(f"{where}: duplicate question id {qid!r}")
            if qid is not None:
                ids.add(qid)
            kind = question.get("type")
            if kind not in {"single", "multiple", "input"}:
                fail(f"{where}: unsupported type {kind!r}")
                continue
            correct = question.get("correct")
            if not isinstance(correct, list) or not correct:
                fail(f"{where}: 'correct' must be a non-empty array")
                continue
            if kind == "input":
                if not all(isinstance(answer, str) and answer.strip() for answer in correct):
                    fail(f"{where}: input answers must be non-empty strings")
            else:
                options = question.get("options")
                if not isinstance(options, list) or not options:
                    fail(f"{where}: options must be a non-empty array")
                    continue
                if kind == "single" and len(correct) != 1:
                    fail(f"{where}: single-choice question must have exactly one correct option")
                if any(type(i) is not int or i < 0 or i >= len(options) for i in correct):
                    fail(f"{where}: correct option index is out of range")
                if len(set(correct)) != len(correct):
                    fail(f"{where}: duplicate correct option index")
                explanations = question.get("explanations")
                if explanations is not None and (not isinstance(explanations, list) or len(explanations) != len(options)):
                    fail(f"{where}: explanations must match the number of options")

# Scenario index and decision graph integrity.
bank_path = ROOT / "scenarios" / "bank.json"
bank = read_json(bank_path)
scenario_index = read_json(ROOT / "scenarios" / "index.json")
if isinstance(bank, dict) and isinstance(scenario_index, dict):
    topics = bank.get("topics", [])
    topic_ids = {t.get("id") for t in topics if isinstance(t, dict)}
    items = bank.get("items", [])
    index_items = scenario_index.get("items", [])
    if not isinstance(items, list) or not isinstance(index_items, list):
        fail("scenarios: bank.items and index.items must be arrays")
    else:
        bank_ids: set[str] = set()
        for item in items:
            if not isinstance(item, dict):
                fail("scenarios/bank.json: scenario must be an object")
                continue
            sid = item.get("id")
            where = f"scenario {sid!r}"
            if not isinstance(sid, str) or not sid:
                fail("scenarios/bank.json: scenario has missing id")
                continue
            if sid in bank_ids:
                fail(f"{where}: duplicate scenario id")
            bank_ids.add(sid)
            if item.get("topic") not in topic_ids:
                fail(f"{where}: unknown topic {item.get('topic')!r}")
            scenes = item.get("scenes")
            if not isinstance(scenes, dict) or item.get("start") not in scenes:
                fail(f"{where}: missing scenes or invalid start node")
                continue
            for scene_id, scene in scenes.items():
                if not isinstance(scene, dict):
                    fail(f"{where}, scene {scene_id!r}: must be an object")
                    continue
                choices = scene.get("choices", [])
                if choices is None:
                    choices = []
                if not isinstance(choices, list):
                    fail(f"{where}, scene {scene_id!r}: choices must be an array")
                    continue
                if choices:
                    if sum(1 for c in choices if isinstance(c, dict) and c.get("correct") is True) != 1:
                        fail(f"{where}, scene {scene_id!r}: expected exactly one correct choice")
                for choice in choices:
                    if not isinstance(choice, dict):
                        fail(f"{where}, scene {scene_id!r}: choice must be an object")
                        continue
                    target = choice.get("next")
                    if not isinstance(target, str) or target not in scenes:
                        fail(f"{where}, scene {scene_id!r}: invalid choice target {target!r}")
                media = scene.get("media")
                if isinstance(media, str):
                    safe_repo_file(media, f"{where}, scene {scene_id!r}")
            thumb = item.get("thumb")
            if isinstance(thumb, str):
                safe_repo_file(thumb, where)
        index_ids = [x.get("id") for x in index_items if isinstance(x, dict)]
        if len(index_ids) != len(set(index_ids)):
            fail("scenarios/index.json: duplicate scenario ids")
        if set(index_ids) != bank_ids:
            fail("scenarios/index.json: ids do not match scenarios/bank.json")

if errors:
    print(f"FAILED: {len(errors)} issue(s) across {checks} JSON reads")
    for error in errors:
        print(f" - {error}")
    sys.exit(1)

print(f"OK: integrity checks passed ({checks} JSON reads)")
