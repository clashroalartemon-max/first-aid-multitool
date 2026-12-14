#!/usr/bin/env python3
"""Structural coverage audit; keyword hits are review leads, not medical findings."""
import json, re, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LANGS = {"ru": "", "en": "en/", "zh": "zh/"}
TERMS = {
 "ru": {"poisoning/vomiting": r"отравлен|рвот|промыван|яд", "snake/venom": r"зме|укус|ядовит", "resuscitation/breathing": r"с\\.?л\\.?р|реанимац|пульс|дыхани|анд", "bleeding/tourniquet": r"кровотеч|жгут|артериальн", "burns/temperature": r"ожог|охлажден|обморож|перегрев", "environmental hazards": r"электр|провод|газ|дым", "drowning": r"утоплен|вод[аые]"},
 "en": {"poisoning/vomiting": r"poison|vomit|induce|gastric", "snake/venom": r"snake|bite|venom", "resuscitation/breathing": r"cpr|pulse|breath|aed|resuscitat", "bleeding/tourniquet": r"bleed|tourniquet|arterial", "burns/temperature": r"burn|cool|frost|overheat", "environmental hazards": r"electric|wire|gas leak|smoke", "drowning": r"drown|water|submerg"},
 "zh": {"poisoning/vomiting": r"中毒|呕吐|催吐|毒", "snake/venom": r"蛇|咬伤|毒液", "resuscitation/breathing": r"心肺复苏|脉搏|呼吸|除颤", "bleeding/tourniquet": r"出血|止血带|动脉", "burns/temperature": r"烧伤|烫伤|冷却|冻伤", "environmental hazards": r"电|电线|煤气|烟", "drowning": r"溺水|水中|水"}
}
errors=[]
def read(path):
 try: return json.loads(path.read_text(encoding="utf-8"))
 except Exception as exc:
  errors.append(f"{path}: {exc}"); return {}
def main():
 catalogs={}
 print("SCENARIO AUDIT — structural checks only; no clinical certification")
 for lang,prefix in LANGS.items():
  base=ROOT/(prefix+"scenarios")
  bank,index=read(base/"bank.json"),read(base/"index.json")
  items=bank.get("items",[]); indexed=index.get("items",[])
  byid={x.get("id"):x for x in items if isinstance(x,dict)}
  catalogs[lang]=byid
  if len(items)!=108 or len(byid)!=108: errors.append(f"{lang}: expected 108 unique scenarios")
  if len(indexed)!=len(items) or {x.get("id") for x in indexed}!=set(byid): errors.append(f"{lang}: index mismatch")
  topics=Counter(x.get("topic") for x in items); levels=Counter(str(x.get("level")) for x in items)
  scenes=sum(len(x.get("scenes",{})) for x in items)
  choices=[c for x in items for s in x.get("scenes",{}).values() for c in s.get("choices",[])]
  no_source=sum(not c.get("source") for c in choices); no_comment=sum(not c.get("comment") for c in choices)
  print(f"{lang}: {len(items)} items, {scenes} scene nodes, {len(choices)} choices; topics={dict(sorted(topics.items()))}; levels={dict(sorted(levels.items()))}; missing sources={no_source}; missing explanations={no_comment}")
  if no_source or no_comment: errors.append(f"{lang}: choice metadata missing")
  candidates=[]
  for sid,item in byid.items():
   parts=[item.get("title",""),item.get("description","")]
   for scene in item.get("scenes",{}).values():
    parts.append(scene.get("caption",""))
    for ch in scene.get("choices",[]): parts.extend([ch.get("text",""),ch.get("comment","")])
   corpus=" ".join(parts).lower()
   labels=[name for name,pattern in TERMS[lang].items() if re.search(pattern,corpus,re.I)]
   if labels: candidates.append((sid,item.get("title",""),labels))
  print(f"{lang}: {len(candidates)} keyword-triage candidates (manual review required)")
  for sid,title,labels in candidates: print(f"  REVIEW {sid} | {title} | {', '.join(labels)}")
 ru=set(catalogs["ru"])
 for lang in ("en","zh"):
  if set(catalogs[lang])!=ru: errors.append(f"{lang}: IDs differ from RU")
  for sid in ru & set(catalogs[lang]):
   for field in ("topic","level"):
    if catalogs[lang][sid].get(field)!=catalogs["ru"][sid].get(field): errors.append(f"{lang} {sid}: {field} mismatch")
 if errors:
  print(f"FAILED: {len(errors)} structural issue(s)")
  for e in errors: print(" - "+e)
  return 1
 print("PASS: RU/EN/ZH catalog IDs and metadata parity are intact.")
 print("NOTE: keyword matches are not diagnoses; this script does not assess clinical correctness.")
 return 0
if __name__=="__main__": sys.exit(main())
