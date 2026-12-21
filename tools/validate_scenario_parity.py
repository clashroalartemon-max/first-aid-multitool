#!/usr/bin/env python3
"""Check that RU/EN/ZH scenario banks preserve the same learning logic.

This validates structure and decision parity only; it does not certify medical accuracy.
"""
import json
import sys
from pathlib import Path
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
LANGS = (("", "RU"), ("en/", "EN"), ("zh/", "ZH"))
ERRORS = []


def fail(message):
    ERRORS.append(message)


def load_bank(prefix):
    path = ROOT / prefix / "scenarios" / "bank.json" if prefix else ROOT / "scenarios" / "bank.json"
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        fail(f"{path.relative_to(ROOT)}: cannot read JSON: {exc}")
        return {"topics": [], "items": []}
    if not isinstance(data, dict) or not isinstance(data.get("items"), list):
        fail(f"{path.relative_to(ROOT)}: expected object with items[]")
        return {"topics": [], "items": []}
    return data


def scenario_map(bank, language):
    result = {}
    for item in bank["items"]:
        if not isinstance(item, dict) or not isinstance(item.get("id"), str):
            fail(f"{language}: scenario without string id")
            continue
        sid = item["id"]
        if sid in result:
            fail(f"{language} {sid}: duplicate scenario id")
        result[sid] = item
    return result


def compare_scene(item, peer, language, sid, scene_id):
    scene = item.get("scenes", {}).get(scene_id)
    other = peer.get("scenes", {}).get(scene_id)
    if not isinstance(scene, dict) or not isinstance(other, dict):
        fail(f"{language} {sid}/{scene_id}: scene missing or not an object")
        return
    choices = scene.get("choices", [])
    other_choices = other.get("choices", [])
    if not isinstance(choices, list) or not isinstance(other_choices, list):
        fail(f"{language} {sid}/{scene_id}: choices must be arrays")
        return
    if len(choices) != len(other_choices):
        fail(f"{language} {sid}/{scene_id}: choice count differs from RU")
    if bool(scene.get("end")) != bool(other.get("end")):
        fail(f"{language} {sid}/{scene_id}: terminal-scene flag differs from RU")
    if scene.get("verdict") != other.get("verdict"):
        fail(f"{language} {sid}/{scene_id}: verdict differs from RU")
    if sorted((scene.get("statuses") or {}).keys()) != sorted((other.get("statuses") or {}).keys()):
        fail(f"{language} {sid}/{scene_id}: status fields differ from RU")

    if choices:
        correct = [c for c in choices if isinstance(c, dict) and c.get("correct") is True]
        other_correct = [c for c in other_choices if isinstance(c, dict) and c.get("correct") is True]
        if len(correct) != 1:
            fail(f"RU {sid}/{scene_id}: decision scene must have exactly one correct choice")
        if len(other_correct) != 1:
            fail(f"{language} {sid}/{scene_id}: decision scene must have exactly one correct choice")
        for idx, choice in enumerate(choices):
            if not isinstance(choice, dict):
                fail(f"{language} {sid}/{scene_id}: choice {idx + 1} is not an object")
                continue
            if idx >= len(other_choices) or not isinstance(other_choices[idx], dict):
                continue
            translated = other_choices[idx]
            for field in ("correct", "next"):
                if choice.get(field) != translated.get(field):
                    fail(f"{language} {sid}/{scene_id}: choice {idx + 1} field {field} differs from RU")
            for field in ("text", "comment", "source"):
                if not isinstance(choice.get(field), str) or not choice.get(field).strip():
                    fail(f"RU {sid}/{scene_id}: choice {idx + 1} missing {field}")
                if not isinstance(translated.get(field), str) or not translated.get(field).strip():
                    fail(f"{language} {sid}/{scene_id}: choice {idx + 1} missing {field}")
            target = choice.get("next")
            if not isinstance(target, str) or target not in item.get("scenes", {}):
                fail(f"RU {sid}/{scene_id}: choice {idx + 1} points to missing scene {target!r}")
            target_other = translated.get("next")
            if not isinstance(target_other, str) or target_other not in peer.get("scenes", {}):
                fail(f"{language} {sid}/{scene_id}: choice {idx + 1} points to missing scene {target_other!r}")
    else:
        if not scene.get("end"):
            fail(f"RU {sid}/{scene_id}: scene has no choices and is not terminal")
        if not other.get("end"):
            fail(f"{language} {sid}/{scene_id}: scene has no choices and is not terminal")
        if not isinstance(scene.get("verdict"), bool):
            fail(f"RU {sid}/{scene_id}: terminal scene must have boolean verdict")
        if not isinstance(other.get("verdict"), bool):
            fail(f"{language} {sid}/{scene_id}: terminal scene must have boolean verdict")


def validate_zh_s089_intro(bank):
    """Keep four copies of the same s089 description synchronized."""
    media = "scenarios/media/s089-intro.svg"
    try:
        index = json.loads((ROOT / "zh" / "scenarios" / "index.json").read_text(encoding="utf-8"))
        entries = [item for item in index["items"] if item.get("id") == "s089"]
        if len(entries) != 1:
            fail("ZH s089: expected one scenario index entry")
            return
        case = bank["s089"]
        opening = case["scenes"][case["start"]]
        if opening.get("media") != media:
            fail("ZH s089: introductory illustration mapping changed")
            return
        illustration = ElementTree.parse(ROOT / "zh" / media).getroot()
    except (OSError, ValueError, KeyError, TypeError, AttributeError, ElementTree.ParseError):
        fail("ZH s089: cannot read the introductory description")
        return
    expected = case.get("description")
    if not isinstance(expected, str) or not expected.strip():
        fail("ZH s089: bank description is empty")
        return
    for surface, value in (
        ("index description", entries[0].get("description")),
        ("opening caption", opening.get("caption")),
        ("SVG accessible name", illustration.get("aria-label")),
    ):
        if value != expected:
            fail(f"ZH s089: {surface} differs from bank description")


def main():
    banks = [(language, load_bank(prefix)) for prefix, language in LANGS]
    maps = [(language, scenario_map(bank, language)) for language, bank in banks]
    validate_zh_s089_intro(dict(maps)["ZH"])
    reference_language, reference_bank = banks[0]
    reference_map = maps[0][1]
    reference_ids = list(reference_map)
    reference_topics = [topic.get("id") for topic in reference_bank.get("topics", []) if isinstance(topic, dict)]

    for (language, bank), (_, current_map) in zip(banks[1:], maps[1:]):
        topic_ids = [topic.get("id") for topic in bank.get("topics", []) if isinstance(topic, dict)]
        if topic_ids != reference_topics:
            fail(f"{language}: topic IDs/order differ from RU")
        if list(current_map) != reference_ids:
            missing = sorted(set(reference_ids) - set(current_map))
            extra = sorted(set(current_map) - set(reference_ids))
            fail(f"{language}: scenario IDs/order differ from RU (missing={missing}, extra={extra})")

    scene_count = 0
    choice_count = 0
    terminal_count = 0
    for sid, item in reference_map.items():
        scenes = item.get("scenes")
        if not isinstance(scenes, dict) or not scenes:
            fail(f"RU {sid}: missing scenes object")
            continue
        if item.get("start") not in scenes:
            fail(f"RU {sid}: start scene does not exist")
        for language, current_map in maps:
            peer = current_map.get(sid)
            if peer is None:
                continue
            if item.get("topic") != peer.get("topic") or item.get("level") != peer.get("level"):
                fail(f"{language} {sid}: topic or level differs from RU")
            peer_scenes = peer.get("scenes", {})
            if set(peer_scenes) != set(scenes):
                fail(f"{language} {sid}: scene IDs differ from RU")
            if peer.get("start") != item.get("start"):
                fail(f"{language} {sid}: start scene differs from RU")
            for scene_id in scenes:
                compare_scene(item, peer, language, sid, scene_id)
        for scene in scenes.values():
            scene_count += 1
            choices = scene.get("choices", []) if isinstance(scene, dict) else []
            choice_count += len(choices) if isinstance(choices, list) else 0
            if isinstance(scene, dict) and scene.get("end"):
                terminal_count += 1

    if ERRORS:
        print(f"Scenario parity validation failed: {len(ERRORS)} error(s)")
        for error in ERRORS:
            print(" - " + error)
        return 1
    print(
        f"Scenario parity passed: {len(reference_ids)} scenarios, "
        f"{scene_count} scenes, {choice_count} choices, {terminal_count} endings "
        "with aligned RU/EN/ZH decision logic."
    )
    print("Note: structural parity is not clinical validation.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
