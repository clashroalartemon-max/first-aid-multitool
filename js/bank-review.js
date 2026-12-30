(function(){
"use strict";
const requested=new URL(location.href).searchParams.get("lang");
let preferred="ru";try{preferred=localStorage.getItem("pp-lang")||"ru";}catch{}
const lang=["ru","en","zh"].includes(requested)?requested:["ru","en","zh"].includes(preferred)?preferred:"ru";
document.documentElement.lang=lang;
window.PP=Object.freeze({getLang:()=>lang});
for(const a of document.querySelectorAll("a[hreflang]")){if(a.hreflang===lang)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");}
const strings={
 ru:{title:"Карта знакомых заданий",home:"Кабинет преподавателя",intro:"Перед выдачей проверьте знакомые начала и варианты ответа. 500 маршрутов не означают 500 независимых ситуаций. Совпадение не доказывает знание, отсутствие совпадения не доказывает новизну.",past:"Пройденные коды маршрутов",planned:"Будущие коды маршрутов (необязательно)",prev:"Ранее выданные вопросы (необязательно; файл::id)",sets:"Будущие наборы вопросов",all:"Все",none:"Снять выбор",allRoutes:"Все маршруты",check:"Проверить",download:"Скачать протокол JSON",empty:"Список пройденных кодов пуст.",unknown:"Неизвестные коды",duplicates:"Повторные коды удалены",missing:"Отсутствующие файлы",badPrevious:"Неизвестные ключи вопросов",dupPrevious:"Повторные ключи вопросов",plannedUnknown:"Неизвестные будущие коды",plannedDup:"Повторные будущие коды",known:"Маршруты",starts:"Разные начала",questions:"Вопросы",warnings:"Замечания",familiar:"Знакомое начало будущего маршрута",routeStart:"Общее начало",sameOptions:"Те же варианты",both:"Оба признака у одного начала",sameQuestion:"Тот же вопрос (файл + id)",stem:"Совпадающий текст задания",candidate:"Возможная близость текста — проверьте вручную",manual:"Смысловая близость отмечена преподавателем",decision:"Решение преподавателя",undecided:"Не выбрано",keep:"Оставить для повторения",replace:"Найти замену той же цели",reason:"Обоснование (без личных данных)",replacement:"Кандидаты той же темы, не подтверждённая замена цели",noReplacement:"Подходящих кандидатов по теме не найдено.",noWarning:"Автоматических признаков не найдено",audit:"Техническая сводка банка",routeAudit:"Сопоставление вопросов с началами всех маршрутов",lengthAudit:"Самый длинный вариант верен среди одноответных вопросов без равной максимальной длины",distinct:"Разных id (не глобальный ключ)",setsCount:"Наборы",version:"Версия карты",error:"Карта не загружена; проверка и экспорт недоступны.",stale:"Версия карты не совпадает с текущим выпуском. Перестройте карту из исходного банка; не используйте старый результат.",privacy:"Локальный протокол. Не добавляйте имена, личные данные или ответы. Замена и повтор требуют решения преподавателя; оценка и контрольная не меняются.",session:"Обоснования сохраняются в этой вкладке для данного языка и выпуска.",sessionFail:"Не удалось проверить сохранение в этой вкладке. Новых записей в хранилище не будет; текущие изменения могут быть временными. Скачайте протокол перед выходом.",choose:"Выберите хотя бы один будущий набор.",issue:"До выдачи проверьте замечания и сохраните обоснование.",reasonNeeded:"Неполные обоснования",exclude:"Семантическое совпадение не определено автоматически; кандидаты близости слов не являются экспертной оценкой.",topic:"Тема"},
 en:{title:"Familiar assignment map",home:"Teacher workspace",intro:"Before issuing, check familiar openings and answer options. 500 routes do not mean 500 independent situations. A match does not prove learning; no match does not establish novelty.",past:"Completed route codes",planned:"Planned route codes (optional)",prev:"Previously assigned questions (optional; file::id)",sets:"Planned question sets",all:"Select all",none:"Clear selection",allRoutes:"All routes",check:"Review",download:"Download JSON record",empty:"Completed route list is empty.",unknown:"Unknown codes",duplicates:"Duplicate codes removed",missing:"Missing files",badPrevious:"Unknown question keys",dupPrevious:"Duplicate question keys",plannedUnknown:"Unknown planned codes",plannedDup:"Duplicate planned codes",known:"Routes",starts:"Distinct openings",questions:"Questions",warnings:"Flags",familiar:"Familiar opening of planned route",routeStart:"Shared opening",sameOptions:"Same options",both:"Both for one opening",sameQuestion:"Same question (file + id)",stem:"Identical question text",candidate:"Possible text similarity — review manually",manual:"Semantic similarity marked by teacher",decision:"Teacher decision",undecided:"Not selected",keep:"Keep for revision",replace:"Find equivalent objective",reason:"Rationale (no personal information)",replacement:"Same-topic candidates; equivalence not established",noReplacement:"No candidates found for this topic.",noWarning:"No automatic indicators found",audit:"Technical bank summary",routeAudit:"Question overlap with openings of all routes",lengthAudit:"Longest option is correct, among single-answer items with a unique longest option",distinct:"Distinct IDs (not global keys)",setsCount:"Sets",version:"Map version",error:"Map unavailable; review and export disabled.",stale:"Map version differs from current release. Rebuild from source; do not rely on stale results.",privacy:"Local record. Do not include names, personal data or answers. Replacement and repetition require teacher judgement; scoring and assessment are unchanged.",session:"Rationales are kept in this tab for this language and release.",sessionFail:"Tab storage could not be verified. No further storage writes will be made; current edits may be temporary. Download the record before leaving.",choose:"Select at least one planned set.",issue:"Before issuing, review flags and retain rationale.",reasonNeeded:"Incomplete rationales",exclude:"Semantic equivalence is not automatic; lexical candidates are not expert judgement.",topic:"Topic"},
 zh:{title:"熟悉题目检查图",home:"教师工作区",intro:"布置前检查熟悉的开头和选项。500条路径不等于500个独立情境。匹配不能证明掌握；无匹配不能证明题目全新。",past:"已完成的路径代码",planned:"计划使用的路径代码（可选）",prev:"以往布置的题目（可选；文件::id）",sets:"计划使用的题集",all:"全选",none:"取消全选",allRoutes:"全部路径",check:"检查",download:"下载 JSON 记录",empty:"已完成的代码列表为空。",unknown:"未知代码",duplicates:"已去除重复代码",missing:"缺少文件",badPrevious:"未知题目键",dupPrevious:"重复题目键",plannedUnknown:"未知计划代码",plannedDup:"重复计划代码",known:"路径",starts:"不同开头",questions:"题目",warnings:"提示",familiar:"计划路径的熟悉开头",routeStart:"相同开头",sameOptions:"相同选项",both:"同一开头的两项匹配",sameQuestion:"同一题目（文件 + id）",stem:"相同题干",candidate:"可能的文本相似性——请人工检查",manual:"教师标记的语义相似性",decision:"教师决定",undecided:"未选择",keep:"保留用于复习",replace:"寻找相同学习目标的替代题",reason:"理由（勿填写个人信息）",replacement:"同主题候选题；目标等价性未确认",noReplacement:"该主题没有候选题。",noWarning:"未发现自动匹配迹象",audit:"题库技术摘要",routeAudit:"题目与所有路径开头的重合",lengthAudit:"单选题中唯一最长选项为正确答案的数量",distinct:"不同 ID（非全局键）",setsCount:"题集",version:"检查图版本",error:"检查图无法加载；检查及导出已禁用。",stale:"检查图版本与当前发布版本不符。需从源题库重建，勿使用旧结果。",privacy:"本地记录。勿填写姓名、个人资料或答案。替换和复习由教师判断；评分及考试不变。",session:"理由保存在当前标签页，并按语言和版本区分。",sessionFail:"无法验证标签页存储。不再写入存储；当前更改可能是临时的。离开前请下载记录。",choose:"至少选择一个计划题集。",issue:"布置前请检查提示并保存理由。",reasonNeeded:"理由未完成",exclude:"系统不会自动确定语义等价；词汇相似候选项不等于专家判断。",topic:"主题"}
}[lang];
const $=id=>document.getElementById(id);
const tr=k=>strings[k];
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
Object.assign(strings,({
ru:{inputsChanged:"Входные данные изменились. Выполните проверку заново.",reserveTitle:"Резерв по темам",reserveHelp:"Исходные сюжеты, не отмеченные в введённых кодах. Это не гарантия незнакомства или равной сложности. Выберите кандидат и обоснуйте; резерв ещё не ограничивает свободную тренировку.",reserveAll:"Все темы",reserveReason:"Основание резерва",reserveKnown:"Отмечен как пройденный — не выдавать как новый",reserveCandidate:"Не отмечен в списке",reserveCount:"Кандидатов вне введённого списка"},
en:{inputsChanged:"Inputs changed. Run the review again.",reserveTitle:"Topic-based reserve",reserveHelp:"Base stories not listed in the entered codes. This does not guarantee novelty or equal difficulty. Select and justify a candidate; this reserve does not yet restrict free practice.",reserveAll:"All topics",reserveReason:"Reserve rationale",reserveKnown:"Listed as completed — not a new task",reserveCandidate:"Not listed in entered history",reserveCount:"Candidates outside entered list"},
zh:{inputsChanged:"输入数据已更改。请重新检查。",reserveTitle:"按主题选择备用题目",reserveHelp:"未出现在输入代码中的基础情境。不保证陌生性或难度相同。选择候选并说明理由；备用题目前不会限制自由练习。",reserveAll:"所有主题",reserveReason:"备用理由",reserveKnown:"已在完成列表中——勿作为新题布置",reserveCandidate:"未列入输入记录",reserveCount:"未列入输入记录的候选数"}
})[lang]);
const root="";
let data, result, state={routes:"",planned:"",previous:"",sets:[],decisions:{},reserve:{},reserveTopic:""},storageKey,acceptedRaw=null,storageWritable=false;
for(const node of document.querySelectorAll("[data-i18n]"))node.textContent=tr(node.dataset.i18n);
document.title=tr("title");
function storageUnavailable(){storageWritable=false;$("session").textContent=tr("sessionFail");}
function validStoredState(raw){
 // This is the shape the page itself writes. Preserve ambiguous/malformed
 // older bytes rather than interpreting them or replacing them with defaults.
 const saved=JSON.parse(raw);if(!saved||typeof saved!=="object"||Array.isArray(saved)||JSON.stringify(saved)!==raw)throw Error();
 const exact=(value,keys)=>value&&typeof value==="object"&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(key=>Object.hasOwn(value,key));
 const record=value=>value&&typeof value==="object"&&!Array.isArray(value);
 const text=value=>typeof value==="string";
 const rationale=value=>text(value)&&value.length<=500;
 const setFiles=new Set(data.sets.map(x=>x.file)),qKeys=new Set(data.questions.map(x=>x.key)),bases=new Set(data.routes.filter(x=>x.id===x.baseId).map(x=>x.id));
 if(!exact(saved,Object.keys(state))||![saved.routes,saved.planned,saved.previous,saved.reserveTopic].every(text)||saved.reserveTopic&&!data.topics.some(x=>x.id===saved.reserveTopic)||!Array.isArray(saved.sets)||new Set(saved.sets).size!==saved.sets.length||!saved.sets.every(x=>setFiles.has(x))||!record(saved.decisions)||!record(saved.reserve))throw Error();
 for(const [key,d] of Object.entries(saved.decisions))if(!qKeys.has(key)||!exact(d,["action","semantic","reason"])||!["","keep","replace"].includes(d.action)||typeof d.semantic!=="boolean"||!rationale(d.reason))throw Error();
 for(const [id,d] of Object.entries(saved.reserve))if(!bases.has(id)||!exact(d,["selected","reason"])||typeof d.selected!=="boolean"||!rationale(d.reason))throw Error();
 return saved;
}
function loadStoredState(){
 try{
  const raw=sessionStorage.getItem(storageKey);
  if(raw!==null)state=validStoredState(raw);
  acceptedRaw=raw;storageWritable=true;
 }catch{storageUnavailable();}
}
function save(){
 if(!storageWritable)return;
 try{
  if(sessionStorage.getItem(storageKey)!==acceptedRaw)throw Error();
  const raw=JSON.stringify(state);
  if(raw===acceptedRaw)return;
  sessionStorage.setItem(storageKey,raw);
  if(sessionStorage.getItem(storageKey)!==raw)throw Error();
  acceptedRaw=raw;
 }catch{storageUnavailable();}
}
function sync(){state.routes=$("past").value;state.planned=$("planned").value;state.previous=$("previous").value;state.sets=[...$("set-list").querySelectorAll(":checked")].map(x=>x.value);}
function staleInputs(){sync();result=null;$("status").textContent=tr("inputsChanged");$("issue").textContent="";$("download").disabled=true;$("reserve-list").replaceChildren();$("reserve-count").textContent="";$("results").replaceChildren();$("summary").textContent="";$("planned-warnings").textContent="";save();}
function render(){
 sync();save();
 result=PP_BANK_REVIEW.compare(data,state.routes,state.previous,state.sets,state.planned);
 const r=result;
 const messages=[];
 if(r.past.empty)messages.push(tr("empty"));
 for(const [key,items] of [["unknown",r.past.unknown],["duplicates",r.past.duplicates],["missing",[...data.stats.missing,...r.missingSets]],["badPrevious",r.previous.unknown],["dupPrevious",r.previous.duplicates],["plannedUnknown",r.planned.unknown],["plannedDup",r.planned.duplicates]])if(items.length)messages.push(tr(key)+": "+items.join(", "));
 if(!state.sets.length)messages.push(tr("choose"));
 $("status").textContent=messages.join("\n");
 $("summary").textContent=[tr("known")+": "+r.past.known.length,tr("starts")+": "+r.bases.length,tr("questions")+": "+r.rows.length,tr("warnings")+": "+r.rows.filter(x=>PP_BANK_REVIEW.isWarning(x)||state.decisions[x.q.key]?.semantic).length].join(" · ");
 $("planned-warnings").textContent=r.plannedFamiliar.length?tr("familiar")+": "+r.plannedFamiliar.map(x=>x.id+" → "+x.baseId).join(", "):"";
 const rows=$("results");rows.replaceChildren();
 for(const row of r.rows){
  const q=row.q, d=state.decisions[q.key]||{}, frame=el("article",null,"row"), info=el("div"), form=el("div",null,"decision");
  const set=data.sets.find(s=>s.file===q.file);
  info.append(el("h3",set.title+" · #"+q.ordinal),el("small",q.key+" · "+tr("topic")+" "+String(q.topic??"—")));
  if(row.baseIds.length)info.append(el("p",row.baseIds.join(", ")));
  const flags=[];for(const [name,yes] of [["routeStart",row.start],["sameOptions",row.options],["both",row.routeBoth],["sameQuestion",row.sameQuestion],["stem",row.literalStem],["candidate",row.semanticCandidate]])if(yes)flags.push(tr(name));
  info.append(el("p",flags.join(" · ")||tr("noWarning"),flags.length?"warning":"meta"));
  const manualLabel=el("label"),manual=el("input");manual.type="checkbox";manual.checked=!!d.semantic;manualLabel.append(manual," "+tr("manual"));
  const actionLabel=el("label",tr("decision")),action=el("select");
  for(const [v,k] of [["","undecided"],["keep","keep"],["replace","replace"]]){const o=el("option",tr(k));o.value=v;action.append(o);}action.value=d.action||"";actionLabel.append(action);
  const reasonLabel=el("label",tr("reason")),reason=el("textarea");reason.rows=2;reason.maxLength=500;reason.value=d.reason||"";reasonLabel.append(reason);
  const candidates=el("p",null,"meta");
  const updateCandidates=()=>{candidates.textContent=action.value==="replace"?(r.replacements(row).slice(0,8).map(x=>x.key+" (#"+x.ordinal+")").join(", ")||tr("noReplacement")):"";if(action.value==="replace"&&r.replacements(row).length)candidates.textContent=tr("replacement")+": "+candidates.textContent;};
  const update=()=>{state.decisions[q.key]={action:action.value,semantic:manual.checked,reason:reason.value.trim()};save();updateCandidates();updateSummary();};
  manual.addEventListener("change",update);action.addEventListener("change",update);reason.addEventListener("input",update);
  updateCandidates();form.append(manualLabel,actionLabel,reasonLabel,candidates);frame.append(info,form);rows.append(frame);
 }
 updateSummary();renderReserve();$("download").disabled=!r.rows.length&&!Object.values(state.reserve).some(d=>d?.selected);
}
function renderReserve(){
 if(!result)return;
 const topic=$("reserve-topic").value;state.reserveTopic=topic;save();
 const candidates=PP_BANK_REVIEW.reserveCandidates(data,result,topic),list=$("reserve-list");
 $("reserve-count").textContent=tr("reserveCount")+": "+candidates.filter(c=>!c.reportedEarlier).length;
 list.replaceChildren();
 for(const x of candidates.filter(c=>!c.reportedEarlier||state.reserve[c.id]?.selected)){
  const item=el("article",null,"row"),caption=el("div"),form=el("div"),label=el("label"),box=el("input");
  const saved=state.reserve[x.id]||{};
  caption.append(el("h3",x.id+" — "+x.title),el("p",tr(x.reportedEarlier?"reserveKnown":"reserveCandidate"),x.reportedEarlier?"warning":"meta"));
  box.type="checkbox";box.checked=!!saved.selected;label.append(box," "+x.id);
  const reasonLabel=el("label",tr("reserveReason")),reason=el("input");reason.type="text";reason.maxLength=500;reason.value=saved.reason||"";reasonLabel.append(reason);
  const update=()=>{state.reserve[x.id]={selected:box.checked,reason:reason.value.trim()};save();$("download").disabled=!result.rows.length&&!Object.values(state.reserve).some(d=>d?.selected);};
  box.addEventListener("change",update);reason.addEventListener("input",update);
  form.append(label,reasonLabel);item.append(caption,form);list.append(item);
 }
}
function updateSummary(){
 const r=result;if(!r)return;
 const flagged=r.rows.filter(x=>PP_BANK_REVIEW.isWarning(x)||state.decisions[x.q.key]?.semantic);
 $("summary").textContent=[tr("known")+": "+r.past.known.length,tr("starts")+": "+r.bases.length,tr("questions")+": "+r.rows.length,tr("warnings")+": "+flagged.length].join(" · ");
 const unresolved=flagged.filter(x=>{const d=state.decisions[x.q.key];return !d?.action||!d.reason;}).length;
 $("issue").textContent=tr("issue")+(unresolved?" "+tr("reasonNeeded")+": "+unresolved:"");
}
async function init(){
 try{
  // Do not accept unsigned map data, even in a local preview.
  if(!window.PP_TRUST||!PP_TRUST.sensitive)throw Error();
  await PP_TRUST.authorize();
  const [m,rel]=await Promise.all([PP_TRUST.data("data/bank-review/"+lang+".json"),PP_TRUST.inspectRelease()]);
  if(!m.ok||!PP_TRUST.sensitive)throw Error();
  data=await m.json();const current=rel.version;
  if(data.language!==lang||data.schema!==1)throw Error();
  if(current!==data.release){$("status").textContent=tr("stale");return;}
  storageKey="pp-bank-review:"+data.language+":"+data.release;
  loadStoredState();
  const st=data.stats;$("version").textContent=tr("version")+": "+data.release+" · "+lang;
  $("stats").textContent=[tr("starts")+": "+st.starts,tr("known")+": "+st.routes,tr("setsCount")+": "+st.sets,tr("questions")+": "+st.questions,tr("distinct")+": "+st.distinctIds].join(" · ");
  $("overlap").textContent=tr("routeAudit")+": "+tr("routeStart")+" "+st.routeStartRecords+" · "+tr("sameOptions")+" "+st.routeOptionsRecords+" · "+tr("both")+" "+st.routeBothRecords;
  $("length").textContent=tr("lengthAudit")+": "+st.longestCorrect+"/"+st.lengthEligible+" = "+(100*st.longestCorrect/st.lengthEligible).toFixed(1)+"%";
  const all=el("option",tr("reserveAll"));all.value="";$("reserve-topic").append(all);
  for(const t of data.topics){$("topics").append(el("span",t.title+": "+t.starts+" / "+t.routes));const o=el("option",t.title);o.value=t.id;$("reserve-topic").append(o);}
  $("reserve-topic").value=state.reserveTopic;$("reserve-topic").addEventListener("change",renderReserve);
  $("past").value=state.routes;$("planned").value=state.planned;$("previous").value=state.previous;
  for(const s of data.sets){const label=el("label"),box=el("input");box.type="checkbox";box.value=s.file;box.checked=state.sets.includes(s.file);box.addEventListener("change",staleInputs);label.append(box," "+s.title+" ("+s.count+")");$("set-list").append(label);}
  for(const input of [$("past"),$("planned"),$("previous")])input.addEventListener("input",staleInputs);
  $("all-routes").addEventListener("click",()=>{$("past").value=data.routes.map(x=>x.id).join(", ");staleInputs();});
  for(const [id,checked] of [["select-all",true],["clear-all",false]])$(id).addEventListener("click",()=>{for(const box of $("set-list").querySelectorAll("input"))box.checked=checked;staleInputs();});
  $("check").addEventListener("click",render);
  $("download").addEventListener("click",()=>{if(!result)return;const blob=new Blob([JSON.stringify(PP_BANK_REVIEW.protocol(data,result,state.decisions,state.reserve),null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=el("a");a.href=url;a.download="first-aid-repetition-"+lang+"-"+data.release+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);});
  $("controls").disabled=false;
  if(state.sets.length||state.routes||Object.values(state.reserve).some(d=>d?.selected))render();
 }catch{$("status").textContent=tr("error");}
}
init();
})();
