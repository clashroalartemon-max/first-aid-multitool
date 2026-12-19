#!/usr/bin/env python3
"""Validate the multilingual scenario and quiz data used by the static app."""
import json
import re
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
LANGS = ("", "en/", "zh/")
EXPECTED_SCENARIOS = {f"s{i:03d}" for i in range(1, 101)} | {f"k{i:02d}" for i in range(1, 9)}


def load_json(path):
    try:
        with path.open(encoding="utf-8") as handle:
            return json.load(handle)
    except FileNotFoundError:
        fail(f"{path.relative_to(ROOT)}: file not found")
    except json.JSONDecodeError as exc:
        fail(f"{path.relative_to(ROOT)}:{exc.lineno}: invalid JSON: {exc.msg}")


def fail(message):
    ERRORS.append(message)


def validate_scenarios(prefix):
    base = ROOT / prefix / "scenarios" if prefix else ROOT / "scenarios"
    bank = load_json(base / "bank.json")
    index = load_json(base / "index.json")
    items = bank.get("items")
    indexed = index.get("items")
    if not isinstance(items, list) or not isinstance(indexed, list):
        fail(f"{prefix or 'ru'} scenarios: bank/index items must be arrays")
        return
    ids = [item.get("id") for item in items if isinstance(item, dict)]
    if len(ids) != len(items) or len(ids) != len(set(ids)):
        fail(f"{prefix or 'ru'} scenarios: missing or duplicate scenario IDs")
    if set(ids) != EXPECTED_SCENARIOS:
        fail(f"{prefix or 'ru'} scenarios: IDs differ from expected catalog (got {len(ids)})")
    index_ids = [item.get("id") for item in indexed if isinstance(item, dict)]
    if set(index_ids) != set(ids) or len(index_ids) != len(ids):
        fail(f"{prefix or 'ru'} scenarios: index does not match bank")
    for item in items:
        sid = item.get("id", "<unknown>")
        scenes = item.get("scenes")
        start = item.get("start")
        if isinstance(scenes, dict):
            for scene_id, scene in scenes.items():
                if not isinstance(scene, dict) or not scene.get("media"):
                    continue
                media = scene["media"]
                if (
                    not isinstance(media, str)
                    or media.startswith("/")
                    or "\\" in media
                    or ".." in Path(media).parts
                    or re.match(r"^[a-z][a-z0-9+.-]*:", media, re.I)
                ):
                    fail(f"{prefix or 'ru'} {sid}/{scene_id}: unsafe media path")
                    continue
                media_path = (ROOT / media).resolve()
                if not media_path.is_relative_to(ROOT) or not media_path.is_file():
                    fail(f"{prefix or 'ru'} {sid}/{scene_id}: missing media file {media}")
        if not isinstance(scenes, dict) or start not in scenes:
            fail(f"{prefix or 'ru'} {sid}: missing scenes or start scene")
            continue
        if item.get("steps"):
            steps = item["steps"]
            if not isinstance(steps, list) or len(steps) < 2:
                fail(f"{prefix or 'ru'} {sid}: invalid chain steps")
                continue
            for pos, scene_id in enumerate(steps):
                scene = scenes.get(scene_id)
                if not isinstance(scene, dict) or scene.get("end") or not isinstance(scene.get("choices"), list) or not scene["choices"]:
                    fail(f"{prefix or 'ru'} {sid}/{scene_id}: invalid chain step")
                    continue
                for choice in scene["choices"]:
                    result = scenes.get(choice.get("next"))
                    if not isinstance(result, dict) or not result.get("end"):
                        fail(f"{prefix or 'ru'} {sid}/{scene_id}: choice must lead to an ending")
                        continue
                    expected = steps[pos + 1] if pos + 1 < len(steps) else None
                    if result.get("continues") != expected:
                        fail(f"{prefix or 'ru'} {sid}/{scene_id}: invalid chain continuation")
        else:
            reachable, stack = set(), [start]
            while stack:
                scene_id = stack.pop()
                if scene_id in reachable:
                    continue
                reachable.add(scene_id)
                scene = scenes.get(scene_id)
                if not isinstance(scene, dict):
                    fail(f"{prefix or 'ru'} {sid}: missing scene {scene_id}")
                    continue
                if scene.get("end"):
                    if not isinstance(scene.get("verdict"), bool):
                        fail(f"{prefix or 'ru'} {sid}/{scene_id}: ending lacks boolean verdict")
                    continue
                choices = scene.get("choices")
                if not isinstance(choices, list) or not choices:
                    fail(f"{prefix or 'ru'} {sid}/{scene_id}: non-ending scene has no choices")
                    continue
                if sum(choice.get("correct") is True for choice in choices) != 1:
                    fail(f"{prefix or 'ru'} {sid}/{scene_id}: expected exactly one correct choice")
                for choice in choices:
                    target = choice.get("next")
                    if target not in scenes:
                        fail(f"{prefix or 'ru'} {sid}/{scene_id}: missing target {target}")
                    else:
                        stack.append(target)
            for scene_id in scenes:
                if scene_id not in reachable:
                    fail(f"{prefix or 'ru'} {sid}/{scene_id}: unreachable scene")


def validate_tests(prefix):
    base = ROOT / prefix / "tests" if prefix else ROOT / "tests"
    index = load_json(base / "index.json")
    tests = index.get("tests")
    if not isinstance(tests, list) or not tests:
        fail(f"{prefix or 'ru'} tests: invalid test index")
        return
    for entry in tests:
        filename = entry.get("file")
        if not isinstance(filename, str) or Path(filename).name != filename:
            fail(f"{prefix or 'ru'} tests: unsafe/invalid filename")
            continue
        data = load_json(base / filename)
        questions = data.get("questions")
        if not isinstance(questions, list) or len(questions) != entry.get("count"):
            fail(f"{prefix or 'ru'} {filename}: question count differs from index")
            continue
        seen = set()
        for number, question in enumerate(questions, 1):
            qid = question.get("id")
            kind = question.get("type")
            if not qid or qid in seen:
                fail(f"{prefix or 'ru'} {filename} q{number}: missing/duplicate ID")
            seen.add(qid)
            if not question.get("text") or not question.get("explanation") or not question.get("source"):
                fail(f"{prefix or 'ru'} {filename} q{number}: missing text/explanation/source")
            if kind in ("single", "multiple"):
                options, correct = question.get("options"), question.get("correct")
                explanations = question.get("explanations")
                if not isinstance(options, list) or len(options) < 2:
                    fail(f"{prefix or 'ru'} {filename} q{number}: invalid options")
                    continue
                if not isinstance(correct, list) or not correct or any(type(i) is not int or i < 0 or i >= len(options) for i in correct):
                    fail(f"{prefix or 'ru'} {filename} q{number}: invalid correct option indexes")
                if not isinstance(explanations, list) or len(explanations) != len(options):
                    fail(f"{prefix or 'ru'} {filename} q{number}: explanations/options mismatch")
            elif kind == "input":
                accepted = question.get("correct")
                if not isinstance(accepted, list) or not accepted or any(not isinstance(value, str) for value in accepted):
                    fail(f"{prefix or 'ru'} {filename} q{number}: invalid accepted input answers")
            else:
                fail(f"{prefix or 'ru'} {filename} q{number}: unknown question type {kind}")



def validate_test_localization():
    """Keep translated quizzes structurally aligned without requiring identical option order."""
    reference = None
    for prefix in LANGS:
        base = ROOT / prefix / "tests" if prefix else ROOT / "tests"
        index = load_json(base / "index.json")
        if not isinstance(index, dict) or not isinstance(index.get("tests"), list):
            fail(f"{prefix or 'ru'} tests: invalid localization index")
            continue
        entries = index["tests"]
        filenames = [entry.get("file") for entry in entries if isinstance(entry, dict)]
        if len(filenames) != len(entries) or len(filenames) != len(set(filenames)):
            fail(f"{prefix or 'ru'} tests: invalid or duplicate test entries")
        if reference is None:
            reference = filenames
        elif filenames != reference:
            fail(f"{prefix or 'ru'} tests: test order/files differ from Russian catalog")
        signatures = []
        for entry in entries:
            if not isinstance(entry, dict):
                continue
            filename = entry.get("file")
            if not isinstance(filename, str) or Path(filename).name != filename:
                continue
            data = load_json(base / filename)
            if not isinstance(data, dict) or not isinstance(data.get("questions"), list):
                continue
            questions = data["questions"]
            signatures.append((filename, [(q.get("id"), q.get("type")) for q in questions if isinstance(q, dict)]))
        if prefix == "":
            reference_signatures = signatures
        elif "reference_signatures" in locals() and signatures != reference_signatures:
            fail(f"{prefix or 'ru'} tests: question IDs/types/order differ from Russian catalog")



def validate_offline_assets():
    """Fail CI if the service worker precaches a missing or escaping local path."""
    sw_path = ROOT / "sw.js"
    if not sw_path.is_file():
        fail("sw.js: service worker file not found")
        return
    source = sw_path.read_text(encoding="utf-8-sig")
    match = re.search(r"var\s+CORE\s*=\s*\[([\s\S]*?)\];", source)
    if not match:
        fail("sw.js: CORE asset list not found")
        return
    assets = re.findall(r"""["\'](\./[^"\']+)["\']""", match.group(1))
    if not assets:
        fail("sw.js: CORE asset list is empty")
    if len(assets) != len(set(assets)):
        fail("sw.js: CORE asset list contains duplicates")
    for asset in assets:
        # CORE entries may include the same cache-busting query strings as HTML.
        # Filesystem validation must resolve only the URL path, while the
        # service worker keeps the full URL (including its query) for caching.
        parsed = urlsplit(asset)
        relative_text = unquote(parsed.path).removeprefix("./")
        relative = Path(relative_text)
        target = (ROOT / relative).resolve()
        if (
            parsed.scheme
            or parsed.netloc
            or not parsed.path
            or relative.is_absolute()
            or ".." in relative.parts
            or not target.is_relative_to(ROOT)
            or not target.is_file()
        ):
            fail(f"sw.js: missing or unsafe offline asset {asset}")


def validate_knowledge_catalogs():
    """Validate glossary completeness and cross-references between knowledge libraries."""
    glossary = load_json(ROOT / "data" / "glossary.json")
    international = load_json(ROOT / "data" / "international-sources.json")
    special = load_json(ROOT / "data" / "special-conditions.json")

    if not isinstance(glossary, dict) or not isinstance(glossary.get("items"), list):
        fail("glossary: items must be an array")
        glossary_items = []
    else:
        glossary_items = glossary["items"]

    glossary_ids = [item.get("id") for item in glossary_items if isinstance(item, dict)]
    if len(glossary_ids) != len(glossary_items) or any(not value for value in glossary_ids):
        fail("glossary: every item must have an ID")
    if len(glossary_ids) != len(set(glossary_ids)):
        fail("glossary: duplicate item IDs")

    seen_terms = {}
    for item in glossary_items:
        if not isinstance(item, dict):
            fail("glossary: item must be an object")
            continue
        for field in ("term", "definition", "source"):
            if not isinstance(item.get(field), str) or not item[field].strip():
                fail(f"glossary {item.get('id', '<unknown>')}: missing {field}")
        labels = [item.get("term", "")] + (item.get("aliases") if isinstance(item.get("aliases"), list) else [])
        for label in labels:
            if not isinstance(label, str) or not label.strip():
                fail(f"glossary {item.get('id', '<unknown>')}: invalid term/alias")
                continue
            key = label.casefold().strip()
            owner = seen_terms.get(key)
            if owner and owner != item.get("id"):
                fail(f"glossary: duplicate term/alias '{label}' in {owner} and {item.get('id')}")
            seen_terms[key] = item.get("id")
        links = item.get("links")
        if not isinstance(links, list) or not links:
            fail(f"glossary {item.get('id', '<unknown>')}: at least one source/navigation link is required")
            continue
        for link in links:
            href = link.get("href") if isinstance(link, dict) else None
            if not isinstance(href, str) or not href.strip():
                fail(f"glossary {item.get('id', '<unknown>')}: invalid link")
                continue
            parsed = urlsplit(href)
            if parsed.scheme or parsed.netloc:
                if parsed.scheme not in ("http", "https"):
                    fail(f"glossary {item.get('id')}: unsupported external link {href}")
                continue
            relative = Path(unquote(parsed.path or "glossary.html"))
            target = (ROOT / relative).resolve()
            if relative.is_absolute() or ".." in relative.parts or not target.is_relative_to(ROOT) or not target.is_file():
                fail(f"glossary {item.get('id')}: missing or unsafe local link {href}")

    if not isinstance(international, dict) or not isinstance(international.get("sources"), list) or not isinstance(international.get("categories"), list):
        fail("international sources: categories and sources must be arrays")
        return
    categories = [x.get("id") for x in international["categories"] if isinstance(x, dict)]
    sources = international["sources"]
    source_ids = [x.get("id") for x in sources if isinstance(x, dict)]
    if len(categories) != len(set(categories)) or any(not x for x in categories):
        fail("international sources: missing or duplicate category IDs")
    if len(source_ids) != len(sources) or len(source_ids) != len(set(source_ids)):
        fail("international sources: missing or duplicate source IDs")
    category_set = set(categories)
    for source in sources:
        if not isinstance(source, dict):
            fail("international sources: source entry must be an object")
            continue
        if source.get("category") not in category_set:
            fail(f"international source {source.get('id')}: unknown category {source.get('category')}")
        for field in ("title", "organization", "audience", "scope", "status", "url"):
            if not isinstance(source.get(field), str) or not source[field].strip():
                fail(f"international source {source.get('id')}: missing {field}")
        if not str(source.get("url", "")).startswith("https://"):
            fail(f"international source {source.get('id')}: source URL must use HTTPS")

    if not isinstance(special, dict) or not isinstance(special.get("tracks"), list):
        fail("special conditions: tracks must be an array")
        return
    track_ids = [x.get("id") for x in special["tracks"] if isinstance(x, dict)]
    if len(track_ids) != len(special["tracks"]) or len(track_ids) != len(set(track_ids)):
        fail("special conditions: missing or duplicate track IDs")
    known_sources = set(source_ids)
    for track in special["tracks"]:
        if not isinstance(track, dict):
            fail("special conditions: track entry must be an object")
            continue
        for field in ("title", "audience", "description"):
            if not isinstance(track.get(field), str) or not track[field].strip():
                fail(f"special conditions {track.get('id')}: missing {field}")
        if not isinstance(track.get("topics"), list) or not track["topics"]:
            fail(f"special conditions {track.get('id')}: topics must be a non-empty array")
        refs = track.get("sources")
        if not isinstance(refs, list) or not refs:
            fail(f"special conditions {track.get('id')}: sources must be a non-empty array")
            continue
        for source_id in refs:
            if source_id not in known_sources:
                fail(f"special conditions {track.get('id')}: unknown international source ID {source_id}")


def validate_npa_registry(prefix):
    """Ensure every legal-library index entry resolves and is precached offline."""
    language = prefix or "ru/"
    index_path = ROOT / prefix / "data" / "npa-list.json"
    index = load_json(index_path)
    items = index.get("items") if isinstance(index, dict) else None
    if not isinstance(items, list):
        fail(f"{language} NPA registry: items must be an array")
        return
    sw_path = ROOT / "sw.js"
    source = sw_path.read_text(encoding="utf-8-sig") if sw_path.is_file() else ""
    match = re.search(r"var\s+CORE\s*=\s*\[([\s\S]*?)\];", source)
    assets = set(re.findall(r"""["'](\./[^"']+)["']""", match.group(1))) if match else set()
    if not match:
        fail("sw.js: CORE asset list unavailable for NPA registry validation")
    seen = set()
    for entry in items:
        if not isinstance(entry, dict):
            fail(f"{language} NPA registry: each entry must be an object")
            continue
        for field in ("title", "short"):
            if not isinstance(entry.get(field), str) or not entry[field].strip():
                fail(f"{language} NPA registry: missing {field} for {entry.get('file', '<unknown>')}")
        filename = entry.get("file")
        if not isinstance(filename, str) or not filename.endswith(".json"):
            fail(f"{language} NPA registry: invalid document file path {filename}")
            continue
        relative = Path(filename)
        target = (ROOT / prefix / relative).resolve()
        if relative.is_absolute() or ".." in relative.parts or not target.is_relative_to(ROOT) or not target.is_file():
            fail(f"{language} NPA registry: missing or unsafe document file {filename}")
            continue
        asset = "./" + prefix + filename
        if asset not in assets:
            fail(f"{language} NPA registry: document is not included in offline CORE cache: {asset}")
        if filename in seen:
            fail(f"{language} NPA registry: duplicate document path {filename}")
        seen.add(filename)

def validate_glossary_npa_anchors(prefix):
    """Ensure glossary links into the legal library point to real document articles."""
    language = prefix or "ru/"
    glossary = load_json(ROOT / prefix / "data" / "glossary.json")
    index = load_json(ROOT / prefix / "data" / "npa-list.json")
    if not isinstance(glossary, dict) or not isinstance(glossary.get("items"), list):
        return
    if not isinstance(index, dict) or not isinstance(index.get("items"), list):
        return
    articles_by_doc = {}
    for entry in index["items"]:
        if not isinstance(entry, dict) or not isinstance(entry.get("file"), str):
            continue
        doc = load_json(ROOT / prefix / entry["file"])
        if isinstance(doc, dict) and isinstance(doc.get("articles"), list):
            articles_by_doc[doc.get("id")] = {a.get("id") for a in doc["articles"] if isinstance(a, dict)}
    for item in glossary["items"]:
        if not isinstance(item, dict):
            continue
        for link in item.get("links", []):
            href = link.get("href") if isinstance(link, dict) else None
            if not isinstance(href, str) or not href.startswith("npa.html#"):
                continue
            target = href.split("#", 1)[1]
            doc_id, separator, article_id = target.partition("/")
            if not separator or doc_id not in articles_by_doc or article_id not in articles_by_doc[doc_id]:
                fail(f"{language} glossary {item.get('id', item.get('term', '<unknown>'))}: broken NPA article link {href}")


ERRORS = []
for language in LANGS:
    validate_scenarios(language)
    validate_tests(language)
validate_test_localization()
validate_offline_assets()
validate_knowledge_catalogs()
for language in LANGS:
    validate_npa_registry(language)
    validate_glossary_npa_anchors(language)

if ERRORS:
    print(f"Content validation failed: {len(ERRORS)} error(s)")
    for error in ERRORS:
        print(f" - {error}")
    sys.exit(1)

print("Content validation passed: scenarios, aligned tests, offline assets, glossary, NPA registries and knowledge-library cross-references in RU, EN and ZH.")
