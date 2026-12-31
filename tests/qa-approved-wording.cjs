"use strict";
// Baseline snapshots still carry the pre-QA wording. Map that wording to the
// approved corrections before comparing structure with the current release.
const fs=require("node:fs"), path=require("node:path"), vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const pairs=[
  ["Сердечно-легочная","Сердечно-лёгочная"],
  ["сердечно-легочная","сердечно-лёгочная"],
  ["сердечно-легочной","сердечно-лёгочной"],
  ["сердечно-легочную","сердечно-лёгочную"],
  ["сердечно-легочною","сердечно-лёгочною"],
  ["включенная","включённая"],
  ["четко","чётко"],
  ["Уважить просьбу","Выполнить просьбу"],
  ["Аварийка, знак и жилет","Аварийная сигнализация, знак и жилет"],
  ["Дозапись вызова","Повторный вызов"],
  ["List of states","List of conditions"],
  ["List of events","List of measures"],
  ["list of states","list of conditions"],
  ["list of activities","list of measures"],
  ["Transfer of the victim","Handover of the casualty"],
  ["General inspection","Primary survey"],
  ["Stable side position","Recovery position"],
  ["Urgent necessity","Necessity"],
  ["Convulsive attack","Seizure"],
  ["TermBreathA","TermBreathingA"],
  ["BreathSelected","BreathingSelected"],
  ["'Breath'","'Breathing'"],
  ["10 topics · 100 cases · 21 tests","10 topics · 100 source cases · 21 tests. The practice catalogue expands these to 500 routes."],
  ["10 тем · 100 ситуаций · 21 тест","10 тем · 100 исходных ситуаций · 21 тест. В каталоге практики они разворачиваются в 500 маршрутов."],
  ["10 个主题 · 100 个情景 · 21 套测验","10 个主题 · 100 个原始情景 · 21 套测验。练习目录会将其扩展为 500 条路线。"],
  ["州列表","状态清单"],
  ["活动一览","措施清单"],
  ["订单号 220n","第220n号令"],
  ["订单编号 220n","第220n号令"],
  ["固定化","固定"],
  ["转移至大队","移交给急救人员"],
  ["transferring the victim to the brigade","handing the casualty over to the ambulance crew"],
  ["Громко и четко сообщите пострадавшему и окружающим: «Я сотрудник полиции, оказываю первую помощь, вызвана скорая».","Громко и чётко сообщите: «Я сотрудник полиции, оказываю первую помощь, скорая вызвана»."],
  ["Громко и чётко сообщите пострадавшему и окружающим: «Я сотрудник полиции, оказываю первую помощь, вызвана скорая».","Громко и чётко сообщите: «Я сотрудник полиции, оказываю первую помощь, скорая вызвана»."],
  ["Speak loudly and clearly to the affected person and bystanders: \"I am a police officer, I am providing first aid, an ambulance has been called.\"","Speak loudly and clearly: \"I am a police officer, I am providing first aid, an ambulance has been called.\""],
  ["大声、清晰地告知伤员和其他人：“我是警察，提供急救，已叫救护车。”","大声、清楚地告知：「我是警察，正在实施急救，已呼叫救护车。」"],
  ["On the Reanimator's Knees","With the rescuer kneeling beside the casualty"],
  ["only if the blood gets wet, think about a tourniquet","only if blood soaks through the bandage, consider a tourniquet"],
  ["只有当血液变湿时，才考虑使用止血带","只有当血液浸透绷带时，才考虑使用止血带"],
  ["血液变湿","血液浸透绷带"],
  ["第220n号令 的附录 2（排气）","第220n号令附件2（出血）"],
  ["第 220n 号命令","第220n号令"],
  ["转移伤员","移交给急救人员"],
  ["附录 2（排气）","附件2（出血）"],
  ["低温","低体温"],
  ["气息","呼吸"],
  ["ConsciousnessBreathExternal","ConsciousnessBreathingExternal"],
  ["ConsciousnessBreath","ConsciousnessBreathing"],
  ["Единый каталог состояний, терминов и практических ситуаций. Материалы берутся из действующих методички, глоссария и банка из 500 сценариев — без копирования медицинских инструкций.","A single catalogue of conditions, terms and practice cases. Materials come from the current method guide, glossary and the bank of 500 scenarios, without copying medical instructions."],
  ["Справочник предназначен для обучения и не заменяет практическую подготовку, вызов экстренных служб и указания диспетчера. При расхождении краткого описания с нормативным документом сверяйтесь с первоисточником.","The reference is for training. It does not replace practical instruction, calling emergency services, or a dispatcher’s directions. If a short description differs from the official document, check the primary source."],
  ["Важно.","Note."]
];
function loadDict(lang){
  if(lang==="en"){
    const context={window:{}};
    vm.runInNewContext(fs.readFileSync(path.join(root,"js/i18n.js"),"utf8"), context);
    return context.window.PP_I18N||{};
  }
  if(lang==="zh") return JSON.parse(fs.readFileSync(path.join(root,"js/i18n-zh.json"),"utf8"));
  return {};
}
const dicts={en:null,zh:null};
function dictionary(lang){
  if(!dicts[lang]){
    const raw=loadDict(lang);
    dicts[lang]=Object.keys(raw).filter(key=>key.length>=4&&raw[key]&&raw[key]!==key).sort((a,b)=>b.length-a.length).map(key=>[key,raw[key]]);
  }
  return dicts[lang];
}
function rewriteString(value, lang){
  let out=value;
  for(const [from,to] of pairs) out=out.split(from).join(to);
  return out;
}
function rewrite(value, lang){
  if(typeof value==="string"){
    if(value==="Breath") return "Breathing";
    return rewriteString(value, lang);
  }
  if(Array.isArray(value)) return value.map(item=>rewrite(item, lang));
  if(value&&typeof value==="object"){
    const out={};
    for(const [key,item] of Object.entries(value)) out[key]=rewrite(item, lang);
    return out;
  }
  return value;
}
module.exports={rewrite};
