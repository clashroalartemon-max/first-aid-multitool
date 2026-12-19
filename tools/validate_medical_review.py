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
        evidence_contents = []
        for relative in finding.get("paths", []):
            path = (ROOT / relative).resolve()
            if not path.is_relative_to(ROOT) or not path.is_file():
                fail(f"{fid}: missing or unsafe evidence path {relative}")
                continue
            evidence_contents.append(path.read_text(encoding="utf-8"))
        if evidence and not any(needle in "\n".join(evidence_contents) for needle in evidence):
            fail(f"{fid}: no evidence excerpt found in any referenced content path")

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

    # Practical first-aid safeguards must be consistent across the algorithm, articles, quizzes and scenario bank.
    algorithm_expectations = {
        "data/algorithm.json": {
            "6.1": ("Не закрывайте рану самодельной герметичной повязкой", "Оставьте рану открытой", "трёхстороннюю"),
            "6.2": ("Не вызывайте рвоту", "токсикологическим центром"),
            "6.3": ("обездвижьте укушенную конечность", "Не распространяйте охлаждение на укусы змей"),
        },
        "en/data/algorithm.json": {
            "6.1": ("Do not apply an improvised airtight dressing", "Leave the wound exposed", "three-sided"),
            "6.2": ("Do not induce vomiting", "poison centre"),
            "6.3": ("immobilise the bitten limb", "Do not apply this cooling advice to snakebites"),
        },
        "zh/data/algorithm.json": {
            "6.1": ("不要使用塑料膜或自制密封敷料", "让伤口保持开放", "三边固定"),
            "6.2": ("不要催吐", "中毒控制中心"),
            "6.3": ("将被咬肢体固定", "不要把此冷却建议用于蛇咬伤"),
        },
    }
    for relative, expected_nodes in algorithm_expectations.items():
        data = load_json(ROOT / relative)
        if not data:
            continue
        nodes = {node.get("id"): node for node in data.get("nodes", [])}
        for node_id, phrases in expected_nodes.items():
            node = nodes.get(node_id)
            if not node:
                fail(f"{relative}: missing algorithm node {node_id}")
                continue
            practical = " ".join(node.get("how", []))
            for phrase in phrases:
                if phrase not in practical:
                    fail(f"{relative}: node {node_id} missing safety instruction: {phrase}")
            if node_id == "6.2" and any(term in practical.lower() for term in ("1–1,5 литра", "1-1.5 litres", "1-1.5 升", "induce vomiting by irritating", "刺激喉咙后部催吐")):
                fail(f"{relative}: legacy home gastric-lavage instruction returned")
            if node_id == "6.3" and any(term in practical.lower() for term in ("охлаждение места укуса", "cool the bite site", "冷却咬伤部位", "обильное питье", "plenty of fluids", "大量液体")):
                fail(f"{relative}: legacy snakebite instruction returned")

    for relative in [
        "data/method/m11-travmy.json",
        "en/data/method/m11-travmy.json",
        "zh/data/method/m11-travmy.json",
    ]:
        data = load_json(ROOT / relative)
        if not data:
            continue
        chest = next((s for s in data.get("sections", []) if s.get("heading") in {"Открытая рана грудной клетки", "Open chest wound", "开放性胸部伤口"}), None)
        combined = json.dumps(chest, ensure_ascii=False) if chest else ""
        if not chest or not any(term in combined for term in ("неокклюзион", "non-occlusive", "非密封")):
            fail(f"{relative}: chest-wound section must describe a non-occlusive first-aid option")
        valve_phrase = "three-sided" if relative.startswith("en/") else "三边固定" if relative.startswith("zh/") else "трёхсторон"
        if valve_phrase not in combined:
            fail(f"{relative}: chest-wound section must document a three-sided/vented valve dressing")
        if any(term in combined for term in ("На рану — воздухонепроницаемый материал", "airtight material is placed on the wound", "在伤口上放置密封材料")):
            fail(f"{relative}: legacy improvised airtight chest dressing returned")

    for relative in [
        "tests/test-04-krovotecheniya.json",
        "en/tests/test-04-krovotecheniya.json",
        "zh/tests/test-04-krovotecheniya.json",
    ]:
        data = load_json(ROOT / relative)
        if not data:
            continue
        questions = {q.get("id"): q for q in data.get("questions", [])}
        for qid, phrase in (("q10", "poison centre" if relative.startswith("en/") else "токсиколог" if relative.startswith("tests/") else "中毒控制中心"),
                            ("q13", "non-occlusive" if relative.startswith("en/") else "неокклюзион" if relative.startswith("tests/") else "非密封")):
            q = questions.get(qid)
            combined = json.dumps(q, ensure_ascii=False).lower() if q else ""
            if not q or phrase.lower() not in combined or q.get("correct") != [0]:
                fail(f"{relative}: {qid} must assess safe first-aid practice, not the unsafe legacy action")

    for relative in ["scenarios/bank.json", "en/scenarios/bank.json", "zh/scenarios/bank.json"]:
        data = load_json(ROOT / relative)
        if not data:
            continue
        items = {item.get("id"): item for item in data.get("items", [])}
        for sid in ("s038", "s068", "s086", "s087"):
            item = items.get(sid)
            choices = item.get("scenes", {}).get("start", {}).get("choices", []) if item else []
            correct = [choice for choice in choices if choice.get("correct") is True]
            if len(correct) != 1:
                fail(f"{relative}: {sid} must have exactly one correct choice")
                continue
            advice = correct[0].get("text", "").lower()
            forbidden = {
                "s038": ("приподнятыми ногами", "cold on the abdomen", "холод на живот", "elevate the legs"),
                "s068": ("герметичную повязку", "airtight dressing", "气密敷料"),
                "s086": (),
                "s087": (),
            }[sid]
            if any(term.lower() in advice for term in forbidden):
                fail(f"{relative}: {sid} still marks unsafe legacy advice as correct")

    # Positioning and hypothermia safeguards: leg elevation is not a universal shock intervention.
    position_expectations = {
        "data/method/m14-polozhenie-tela.json": ("Не поднимайте ноги рутинно", "Не перемещайте человека"),
        "en/data/method/m14-polozhenie-tela.json": ("Do not routinely raise the legs", "Avoid unnecessary movement"),
        "zh/data/method/m14-polozhenie-tela.json": ("不要常规抬高双腿", "避免不必要的移动"),
    }
    for relative, phrases in position_expectations.items():
        data = load_json(ROOT / relative)
        if not data:
            continue
        combined = json.dumps(data, ensure_ascii=False)
        for phrase in phrases:
            if phrase not in combined:
                fail(f"{relative}: missing positioning safety instruction: {phrase}")
        if relative.startswith("data/") and "Лежа на спине с приподнятыми ногами" in combined:
            fail(f"{relative}: universal leg elevation after traumatic bleeding returned")

    hypothermia_expectations = {
        "data/method/m09-pereohlazhdenie.json": ("безопасно глотает", "Растирать отмороженные участки снегом"),
        "en/data/method/m09-pereohlazhdenie.json": ("can swallow safely", "Rub frostbitten areas with snow"),
        "zh/data/method/m09-pereohlazhdenie.json": ("能安全吞咽", "不要摩擦"),
    }
    for relative, phrases in hypothermia_expectations.items():
        data = load_json(ROOT / relative)
        if not data:
            continue
        combined = json.dumps(data, ensure_ascii=False).lower()
        for phrase in phrases:
            if phrase.lower() not in combined:
                fail(f"{relative}: missing hypothermia/frostbite safeguard: {phrase}")

    # Additional scenario-level safeguards for bleeding, epistaxis, amputation, choking, head injury, anaphylaxis and hypothermia.
    scenario_safety = {
        "scenarios/bank.json": {
            "s034": ("давящую повязку", ("приподнять голень", "поднять ноги")),
            "s035": ("прижать мягкую часть носа", ("приложить холод", "приложить лёд")),
            "s036": ("не допуская контакта ткани со льдом", ("прямо в лёд", "положить прямо в лёд")),
            "s061": ("не выполнять слепой поиск пальцами", ()),
            "s065": ("Не перемещать без необходимости", ("приподнятой головой",)),
            "s091": ("автоинъектор адреналина", ()),
            "k06:e4": ("Не поднимать ноги автоматически", ()),
            "k07:e2": ("безопасно глотает", ()),
            "s080": ("полностью в сознании и нормально глотает", ()),
            "s082": ("разрезать мокрую одежду", ()),
            "s012": ("не приближаться к проводу", ("обесточить линию самостоятельно",)),
            "s017": ("безопасным укрытием", ()),
            "s049": ("прекратить прикосновения при анализе", ("реанимацию не прерывают",)),
            "s056": ("между пупком и рёберной дугой", ("толчки под грудину",)),
            "s079": ("не приближаться и не касаться пострадавшего", ("проверить ток самостоятельно",)),
            "s093": ("5 начальных спасательных вдохов", ("только компрессии без попытки вдохов",)),
            "k02:e3": ("продолжая компрессии при возможности", ("не прерывая компрессий",)),
            "s083": ("начать активное охлаждение", ("оставить на солнце",)),
            "s095": ("если нет травмы, боли или затруднения дыхания", ()),
            "s097": ("немедленно вызвать 112/103", ("уложить с приподнятой головой",)),
            "s085": ("Остаться в безопасном месте", ("Быстро войти",)),
            "k05:e1": ("Остаться в безопасном месте", ("Войти и вынести",)),
            "k04:e2": ("до пяти толчков", ("Продолжать удары по спине, пока",)),
            "k01:e3": ("Одновременно организовать", ("Сначала остановить кровотечение",)),
            "s075": ("не менее 20 минут", ("Приложить лёд",)),
            "s077": ("не менее 20 минут", ("Нейтрализовать кислоту",)),
        },
        "en/scenarios/bank.json": {
            "s034": ("pressure dressing", ("raise the leg", "elevate the legs")),
            "s035": ("pinch the soft part of the nose", ("apply cold", "apply ice")),
            "s036": ("without direct contact between tissue and ice", ("directly on ice",)),
            "s061": ("never perform a blind finger sweep", ()),
            "s065": ("Avoid unnecessary movement", ("head elevated",)),
            "s091": ("adrenaline auto-injector", ()),
            "k06:e4": ("Do not automatically raise the legs", ()),
            "k07:e2": ("able to swallow safely", ()),
            "s080": ("fully alert and swallowing normally", ()),
            "s082": ("cut off wet clothing", ()),
            "s012": ("do not approach the wire", ("disconnect the line yourself",)),
            "s017": ("safe barrier", ()),
            "s049": ("stop touching the person during rhythm analysis", ("resuscitation is not interrupted",)),
            "s056": ("between the navel and rib cage", ("push under the sternum",)),
            "s079": ("do not approach or touch the casualty", ("check the current yourself",)),
            "s093": ("5 initial rescue breaths", ("compressions only without attempting breaths",)),
            "k02:e3": ("continuing compressions if possible", ("without interrupting compressions",)),
            "s083": ("start active cooling", ("leave the person in the sun",)),
            "s095": ("if there is no injury, pain or breathing difficulty", ()),
            "s097": ("call emergency services immediately", ("put your head to bed",)),
            "s085": ("Stay in a safe area", ("Quickly enter",)),
            "k05:e1": ("Stay in a safe area", ("Enter and carry out",)),
            "k04:e2": ("up to five abdominal thrusts", ("Continue hitting the back until",)),
            "k01:e3": ("at the same time", ("Stop the driver's bleeding first",)),
            "s075": ("at least 20 minutes", ("Apply ice",)),
            "s077": ("at least 20 minutes", ("Neutralize the acid",)),
        },
        "zh/scenarios/bank.json": {
            "s034": ("加压包扎", ("抬高肢体", "抬高双腿")),
            "s035": ("捏住鼻子柔软部分", ("冷敷", "冰敷")),
            "s036": ("避免组织直接接触冰块", ("直接放在冰块上",)),
            "s061": ("不要盲目用手指探查", ()),
            "s065": ("避免不必要的移动", ("抬高头部",)),
            "s091": ("肾上腺素自动注射器", ()),
            "k06:e4": ("不要自动抬高双腿", ()),
            "k07:e2": ("能安全吞咽", ()),
            "s080": ("完全清醒且能正常吞咽", ()),
            "s082": ("剪开湿衣", ()),
            "s012": ("不要接近电线", ("自行断电",)),
            "s017": ("安全屏障", ()),
            "s049": ("设备分析心律或电击时所有人离开伤者", ("复苏不中断",)),
            "s056": ("肚脐与肋缘之间", ("推至胸骨下",)),
            "s079": ("在专业人员确认断电前，不要接近或触碰伤者", ("自行检查电流",)),
            "s093": ("5次初始救援呼吸", ("仅进行胸外按压而不尝试人工呼吸",)),
            "k02:e3": ("贴片时继续按压", ("无需中断按压",)),
            "s083": ("立即主动降温", ("让伤者留在阳光下",)),
            "s095": ("如无外伤、疼痛或呼吸困难", ()),
            "s097": ("立即呼叫急救", ("上床睡觉",)),
            "s085": ("留在安全区域", ("快速进入",)),
            "k05:e1": ("留在安全区域", ("进入并救出",)),
            "k04:e2": ("最多五次腹部冲击", ("继续敲打背部，直到",)),
            "k01:e3": ("同时", ("先给司机止血",)),
            "s075": ("至少20分钟", ("将袋装冰块直接敷在",)),
            "s077": ("至少20分钟", ("中和酸",)),
        },
    }
    for relative, checks in scenario_safety.items():
        data = load_json(ROOT / relative)
        if not data:
            continue
        items = {item.get("id"): item for item in data.get("items", [])}
        for key, (required, forbidden) in checks.items():
            if ":" in key:
                sid, scene_id = key.split(":", 1)
            else:
                sid, scene_id = key, "start"
            item = items.get(sid)
            scene = item.get("scenes", {}).get(scene_id, {}) if item else {}
            choices = scene.get("choices", [])
            correct = [choice for choice in choices if choice.get("correct") is True]
            if len(correct) != 1:
                fail(f"{relative}: {key} must have exactly one correct choice")
                continue
            advice = correct[0].get("text", "").lower()
            if required.lower() not in advice:
                fail(f"{relative}: {key} missing evidence-based safety phrase: {required}")
            for phrase in forbidden:
                if phrase.lower() in advice:
                    fail(f"{relative}: {key} still marks unsafe action as correct: {phrase}")

        # Explanatory feedback must not accidentally recommend cold for suspected internal bleeding.
        for key in ("s064", "k06"):
            case = json.dumps(items.get(key, {}), ensure_ascii=False).lower()
            if key not in items or any(token in case for token in ("литра", "liter of blood", "a liter", "a litre", "一升")):
                fail(f"{relative}: {key} missing or unsupported blood-loss estimate")
        s038 = items.get("s038")
        choices = s038.get("scenes", {}).get("start", {}).get("choices", []) if s038 else []
        incorrect = [choice for choice in choices if choice.get("correct") is False]
        for choice in incorrect:
            feedback = (choice.get("comment", "") + " " + choice.get("text", "")).lower()
            bad_terms = {
                "scenarios/bank.json": ("покой, холод", "обеспечить покой, холод"),
                "en/scenarios/bank.json": ("peace, cold", "rest, cold"),
                "zh/scenarios/bank.json": ("平静、寒冷", "安静、寒冷"),
            }.get(relative, ())
            if any(term in feedback for term in bad_terms):
                fail(f"{relative}: s038 feedback must not recommend cold for suspected internal bleeding")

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
