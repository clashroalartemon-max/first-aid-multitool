#!/usr/bin/env python3
"""Fast, dependency-free integrity checks for First Aid Multitool data."""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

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


def validate_local_href(value: str, owner: str) -> None:
    """Reject active/external schemes in data-driven internal navigation links."""
    if not isinstance(value, str) or not value.strip():
        fail(f"{owner}: empty or invalid href")
        return
    if "\\" in value or re.search(r"[\x00-\x20\x7f]", value):
        fail(f"{owner}: href contains a backslash or control/space character: {value!r}")
        return
    parsed = urlsplit(value)
    if parsed.scheme or parsed.netloc or value.startswith("//"):
        fail(f"{owner}: internal href must not contain a URL scheme or host: {value!r}")
        return
    if parsed.path:
        relative = parsed.path.lstrip("/")
        safe_repo_file(relative, owner)


def validate_external_url(value: str, owner: str) -> None:
    """External source links must use an explicit HTTP(S) URL."""
    if not isinstance(value, str) or not value.strip():
        fail(f"{owner}: empty or invalid source URL")
        return
    if "\\" in value or re.search(r"[\x00-\x20\x7f]", value):
        fail(f"{owner}: source URL contains a backslash or control/space character: {value!r}")
        return
    parsed = urlsplit(value)
    if parsed.scheme.lower() not in {"http", "https"} or not parsed.netloc or parsed.username or parsed.password:
        fail(f"{owner}: source URL must be an absolute HTTP(S) URL without credentials: {value!r}")



# Verify the offline precache manifest includes existing assets and critical page dependencies.
sw_path = ROOT / "sw.js"
if sw_path.is_file():
    sw_text = sw_path.read_text(encoding="utf-8-sig")
    match = re.search(r"var CORE = \[(.*?)\];", sw_text, re.S)
    if not match:
        fail("sw.js: CORE precache list was not found")
    else:
        if "caches.match(req, { ignoreSearch: true })" not in sw_text:
            fail("sw.js: static asset cache lookup must ignore version query strings")
        if "cache.addAll(requests)" not in sw_text:
            fail("sw.js: required precache assets must be installed as one complete batch")
        if 'k.indexOf("pp-v") === 0 && k !== CACHE' not in sw_text:
            fail("sw.js: activation must only delete caches owned by this app")
        core_entries = re.findall(r"""["'](\./[^"']+)["']""", match.group(1))
        if len(core_entries) != len(set(core_entries)):
            fail("sw.js: CORE precache list contains duplicate URLs")
        core_assets = set(core_entries)
        required_assets = {
            "./js/alg.js", "./js/faq.js", "./js/feedback.js", "./js/glossary.js",
            "./js/method.js", "./js/npa.js", "./js/progress-page.js",
            "./js/scenarios.js", "./js/search.js", "./js/teachers.js",
            "./js/tests.js", "./js/tools.js",
            "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-512-maskable.png", "./icons/icon-180.png", "./favicon.svg",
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

# Ensure every icon declared by the installable PWA manifest exists.
manifest = read_json(ROOT / "manifest.webmanifest")
if isinstance(manifest, dict):
    for icon in manifest.get("icons", []):
        if isinstance(icon, dict) and isinstance(icon.get("src"), str):
            safe_repo_file(icon["src"], "manifest.webmanifest")

# Security baseline for the live HTML pages: no inline JS or event-handler attributes.
live_pages = [
    "index.html", "npa.html", "alg.html", "method.html", "tests.html",
    "scenarios.html", "tools.html", "search.html", "guide.html",
    "glossary.html", "faq.html", "teachers.html", "feedback.html",
    "about.html", "progress.html",
]
for page_name in live_pages:
    page = ROOT / page_name
    if not page.is_file():
        fail(f"{page_name}: live page is missing")
        continue
    html = page.read_text(encoding="utf-8-sig")
    csp = re.search(r'Content-Security-Policy"\s+content="([^"]+)', html, re.I)
    if not csp:
        fail(f"{page_name}: Content Security Policy meta tag is missing")
    elif not re.search(r"(?:^|;\s*)script-src\s+'self'(?:\s|;|$)", csp.group(1)):
        fail(f"{page_name}: script-src must be restricted to self")
    elif "'unsafe-inline'" in re.search(r"script-src[^;]*", csp.group(1)).group(0):
        fail(f"{page_name}: script-src must not allow unsafe-inline")
    if re.search(r"\son[a-z]+\s*=", html, re.I):
        fail(f"{page_name}: inline event-handler attribute found")
    for script in re.finditer(r"<script\b([^>]*)>([\s\S]*?)</script>", html, re.I):
        attrs, body = script.group(1), script.group(2)
        if "src=" not in attrs.lower() and body.strip() and not re.search(r"type=['\"]application/json['\"]", attrs, re.I):
            fail(f"{page_name}: inline script block found")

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
        if not isinstance(name, str) or not name.endswith(".json") or "/" in name or chr(92) in name:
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

# Keep translated scenario banks and quizzes structurally aligned with Russian.
if isinstance(bank, dict):
    ru_items = bank.get("items", [])
    ru_by_id = {item.get("id"): item for item in ru_items if isinstance(item, dict)}
    for locale in ("en", "zh"):
        translated_bank = read_json(ROOT / locale / "scenarios" / "bank.json")
        if isinstance(translated_bank, dict):
            translated_items = translated_bank.get("items", [])
            translated_by_id = {item.get("id"): item for item in translated_items if isinstance(item, dict)}
            if set(translated_by_id) != set(ru_by_id):
                fail(f"{locale}/scenarios/bank.json: scenario ids differ from Russian bank")
            translated_index = read_json(ROOT / locale / "scenarios" / "index.json")
            if isinstance(translated_index, dict):
                index_items = translated_index.get("items", [])
                index_ids = {item.get("id") for item in index_items if isinstance(item, dict)}
                if index_ids != set(translated_by_id):
                    fail(f"{locale}/scenarios/index.json: ids differ from translated scenario bank")
            for sid in set(ru_by_id) & set(translated_by_id):
                ru_scenes = ru_by_id[sid].get("scenes", {})
                tr_scenes = translated_by_id[sid].get("scenes", {})
                if set(ru_scenes) != set(tr_scenes):
                    fail(f"{locale}/scenarios/bank.json: scene ids differ for {sid}")
                    continue
                if "start" not in tr_scenes and "e1" not in tr_scenes:
                    fail(f"{locale}/scenarios/bank.json: start scene missing for {sid}")
                for scene_id in set(ru_scenes) & set(tr_scenes):
                    ru_choices = ru_scenes[scene_id].get("choices", []) or []
                    tr_choices = tr_scenes[scene_id].get("choices", []) or []
                    if len(ru_choices) != len(tr_choices):
                        fail(f"{locale}/scenarios/bank.json: choice count differs for {sid}/{scene_id}")
                    if tr_choices and sum(1 for choice in tr_choices if isinstance(choice, dict) and choice.get("correct") is True) != 1:
                        fail(f"{locale}/scenarios/bank.json: expected one correct choice for {sid}/{scene_id}")
                    for choice in tr_choices:
                        if isinstance(choice, dict) and choice.get("next") and choice["next"] not in tr_scenes:
                            fail(f"{locale}/scenarios/bank.json: invalid target in {sid}/{scene_id}")

# Translated quizzes must preserve question identity, type, option count and valid answer indices.
ru_test_entries = test_index.get("tests", []) if isinstance(test_index, dict) else []
for locale in ("en", "zh"):
    locale_index = read_json(ROOT / locale / "tests" / "index.json")
    if not isinstance(locale_index, dict):
        continue
    locale_entries = locale_index.get("tests", [])
    if {entry.get("file") for entry in locale_entries if isinstance(entry, dict)} != {
        entry.get("file") for entry in ru_test_entries if isinstance(entry, dict)
    }:
        fail(f"{locale}/tests/index.json: test file list differs from Russian index")
    for entry in ru_test_entries:
        if not isinstance(entry, dict) or not isinstance(entry.get("file"), str):
            continue
        name = entry["file"]
        ru_path = safe_repo_file(f"tests/{name}", "tests/index.json")
        tr_path = safe_repo_file(f"{locale}/tests/{name}", f"{locale}/tests/index.json")
        if ru_path is None or tr_path is None:
            continue
        ru_data = read_json(ru_path)
        tr_data = read_json(tr_path)
        ru_questions = ru_data.get("questions", []) if isinstance(ru_data, dict) else []
        tr_questions = tr_data.get("questions", []) if isinstance(tr_data, dict) else []
        if len(ru_questions) != len(tr_questions):
            fail(f"{locale}/tests/{name}: question count differs from Russian test")
            continue
        for number, (ru_q, tr_q) in enumerate(zip(ru_questions, tr_questions), 1):
            where = f"{locale}/tests/{name} question {number}"
            if ru_q.get("id") != tr_q.get("id") or ru_q.get("type") != tr_q.get("type"):
                fail(f"{where}: question id or type differs from Russian test")
            ru_options = ru_q.get("options", [])
            tr_options = tr_q.get("options", [])
            if len(ru_options) != len(tr_options):
                fail(f"{where}: option count differs from Russian test")
            correct = tr_q.get("correct", [])
            if tr_q.get("type") != "input" and (
                not isinstance(correct, list)
                or any(type(i) is not int or i < 0 or i >= len(tr_options) for i in correct)
            ):
                fail(f"{where}: translated answer index is invalid")


# Validate URL-bearing fields used by HTML rendering sinks. Internal navigation
# must remain local; external normative sources must use HTTP(S).
method_index = read_json(ROOT / "data" / "method-index.json")
if isinstance(method_index, dict):
    for article in method_index.get("articles", []):
        if not isinstance(article, dict) or not isinstance(article.get("file"), str):
            fail("data/method-index.json: invalid article file reference")
            continue
        article_path = safe_repo_file(article["file"], "data/method-index.json")
        if article_path is None:
            continue
        article_data = read_json(article_path)
        if not isinstance(article_data, dict):
            continue
        for number, section in enumerate(article_data.get("sections", []), 1):
            if isinstance(section, dict):
                figure = section.get("figure")
                if isinstance(figure, dict) and isinstance(figure.get("src"), str):
                    safe_repo_file(figure["src"], f"{article_path.relative_to(ROOT)} section {number}")
        for number, source in enumerate(article_data.get("sources", []), 1):
            if isinstance(source, dict) and "href" in source:
                validate_local_href(source["href"], f"{article_path.relative_to(ROOT)} source {number}")

for data_name in ("glossary.json", "faq.json"):
    data_path = ROOT / "data" / data_name
    data = read_json(data_path)
    if isinstance(data, dict):
        for item_number, item in enumerate(data.get("items", []), 1):
            if not isinstance(item, dict):
                continue
            for link_number, link in enumerate(item.get("links", []), 1):
                if isinstance(link, dict) and "href" in link:
                    validate_local_href(link["href"], f"data/{data_name} item {item_number} link {link_number}")

for data_name in ("npa-220n.json", "npa-323.json", "npa-police.json"):
    data_path = ROOT / "data" / data_name
    data = read_json(data_path)
    if isinstance(data, dict):
        source = data.get("source")
        if isinstance(source, dict) and "url" in source:
            validate_external_url(source["url"], f"data/{data_name} source")


if errors:
    print(f"FAILED: {len(errors)} issue(s) across {checks} JSON reads")
    for error in errors:
        print(f" - {error}")
    sys.exit(1)

print(f"OK: integrity checks passed ({checks} JSON reads)")
