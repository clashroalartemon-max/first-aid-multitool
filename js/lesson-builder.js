(function () {
  "use strict";
  var root = document.getElementById("tp-lesson-builder");
  if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var duration = $("tl-duration"), topic = $("tl-topic"), level = $("tl-level");
  var group = $("tl-group"), title = $("tl-title"), scenarioBox = $("tl-scenarios");
  var testSelect = $("tl-test"), planBox = $("tl-plan"), status = $("tl-status");
  var scenarios = [], tests = [], topics = [], currentStages = [];
  var materialsReady = false, editRevision = 0, cleanRevision = 0, importing = false;
  var maxPlanBytes = 512000;
  var lastStandalone = null;
  var storageKey = "pp-teacher-lesson-plan-v1";
  var storageBaseline = null, baselineKnown = false, saving = false, loading = false;
  var templates = {
    "45": [
      ["Организационный момент", "Цель, правила безопасности, порядок работы и критерии оценки.", 3, "teachers.html"],
      ["Краткая теория и нормативная основа", "Разберите ключевые правила выбранной темы и границы первой помощи.", 7, "npa.html"],
      ["Показ алгоритма", "Преподаватель демонстрирует последовательность действий и типичные ошибки.", 8, "alg.html"],
      ["Практическая отработка", "Работа в парах или малых группах. Решите выбранные ситуационные задачи.", 17, "scenarios.html"],
      ["Контроль знаний", "Пройдите выбранный тест и разберите ошибки по пояснениям.", 7, "tests.html"],
      ["Подведение итогов", "Зафиксируйте вопросы, темы для повторения и домашнее задание.", 3, "glossary.html"]
    ],
    "90": [
      ["Введение и входная диагностика", "Обозначьте цели занятия, правила и начальный уровень группы.", 5, "teachers.html"],
      ["Нормативная и теоретическая часть", "Разберите правовые основания и ключевые правила выбранной темы.", 12, "npa.html"],
      ["Показ и обсуждение алгоритма", "Покажите порядок действий, условия выбора и критические ошибки.", 15, "alg.html"],
      ["Практическая отработка ситуаций", "Отработайте выбранные задачи с наблюдением преподавателя и обратной связью.", 32, "scenarios.html"],
      ["Контроль знаний и разбор ошибок", "Выполните тест, обсудите обоснование правильных решений.", 16, "tests.html"],
      ["Закрепление и итог", "Повторите слабые места, сформулируйте выводы и задание для самостоятельной работы.", 10, "glossary.html"]
    ]
  };
  function esc(value) {
    return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function say(message) { if (status) status.textContent = message; }
  function selectedScenarios() {
    return Array.prototype.slice.call(scenarioBox.querySelectorAll("input[type=checkbox]:checked"))
      .map(function (input) { return input.value; });
  }
  function renderScenarios(preselect) {
    var chosen = Array.isArray(preselect) ? preselect : null;
    var maxLevel = Number(level.value) || 2;
    var list = scenarios.filter(function (item) { return item.topic === topic.value && Number(item.level || 1) <= maxLevel; });
    if (!list.length) { scenarioBox.textContent = "Для этой темы и уровня задачи не найдены."; return; }
    scenarioBox.innerHTML = list.map(function (item, index) {
      var checked = chosen !== null ? chosen.indexOf(item.id) !== -1 : index < 2;
      return '<label class="tp-scenario-pick"><input type="checkbox" value="' + esc(item.id) + '"' +
        (checked ? " checked" : "") + '><span><strong>' + esc(item.title) + '</strong><br><span>' +
        esc(item.description || "") + '</span></span></label>';
    }).join("");
  }
  function selectedTopicTitle() {
    var item = topics.find(function (x) { return x.id === topic.value; });
    return item ? item.title : "Первая помощь";
  }
  function makeStages(minutes) {
    var source = templates[String(minutes)] || templates["45"];
    var test = tests.find(function (x) { return x.file === testSelect.value; });
    return source.map(function (row, index) {
      // The separate live material summary is authoritative; do not embed
      // stale scenario/test titles in editable stage text.
      var description = row[1];
      if (index === 3 || index === 4) description += " См. текущий список материалов под планом.";
      return { title: row[0], description: description, minutes: row[2], href: index === 4 && test ? "tests.html?set=" + (tests.indexOf(test)+1) : row[3] };
    });
  }
  function getPlan() {
    var total = currentStages.reduce(function (sum, stage) { return sum + (Number(stage.minutes) || 0); }, 0);
    return { version: 1, title: title.value.trim() || "Занятие по первой помощи", group: group.value.trim(),
      duration: Number(duration.value), topic: topic.value, topicTitle: selectedTopicTitle(),
      level: Number(level.value), test: testSelect.value, scenarios: selectedScenarios(),
      stages: currentStages.map(function (s) { return { title: s.title, description: s.description, minutes: Number(s.minutes) || 0, href: s.href || "" }; }),
      total: total, savedAt: new Date().toISOString() };
  }
  function stageLinkLabel(href) {
    return href === "scenarios.html" ? "Открыть ситуации" : /^tests\.html\?set=\d+$/.test(href) ? "Открыть выбранный тест" : href === "tests.html" ? "Открыть тесты" : href === "npa.html" ? "НПА" : href === "alg.html" ? "Алгоритм" : "Материалы";
  }
  function updateTestLinks() {
    var test=tests.find(function(item){return item.file===testSelect.value;});
    var href=test?"tests.html?set="+(tests.indexOf(test)+1):"tests.html";
    currentStages.forEach(function(stage,index){
      if(!/^tests\.html(?:\?set=\d+)?$/.test(stage.href))return;
      stage.href=href;
      var link=planBox.querySelector('[data-stage="'+index+'"] .tp-stage-fields a');
      if(link){link.href=href;link.textContent=stageLinkLabel(href);}
    });
  }
  function focusStage(index,action) {
    var card=planBox.querySelector('[data-stage="'+index+'"]');
    var target=card&&action?card.querySelector('button[data-action="'+action+'"]:not(:disabled)'):null;
    if(!target&&card)target=card.querySelector('[data-field="title"]');
    (target||$("tl-add-stage")).focus();
  }
  function syncAssignmentExport() {
    var button = $("tl-assignment-export");
    if (!button) return;
    var ready = materialsReady && currentStages.length > 0;
    button.disabled = !ready;
    button.setAttribute("aria-disabled", ready ? "false" : "true");
  }
  function renderPlan() {
    syncAssignmentExport();
    if (!currentStages.length) { planBox.innerHTML = '<div class="tp-builder-empty">Выберите параметры и соберите план.</div>'; return; }
    var plan = getPlan();
    var cards = currentStages.map(function (stage, index) {
      var n=index+1;
      return '<article class="tp-stage-card" data-stage="' + index + '">' +
        '<label class="tp-stage-minutes">Минуты<input type="number" min="1" max="180" data-field="minutes" aria-label="' + assignmentText("Минуты этапа ","Stage minutes ","阶段分钟 ") + n + '" aria-describedby="tl-stage-timing-' + n + '" value="' + esc(stage.minutes) + '"></label>' +
        '<div class="tp-stage-fields"><p data-stage-timing id="tl-stage-timing-' + n + '" class="pp-hint"></p><input type="text" maxlength="120" aria-label="' + assignmentText("Название этапа ","Stage title ","阶段标题 ") + n + '" data-field="title" value="' + esc(stage.title) + '">' +
        '<textarea maxlength="700" aria-label="' + assignmentText("Описание этапа ","Stage description ","阶段描述 ") + n + '" data-field="description"></textarea>' +
        '<a href="' + esc(stage.href || "teachers.html") + '">' + stageLinkLabel(stage.href) + '</a></div>' +
        '<div class="tp-stage-actions"><button type="button" data-action="up" aria-label="' + assignmentText("Переместить выше этап ","Move up stage ","上移阶段 ") + n + '"' + (index===0?' disabled':'') + '>↑ Выше</button><button type="button" data-action="down" aria-label="' + assignmentText("Переместить ниже этап ","Move down stage ","下移阶段 ") + n + '"' + (index===currentStages.length-1?' disabled':'') + '>↓ Ниже</button><button type="button" data-action="remove" aria-label="' + assignmentText("Удалить этап ","Remove stage ","删除阶段 ") + n + '">Удалить</button></div></article>';
    }).join("");
    planBox.innerHTML = cards + '<div class="tp-builder-total"><span id="tl-plan-name">' + esc(plan.title) + (plan.group ? " · " + esc(plan.group) : "") +
      '</span><output id="tl-total" aria-live="polite">' + plan.total + " / " + plan.duration + " минут" + '</output></div><div id="tl-material-summary" class="pp-hint"></div>';
    // HTML parsing strips one leading LF from literal textarea contents.
    // Assign the actual editor value after creating the cards so reordering,
    // imported plans and print all see the same exact authored text.
    planBox.querySelectorAll('[data-stage]').forEach(function(card,index){
      card.querySelector('[data-field="description"]').value=currentStages[index].description;
    });
    updateTotal();
  }
  function updateTotal() {
    var total = currentStages.reduce(function (sum, s) { return sum + (Number(s.minutes) || 0); }, 0);
    var output = $("tl-total"), expected = Number(duration.value);
    if (output) output.textContent = total + " / " + expected + " минут";
    var cursor = 0;
    planBox.querySelectorAll("[data-stage-timing]").forEach(function (node, i) {
      var minutes = Number(currentStages[i].minutes), end = cursor + minutes;
      var validMinutes=Number.isInteger(minutes)&&minutes>0&&minutes<=180;
      var field=node.closest("[data-stage]").querySelector('[data-field="minutes"]');
      field.setAttribute("aria-invalid",String(!validMinutes));
      node.textContent = validMinutes ? cursor + "–" + end + " мин. · контрольная точка: " + end + " мин." : "Уточните целое число минут.";
      if (validMinutes) cursor = end;
    });
    var name = $("tl-plan-name");
    if (name) name.textContent = (title.value.trim() || "Занятие по первой помощи") + (group.value.trim() ? " · " + group.value.trim() : "");
    var summary = $("tl-material-summary");
    if (summary) {
      var selected = selectedScenarios().map(function(id) { return scenarios.find(function(s){return s.id===id;}); }).filter(Boolean);
      var picked = tests.find(function(t){return t.file===testSelect.value;});
      summary.textContent = "Материалы: " + (selected.length ? selected.map(function(s){return s.title;}).join("; ") : "ситуации не выбраны") + ". Контроль: " + (picked ? picked.title : "отдельный тест не выбран") + ".";
    }
    var valid = total === expected && currentStages.length > 0 && currentStages.length <= 100 && currentStages.every(function (s) { return Number.isInteger(Number(s.minutes)) && Number(s.minutes) > 0 && Number(s.minutes) <= 180 && String(s.title).trim() && String(s.title).length <= 120 && String(s.description).length <= 700; });
    if (output) output.style.color = valid ? "var(--pp-ink)" : "#c43d4b";
    return valid;
  }
  function sameStages(first,second){
    return first.length===second.length&&first.every(function(stage,i){return ["title","description","minutes","href"].every(function(key){return stage[key]===second[i][key];});});
  }
  function generate() {
    if (!materialsReady) { say("Дождитесь загрузки материалов конструктора."); return; }
    var nextStages=makeStages(Number(duration.value));
    // Switching between untouched 45/90-minute templates is ordinary
    // generation. Only replacing authored stages needs an explicit choice;
    // title, group, selected materials and saved browser copy are untouched.
    var customStages=currentStages.length&&!sameStages(currentStages,makeStages(45))&&!sameStages(currentStages,makeStages(90));
    if(customStages&&!sameStages(currentStages,nextStages)&&!window.confirm(assignmentText(
      "Заменить изменённые этапы текущего плана новым шаблоном? Ваши правки этапов в редакторе будут заменены. Сохранённая в браузере копия не изменится.",
      "Replace the edited stages in the current plan with a new template? Your stage edits will be replaced. The saved browser copy will not change.",
      "用新模板替换当前计划中已修改的阶段？编辑器中的阶段修改将被替换，浏览器中已保存的副本不会更改。"))){
      say(assignmentText("Сборка отменена. Текущий черновик и сохранённая копия не изменены.","Generation cancelled. Current draft and saved copy are unchanged.","已取消生成。当前草稿及已保存副本未更改。"));return;
    }
    editRevision++;
    currentStages = nextStages;
    renderPlan();
    say("План собран из выбранной темы, ситуационных задач и теста. Проверьте формулировки и распределение времени.");
  }
  // Same-page, in-memory handoff of a weak aggregate topic. The analytics
  // producer owns consent/current-snapshot checks; this consumer accepts only
  // known public catalogue IDs and never receives learner or journal fields.
  var repeatRequest=null,repeatPanel=null,repeatList=null,repeatStatus=null,repeatApply=null,repeatClose=null,lastRepeatToken=0,repeatApplying=false;
  function repeatText(ru,en,zh){return assignmentText(ru,en,zh);}
  function repeatCurrent(request){
    if(!request)return false;
    var check={token:request.token,catalogTopicId:request.catalogTopicId,recordedIds:request.recordedIds.slice(),allowed:false};
    document.dispatchEvent(new CustomEvent("pp:repeat-draft-check",{detail:check}));
    return check.allowed===true;
  }
  function repeatChoices(topicId){
    return scenarios.filter(function(s){return s.topic===topicId&&Number(s.level||1)<=2&&/^s(?:00[1-9]|0[1-9][0-9]|100)$/.test(s.id);});
  }
  function validRepeatRequest(detail){
    if(!materialsReady||!detail||typeof detail!=="object"||Array.isArray(detail)||Object.keys(detail).sort().join(",")!=="catalogTopicId,recordedIds,token")return false;
    if(!Number.isSafeInteger(detail.token)||detail.token<=0||typeof detail.catalogTopicId!=="string"||!topics.some(function(t){return t.id===detail.catalogTopicId;}))return false;
    var ids=detail.recordedIds;
    if(!Array.isArray(ids)||ids.length>100||Object.keys(ids).length!==ids.length)return false;
    // Array iteration helpers skip sparse holes. Require every own index,
    // sorted distinct values and exact catalogue membership explicitly.
    for(var i=0;i<ids.length;i++){
      if(!Object.hasOwn(ids,i)||typeof ids[i]!=="string"||!/^s(?:00[1-9]|0[1-9][0-9]|100)$/.test(ids[i])||(i>0&&ids[i-1]>=ids[i]))return false;
      if(!scenarios.some(function(s){return s.id===ids[i];}))return false;
    }
    return repeatChoices(detail.catalogTopicId).length>=2;
  }
  function clearRepeatPreview(message){
    repeatRequest=null;
    if(!repeatPanel)return;
    repeatList.textContent="";$("tl-repeat-topic").textContent="";repeatApply.disabled=true;
    repeatStatus.textContent=message||"";
    repeatPanel.hidden=!message;
  }
  function staleRepeat(){clearRepeatPreview(repeatText("Данные исходного занятия изменились. Выберите тему повторно; черновик плана не изменён.","Source session data changed. Select the topic again; the lesson draft is unchanged.","来源课程数据已更改。请重新选择主题；教学计划草稿未更改。"));}
  function selectedRepeat(){return Array.from(repeatList.querySelectorAll("input:checked")).map(function(el){return el.value;});}
  function refreshRepeatSelection(){
    var count=selectedRepeat().length;
    repeatApply.disabled=repeatApplying||!repeatRequest||count!==2;
    repeatStatus.textContent=repeatText("Выбрано "+count+" из 2 необходимых ситуаций. Черновик ещё не создан.",count+" of 2 required cases selected. No draft yet.","已选择 "+count+" 个情景，需要 2 个。尚未创建草稿。");
  }
  function openRepeatPanel(){
    if(repeatPanel)return;
    repeatPanel=document.createElement("section");repeatPanel.id="tl-repeat-preview";repeatPanel.className="tp-builder-materials tp-builder-toolbar";repeatPanel.setAttribute("aria-labelledby","tl-repeat-title");repeatPanel.hidden=true;
    var box=document.createElement("div");box.className="tp-builder-wide";
    var heading=document.createElement("h3");heading.id="tl-repeat-title";heading.tabIndex=-1;heading.textContent=repeatText("Черновик повторного занятия","Review lesson draft","复习课草稿");box.appendChild(heading);
    var summary=document.createElement("p");summary.id="tl-repeat-topic";summary.className="pp-hint";box.appendChild(summary);
    var hint=document.createElement("p");hint.className="pp-hint";hint.textContent=repeatText("Выберите ровно две ситуации. Отметки относятся только к импортированным базовым отчётам этого занятия: неучтённая ситуация не обязательно новая для участников. Отчёты могут быть неполными; расширенные и пользовательские маршруты здесь не сравниваются. Черновик 45 минут, уровень 2, без отдельного теста и кода группы. Проверьте и при необходимости измените план.","Choose exactly two cases. Labels refer only to imported base reports in this session: a case not recorded here is not necessarily new to participants. Reports may be incomplete; extended and custom routes are not compared here. Draft: 45 minutes, level 2, no separate test or group code. Review and edit as needed.","请选择恰好两个情景。标记仅依据本课程导入的基础报告：未记录不代表参与者从未练习。报告可能不完整；此处不比较扩展及自定义路线。草稿为 45 分钟、2 级，无单独测试或组别代码。请核对并按需编辑。");box.appendChild(hint);
    repeatList=document.createElement("div");repeatList.id="tl-repeat-cases";repeatList.className="tp-scenario-picks";box.appendChild(repeatList);
    repeatStatus=document.createElement("p");repeatStatus.id="tl-repeat-status";repeatStatus.className="pp-hint";repeatStatus.setAttribute("role","status");repeatStatus.setAttribute("aria-live","polite");repeatStatus.setAttribute("aria-atomic","true");box.appendChild(repeatStatus);
    var actions=document.createElement("div");actions.className="pp-actions";
    repeatApply=document.createElement("button");repeatApply.type="button";repeatApply.id="tl-repeat-apply";repeatApply.className="btn";repeatApply.disabled=true;repeatApply.textContent=repeatText("Создать редактируемый черновик","Create editable draft","创建可编辑草稿");actions.appendChild(repeatApply);
    repeatClose=document.createElement("button");repeatClose.type="button";repeatClose.id="tl-repeat-cancel";repeatClose.className="btn ghost";repeatClose.textContent=repeatText("Закрыть проверку","Close preview","关闭预览");actions.appendChild(repeatClose);box.appendChild(actions);repeatPanel.appendChild(box);
    root.querySelector(".tp-builder-controls").before(repeatPanel);
    repeatList.addEventListener("change",refreshRepeatSelection);
    repeatClose.addEventListener("click",function(){clearRepeatPreview();title.focus();});
    repeatApply.addEventListener("click",applyRepeatDraft);
  }
  function renderRepeat(request){
    openRepeatPanel();repeatRequest={token:request.token,catalogTopicId:request.catalogTopicId,recordedIds:request.recordedIds.slice()};
    var recorded=new Set(repeatRequest.recordedIds),choices=repeatChoices(repeatRequest.catalogTopicId).slice();
    choices.sort(function(a,b){return Number(recorded.has(a.id))-Number(recorded.has(b.id));});
    var label=topics.find(function(t){return t.id===repeatRequest.catalogTopicId;}).title;
    $("tl-repeat-topic").textContent=repeatText("Тема каталога: ","Catalogue topic: ","目录主题：")+label;
    repeatList.textContent="";
    choices.forEach(function(caseItem,index){
      var row=document.createElement("label");row.className="tp-scenario-pick";
      var field=document.createElement("input");field.type="checkbox";field.value=caseItem.id;field.checked=index<2;row.appendChild(field);
      var labelBox=document.createElement("span"),name=document.createElement("strong");name.textContent=caseItem.title;labelBox.appendChild(name);labelBox.appendChild(document.createElement("br"));
      var marker=document.createElement("span");marker.textContent=recorded.has(caseItem.id)?repeatText("Есть в импортированных отчётах этого занятия","Recorded in this session's imported reports","已记录在本课程的导入报告中"):repeatText("Нет в импортированных базовых отчётах этого занятия","Not recorded in this session's imported base reports","未记录在本课程导入的基础报告中");labelBox.appendChild(marker);row.appendChild(labelBox);repeatList.appendChild(row);
    });
    repeatPanel.hidden=false;refreshRepeatSelection();
    var jump=$("pc-jump");if(jump){jump.value="tp-lesson-builder";jump.dispatchEvent(new Event("change",{bubbles:true}));}
    $("tl-repeat-title").focus();
  }
  async function applyRepeatDraft(){
    if(repeatApplying)return;
    var request=repeatRequest;
    if(!request||!repeatCurrent(request)){staleRepeat();return;}
    if(saving||loading||importing){repeatStatus.textContent=repeatText("Дождитесь завершения чтения или сохранения. Черновик не изменён.","Wait for the read or save to finish. Draft unchanged.","请等待读取或保存完成。草稿未更改。");return;}
    var ids=selectedRepeat(),available=new Set(repeatChoices(request.catalogTopicId).map(function(s){return s.id;})),editorRevision=editRevision;
    if(ids.length!==2||new Set(ids).size!==2||ids.some(function(id){return !available.has(id);})){refreshRepeatSelection();return;}
    if(editRevision!==cleanRevision&&!window.confirm(repeatText("Заменить текущий несохранённый черновик планом повторения? Сохранённая в браузере копия не изменится.","Replace the current unsaved draft with the review plan? The saved browser copy will not change.","用复习计划替换当前未保存草稿？浏览器中已保存的副本不会更改。"))){repeatStatus.textContent=repeatText("Создание отменено. Текущий черновик не изменён.","Creation cancelled. Current draft unchanged.","已取消创建。当前草稿未更改。");return;}
    // A native confirm can pause storage events while another tab commits.
    // The source producer must do the final accepted-snapshot check under
    // the same cooperative journal lock. No modal, I/O or persistence in
    // this synchronous consumer callback; only the in-memory editor changes.
    if(request!==repeatRequest||!repeatCurrent(request)){staleRepeat();return;}
    if(saving||loading||importing||editRevision!==editorRevision||selectedRepeat().join("|")!==ids.join("|")){repeatStatus.textContent=repeatText("Выбор или черновик изменился. Проверьте его и повторите действие.","The selection or draft changed. Review it and try again.","选择或草稿已更改。请核对后重试。");return;}
    repeatApplying=true;repeatApply.disabled=true;repeatStatus.textContent=repeatText("Проверяю актуальные данные журнала. Черновик ещё не изменён.","Checking the current journal data. Draft not changed yet.","正在检查当前日志数据。草稿尚未更改。");
    var apply={token:request.token,catalogTopicId:request.catalogTopicId,recordedIds:request.recordedIds.slice(),outcome:null,apply:function(){
      if(request!==repeatRequest||saving||loading||importing||editRevision!==editorRevision||selectedRepeat().join("|")!==ids.join("|"))return false;
      var selected=topics.find(function(t){return t.id===request.catalogTopicId;});
      if(!selected||ids.some(function(id){return !repeatChoices(request.catalogTopicId).some(function(s){return s.id===id;});}))return false;
      duration.value="45";level.value="2";topic.value=selected.id;group.value="";testSelect.value="";
      title.value=(repeatText("Повторение: ","Review: ","复习：")+selected.title).slice(0,120);
      renderScenarios(ids);currentStages=makeStages(45);editRevision++;renderPlan();clearRepeatPreview();
      say(repeatText("Редактируемый черновик повторения создан. Он не сохранён и не выдан; журнал не изменён. Проверьте выбранные ситуации и план перед отдельным сохранением или выдачей.","Editable review draft created. It has not been saved or assigned; the journal is unchanged. Review cases and plan before saving or assigning separately.","已创建可编辑复习草稿。尚未保存或分配，日志未更改。请核对情景和计划，再单独保存或分配。"));title.focus();return true;
    }};
    var accepted=false;
    try{
      var handled=!document.dispatchEvent(new CustomEvent("pp:repeat-draft-apply",{cancelable:true,detail:apply}));
      if(handled&&apply.outcome&&typeof apply.outcome.then==="function")accepted=await apply.outcome===true;
    }catch(e){}
    finally{
      repeatApplying=false;
      if(!accepted&&repeatRequest===request){refreshRepeatSelection();repeatStatus.textContent=repeatText("Не удалось подтвердить актуальный источник или неизменность выбора. Черновик не изменён. Повторите выбор темы или проверку.","Could not confirm the current source or unchanged selection. Draft unchanged. Select the topic or retry the check.","无法确认当前来源或选择未更改。草稿未更改，请重新选择主题或重试检查。");}
      else if(repeatRequest&&repeatRequest!==request)refreshRepeatSelection();
    }
  }
  document.addEventListener("pp:repeat-draft-request",function(event){
    var detail=event.detail;
    if(!event.cancelable||!validRepeatRequest(detail)||detail.token<=lastRepeatToken||!repeatCurrent(detail))return;
    lastRepeatToken=detail.token;renderRepeat(detail);event.preventDefault();
  });
  document.addEventListener("pp:repeat-draft-invalidate",function(event){if(repeatRequest&&event.detail&&event.detail.token===repeatRequest.token)staleRepeat();});
  function parseSavedPlan(raw) {
    if (typeof raw!=="string" || new TextEncoder().encode(raw).length>maxPlanBytes) throw new Error("Некорректный размер сохранённого плана.");
    var plan = JSON.parse(raw);
    if (raw!==JSON.stringify(plan) && raw!==JSON.stringify(plan,null,2) && raw!==JSON.stringify(plan,null,2)+"\n") throw new Error("Неизменённый JSON сохранённого плана не распознан.");
    if (!plan || !Array.isArray(plan.stages) || !plan.stages.length || plan.stages.length > 100 ||
        plan.stages.some(function (s) { return !s || typeof s !== "object" || Array.isArray(s); })) {
      throw new Error("Некорректный файл плана.");
    }
    if (plan.version===1 && Object.prototype.hasOwnProperty.call(plan,"scenarios") && Object.prototype.hasOwnProperty.call(plan,"test")) {
      return validateImportedPlan(raw,{topics:topics,tests:tests,scenarios:scenarios});
    }
    // Compatibility with locally stored older plans: require genuinely
    // editable stages, while keeping the old default-selection behavior.
    var legacyKeys=["version","title","group","duration","topic","topicTitle","level","test","scenarios","stages","total","savedAt"];
    if (plan.version!==undefined && plan.version!==1 ||
        Object.keys(plan).some(function(key){return !legacyKeys.includes(key);}) ||
        ![45,90].includes(plan.duration) ||
        ["title","group"].some(function(k){return typeof plan[k]==="string"&&/[\r\n]/.test(plan[k]);}) ||
        plan.stages.some(function(stage){return Object.keys(stage).some(function(key){return !["title","description","minutes","href"].includes(key);}) || typeof stage.title!=="string" || !stage.title.trim() || stage.title.length>120 || /[\r\n]/.test(stage.title) || typeof stage.description!=="string" || stage.description.length>700 || /\r/.test(stage.description) || !Number.isInteger(stage.minutes) || stage.minutes<1 || stage.minutes>180;}) ||
        plan.stages.reduce(function(sum,stage){return sum+stage.minutes;},0)!==plan.duration ||
        (Object.prototype.hasOwnProperty.call(plan,"total")&&plan.total!==plan.duration)) {
      throw new Error("Некорректный файл плана.");
    }
    return plan;
  }
  // Accept only complete exports from this constructor; no results, executable URLs
  // or implicit substitutions of topics, scenarios, tests, durations are accepted.
  function validateImportedPlan(raw, catalogs) {
    var bytes = new TextEncoder().encode(raw).length;
    if (!raw || bytes > maxPlanBytes) throw new Error("Файл пуст или превышает 500 КБ.");
    var p = JSON.parse(raw);
    function shape(o, keys) {
      if (!o || typeof o !== "object" || Array.isArray(o) || Object.keys(o).length !== keys.length || keys.some(function(k){return !Object.prototype.hasOwnProperty.call(o,k);})) throw new Error("Неизвестная или неполная структура плана.");
    }
    function checkedText(v,max,required) {
      if (typeof v !== "string" || v.length > max || (required && !v.trim()) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v) || /[\ud800-\udfff]/u.test(v)) throw new Error("Недопустимое текстовое поле.");
    }
    shape(p,["version","title","group","duration","topic","topicTitle","level","test","scenarios","stages","total","savedAt"]);
    // JSON.parse silently overwrites duplicate keys. Accept the two encodings
    // emitted by this app (downloaded pretty JSON or compact browser backup).
    if (raw !== JSON.stringify(p) && raw !== JSON.stringify(p,null,2) && raw !== JSON.stringify(p,null,2)+"\n") throw new Error("Нужен неизменённый JSON-экспорт конструктора.");
    if (p.version !== 1 || ![45,90].includes(p.duration) || ![1,2,3].includes(p.level) || p.total!==p.duration) throw new Error("Неподдерживаемая версия или длительность.");
    checkedText(p.title,120,true); checkedText(p.group,60,false); checkedText(p.topicTitle,200,true);
    if (/[\r\n]/.test(p.title) || /[\r\n]/.test(p.group)) throw new Error("Название и код группы должны быть однострочными.");
    if (typeof p.savedAt !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(p.savedAt) || !Number.isFinite(Date.parse(p.savedAt)) || new Date(p.savedAt).toISOString()!==p.savedAt) throw new Error("Некорректная дата плана.");
    var matchingTopic = catalogs.topics.find(function(t){return t.id===p.topic;});
    if (!matchingTopic || p.topicTitle!==matchingTopic.title) throw new Error("Тема не найдена в действующем каталоге.");
    if (p.test!=="" && !catalogs.tests.some(function(t){return t.file===p.test;})) throw new Error("Выбранный тест отсутствует в действующем каталоге.");
    if (!Array.isArray(p.scenarios) || p.scenarios.length>100 || new Set(p.scenarios).size!==p.scenarios.length || p.scenarios.some(function(id){return typeof id!=="string" || !catalogs.scenarios.some(function(s){return s.id===id && s.topic===p.topic && Number(s.level||1)<=p.level;});})) throw new Error("Список ситуаций не соответствует теме и уровню.");
    if (!Array.isArray(p.stages)||p.stages.length<1||p.stages.length>100) throw new Error("Недопустимое число этапов.");
    var sum=0;
    p.stages.forEach(function(stage){
      shape(stage,["title","description","minutes","href"]);
      checkedText(stage.title,120,true);checkedText(stage.description,700,false);
      if (/[\r\n]/.test(stage.title) || /\r/.test(stage.description)) throw new Error("Название этапа должно быть однострочным, описание — с переводами строк LF.");
      if (!Number.isInteger(stage.minutes)||stage.minutes<1||stage.minutes>180) throw new Error("Минуты этапа должны быть целыми положительными числами.");
      if (typeof stage.href!=="string" || !/^(?:(?:teachers|alg|scenarios|npa|glossary)\.html|tests\.html(?:\?set=\d{1,3})?)$/.test(stage.href)) throw new Error("Недопустимая ссылка этапа.");
      if (stage.href.indexOf("tests.html?set=")===0 && (p.test==="" || stage.href!=="tests.html?set="+(catalogs.tests.findIndex(function(t){return t.file===p.test;})+1))) throw new Error("Ссылка этапа не соответствует выбранному тесту.");
      sum+=stage.minutes;
    });
    if (sum!==p.duration) throw new Error("Сумма минут этапов не совпадает с длительностью.");
    return p;
  }
  async function importPlan(file) {
    if (!file || importing) return;
    if(loading){say(assignmentText("Дождитесь окончания загрузки плана; черновик не изменён.","Wait for the plan load to finish; draft unchanged.","请等待计划加载完成；草稿未更改。"));return;}
    if (!materialsReady) { say("Сначала дождитесь загрузки действующего каталога."); return; }
    var size=file.size;
    if (!Number.isSafeInteger(size) || size < 1 || size > maxPlanBytes) { say("Импорт отклонён: файл пуст или превышает 500 КБ."); return; }
    importing=true;
    var revision=editRevision;
    try {
      var bytes=await file.arrayBuffer();
      if (!(bytes instanceof ArrayBuffer) || bytes.byteLength!==size) throw new Error(assignmentText(
        "Размер прочитанного файла не совпадает с выбранным.","The size of the file read does not match the selected file.","读取的文件大小与所选文件不一致。"));
      var raw=new TextDecoder("utf-8",{fatal:true,ignoreBOM:true}).decode(bytes);
      var plan=validateImportedPlan(raw,{topics:topics,tests:tests,scenarios:scenarios});
      if (revision!==editRevision) throw new Error("План был изменён во время чтения. Повторите импорт.");
      if ((currentStages.length || editRevision>0) && !window.confirm("Заменить текущие данные редактора импортированным планом? Сохранённый в браузере план не изменится.")) { say("Импорт отменён. Текущий план не изменён."); return; }
      applyPlan(plan); editRevision++;
      say("План восстановлен из JSON. Локальная сохранённая копия не изменена; сохраните отдельно при необходимости.");
    } catch(e) { say("Импорт отклонён: "+e.message+" Текущий план не изменён."); }
    finally { importing=false; }
  }
  function save() { return saveLocked(); }
  async function saveLocked() {
    if (!currentStages.length) { say("Сначала соберите план."); return; }
    if (!materialsReady) { say("Сначала дождитесь загрузки каталога."); return; }
    if (saving||loading) { say(assignmentText("Предыдущая операция с планом ещё выполняется. Черновик не изменён.","A previous plan operation is still pending. Draft unchanged.","之前的计划操作尚未完成。草稿未更改。")); return; }
    var plan = getPlan();
    if (!updateTotal()) { say("Сумма времени должна точно совпадать с продолжительностью занятия; у каждого этапа должно быть название и не менее 1 минуты."); return; }
    try { validateImportedPlan(JSON.stringify(plan),{topics:topics,tests:tests,scenarios:scenarios}); } catch(e) { say("Сохранение недоступно: "+e.message); return; }
    // Only this lock's critical section may compare and write the exact saved
    // bytes. If Web Locks are unavailable or refuse, keep the editable draft
    // and export path; a sequential CAS alone cannot promise concurrent safety.
    var locks;
    try { locks=navigator.locks; } catch(e) { locks=null; }
    if(!locks || typeof locks.request!=="function"){say("Безопасная блокировка сохранения недоступна в этом браузере. Используйте «Скачать JSON»; прежняя копия не изменена.");return;}
    var revision=editRevision, expectedKnown=baselineKnown, expected=storageBaseline;
    var saveButton=$("tl-save"),restoreFocus=document.activeElement===saveButton;
    saving=true; root.dataset.storagePending="true";saveButton.disabled=true;
    say("Ожидается безопасная блокировка сохранения. Черновик можно редактировать или скачать.");
    try {
      await locks.request(storageKey,{mode:"exclusive"},function(){
        if(revision!==editRevision){say("Черновик изменился во время ожидания сохранения. Повторите сохранение; прежняя копия не изменена.");return;}
        try {
          var previous = localStorage.getItem(storageKey);
          if (previous !== null) {
            try { parseSavedPlan(previous); }
            catch (e) { say("Сохранённый план повреждён и не перезаписан. Используйте «Скачать JSON», чтобы сохранить новый план отдельно."); return; }
          }
          if((expectedKnown&&previous!==expected)||(!expectedKnown&&previous!==null)){
            say("Сохранённый план изменён в другой вкладке или не прочитан. Скачайте текущий план JSON, затем загрузите сохранённый или обновите страницу. Исходная копия не перезаписана.");return;
          }
          var raw=JSON.stringify(plan);
          localStorage.setItem(storageKey,raw);
          // A write call can return without an observable durable result.
          // Do not mark the editor clean or accept a baseline until readback.
          var observed;
          try{observed=localStorage.getItem(storageKey);}catch(e){observed=undefined;}
          if(observed!==raw){say(assignmentText("Сохранение не подтверждено. Черновик остался в редакторе; скачайте JSON перед выходом.","Save not confirmed. The draft remains in the editor; download JSON before leaving.","保存未确认。草稿仍在编辑器中；离开前请下载 JSON。"));return;}
          storageBaseline=raw;baselineKnown=true;cleanRevision=revision;
          say("План сохранён в локальном хранилище этого браузера.");
        } catch(e) { say("Браузер не разрешил сохранение. Используйте «Скачать JSON» для резервной копии."); }
      });
    } catch(e) { say("Безопасная блокировка сохранения отклонена. Прежняя копия не изменена; скачайте JSON."); }
    finally { saving=false;root.dataset.storagePending="false";saveButton.disabled=false;if(restoreFocus&&document.activeElement===document.body&&saveButton.getClientRects().length)saveButton.focus(); }
  }
  function applyPlan(plan) {
    if (!plan || !Array.isArray(plan.stages) || !plan.stages.length || plan.stages.length>100) throw new Error("Некорректный файл плана.");
    duration.value = String(plan.duration === 90 ? 90 : 45);
    if (topics.some(function (x) { return x.id === plan.topic; })) topic.value = plan.topic;
    level.value = String([1, 2, 3].indexOf(Number(plan.level)) >= 0 ? Number(plan.level) : 2);
    group.value = String(plan.group || ""); title.value = String(plan.title || "");
    if (plan.test === "" || tests.some(function (x) { return x.file === plan.test; })) testSelect.value = plan.test;
    renderScenarios(Array.isArray(plan.scenarios) ? plan.scenarios : undefined);
    currentStages = plan.stages.map(function (s) { return { title: String(s.title || ""), description: String(s.description || ""),
      minutes: Math.max(1, Math.min(180, Number(s.minutes) || 1)), href: typeof s.href==="string" && /^(?:(?:teachers|alg|scenarios|npa|glossary)\.html|tests\.html(?:\?set=\d{1,3})?)$/.test(s.href) ? s.href : "teachers.html" }; });
    renderPlan(); say("Сохранённый план загружен. Проверьте сумму времени перед печатью.");
  }
  function download(name, content, type) {
    var blob = new Blob([content], { type: type });
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function(){URL.revokeObjectURL(url);},1000);
  }
  topic.addEventListener("change", function () {
    editRevision++;renderScenarios();updateTotal();
    if(currentStages.length)say("Тема изменена. Список материалов обновлён, редактируемые описания сохранены. Проверьте их перед выдачей.");
  });
  level.addEventListener("change", function () {
    var previous=selectedScenarios();
    editRevision++;renderScenarios(previous);updateTotal();
    var removed=previous.length-selectedScenarios().length;
    if(removed>0)say("Из выбора исключены ситуации выше нового уровня: "+removed+". Остальные отметки и текст этапов сохранены.");
    else if(currentStages.length)say("Уровень изменён. Выбранные ситуации и текст этапов сохранены.");
  });
  testSelect.addEventListener("change",function(){
    editRevision++;updateTestLinks();updateTotal();
    if(currentStages.length)say("Тест и ссылки этапов обновлены. Ваши описания сохранены; проверьте их перед выдачей.");
  });
  [duration, group, title, scenarioBox].forEach(function (control) {
    control.addEventListener("input", function () { editRevision++; updateTotal(); });
  });
  duration.addEventListener("change",function(){
    if(!currentStages.length)return;
    var total=currentStages.reduce(function(sum,s){return sum+(Number(s.minutes)||0);},0),expected=Number(duration.value);
    if(total!==expected)say(assignmentText(
      "Продолжительность изменена: этапы занимают "+total+" из "+expected+" мин. Скорректируйте минуты или соберите план заново. Текст этапов сохранён.",
      "Duration changed: stages total "+total+" of "+expected+" min. Adjust the minutes or regenerate the plan. Stage text is preserved.",
      "时长已更改：现有阶段合计 "+total+" 分钟，目标为 "+expected+" 分钟。请调整分钟数或重新生成计划。阶段文字已保留。"));
    else say(assignmentText("Продолжительность изменена, сумма минут совпадает. Текст этапов сохранён.","Duration changed and stage minutes match. Stage text is preserved.","时长已更改，阶段分钟数之和匹配。阶段文字已保留。"));
  });
  $("tl-import").addEventListener("click", function () { if (materialsReady) $("tl-import-file").click(); else say("Дождитесь загрузки материалов."); });
  $("tl-import-file").addEventListener("change", function (event) { var file=event.target.files[0]; event.target.value=""; importPlan(file); });
  $("tl-generate").addEventListener("click", generate);
  $("tl-add-stage").addEventListener("click", function () {
    if (currentStages.length>=100) { say("Максимум 100 этапов."); return; }
    editRevision++;
    currentStages.push({ title: "Новый этап", description: "Уточните содержание и длительность.", minutes: 5, href: "teachers.html" });
    renderPlan();focusStage(currentStages.length-1);say("Этап добавлен. Скорректируйте минуты так, чтобы общая сумма совпала с продолжительностью занятия.");
  });
  planBox.addEventListener("input", function (event) {
    var card = event.target.closest("[data-stage]"); if (!card) return;
    var index = Number(card.dataset.stage), field = event.target.dataset.field;
    if (!currentStages[index] || !field) return;
    editRevision++;
    currentStages[index][field] = field === "minutes" ? Number(event.target.value) : event.target.value;
    updateTotal();
  });
  planBox.addEventListener("click", function (event) {
    var button = event.target.closest("button[data-action]"); if (!button) return;
    var card = button.closest("[data-stage]"), index = Number(card.dataset.stage), action = button.dataset.action;
    editRevision++;
    if (!currentStages[index] || button.disabled) return;
    var target=index;
    if (action === "remove") { currentStages.splice(index, 1);target=Math.min(index,currentStages.length-1); }
    if (action === "up" && index > 0) { var prev = currentStages[index - 1]; currentStages[index - 1] = currentStages[index]; currentStages[index] = prev;target=index-1; }
    if (action === "down" && index < currentStages.length - 1) { var next = currentStages[index + 1]; currentStages[index + 1] = currentStages[index]; currentStages[index] = next;target=index+1; }
    renderPlan();focusStage(target,action==="remove"?null:action);
    if(action==="remove")say("Этап удалён. Проверьте сумму времени.");
    else say("Этап перемещён на позицию "+(target+1)+" из "+currentStages.length+".");
  });
  $("tl-save").addEventListener("click", save);
  $("tl-load").addEventListener("click", async function () {
    if (!materialsReady) { say("Сначала дождитесь загрузки каталога."); return; }
    if(saving||loading||importing){say(assignmentText("Дождитесь окончания текущей операции; черновик не изменён.","Wait for the current operation to finish; draft unchanged.","请等待当前操作完成；草稿未更改。"));return;}
    var revision=editRevision, raw, saved;
    try {
      raw=localStorage.getItem(storageKey);
      if(raw===null){storageBaseline=null;baselineKnown=true;say("В этом браузере нет сохранённого плана.");return;}
      saved=parseSavedPlan(raw);
    }catch(e){say("Не удалось загрузить сохранённый план: "+e.message);return;}
    // Consent covers only this exact source and current editor revision.
    if((currentStages.length||editRevision>0)&&!window.confirm("Заменить текущие данные редактора сохранённым планом? Несохранённые изменения будут потеряны.")){say("Загрузка отменена. Текущий черновик и локальная копия не изменены.");return;}
    var locks;
    try{locks=navigator.locks;}catch(e){locks=null;}
    var denied=assignmentText("Не удалось безопасно проверить сохранённый план. Текущий черновик не изменён.","Could not safely verify the stored plan. Current draft unchanged.","无法安全验证已保存计划。当前草稿未更改。");
    if(!locks||typeof locks.request!=="function"){say(denied);return;}
    var loadButton=$("tl-load"),saveButton=$("tl-save"),restoreFocus=document.activeElement===loadButton,movedFocus=false;
    function trackFocus(event){if(event.target!==loadButton&&event.target!==document.body)movedFocus=true;}
    if(restoreFocus)document.addEventListener("focusin",trackFocus);
    loading=true;root.dataset.storagePending="true";loadButton.disabled=true;saveButton.disabled=true;
    say(assignmentText("Проверяется сохранённая копия плана. Черновик можно редактировать или скачать.","Checking the stored plan. You may edit or download the draft.","正在检查已保存的计划。可以编辑或下载草稿。"));
    try{
      await locks.request(storageKey,{mode:"exclusive"},function(){
        if(revision!==editRevision||saving||importing||localStorage.getItem(storageKey)!==raw){say(assignmentText("Сохранённая копия или черновик изменились. Текущие данные редактора не изменены. Повторите загрузку при необходимости.","Stored plan or draft changed. Current editor data unchanged. Review and retry the load if needed.","已保存计划或草稿发生变化。当前编辑器数据未更改。如有需要，请核对后重试加载。"));return;}
        applyPlan(saved);storageBaseline=raw;baselineKnown=true;editRevision++;cleanRevision=editRevision;
      });
    }catch(e){say(denied);}
    finally{loading=false;root.dataset.storagePending="false";loadButton.disabled=false;saveButton.disabled=false;if(restoreFocus){document.removeEventListener("focusin",trackFocus);if(!movedFocus&&document.activeElement===document.body&&loadButton.getClientRects().length)loadButton.focus({preventScroll:true});}}
  });
  $("tl-export").addEventListener("click", function () {
    if (!currentStages.length) { say("Сначала соберите план."); return; }
    var plan = getPlan();
    if (!updateTotal()) { say("Скорректируйте минуты: сумма должна точно равняться продолжительности."); return; }
    try { validateImportedPlan(JSON.stringify(plan),{topics:topics,tests:tests,scenarios:scenarios}); } catch(e) { say("Экспорт недоступен: "+e.message); return; }
    download("plan-pervaya-pomoshch.json", JSON.stringify(plan, null, 2), "application/json;charset=utf-8");
    say("JSON-файл плана подготовлен для скачивания.");
  });
  $("tl-export-stored").addEventListener("click",function(){
    try{
      var raw=localStorage.getItem(storageKey);
      if(raw===null){say(assignmentText("Сохранённого плана нет. Текущий черновик скачивается кнопкой «Скачать JSON».","No stored plan. Use Download JSON for the current draft.","暂无已保存的计划。当前草稿可通过下载 JSON 保存。"));return;}
      // A browser string can contain lone UTF-16 surrogates; do not let Blob
      // silently replace them. A recovery envelope preserves exact code units.
      if(/[\ud800-\udfff]/u.test(raw)){
        download("plan-stored-recovery.json",JSON.stringify({kind:"pp-teacher-raw-recovery",storageKey:storageKey,raw:raw},null,2),"application/json;charset=utf-8");
        say("Сохранённый текст содержит повреждённые символы. Исходная строка скачана в контейнере восстановления JSON, без записи в хранилище.");return;
      }
      var compatible=false;
      if(materialsReady){try{validateImportedPlan(raw,{topics:topics,tests:tests,scenarios:scenarios});compatible=true;}catch(e){}}
      download(compatible?"plan-pervaya-pomoshch-saved.json":"plan-stored-recovery.txt",raw,compatible?"application/json;charset=utf-8":"text/plain;charset=utf-8");
      say(compatible?assignmentText("Скачана копия сохранённого плана на момент чтения, не текущий черновик.","Downloaded the stored plan as read, not the current draft.","已下载读取时保存的计划，而非当前草稿。"):"Исходный сохранённый текст скачан для восстановления; автоматический импорт не гарантирован. Данные браузера не изменены.");
    }catch(e){say("Не удалось прочитать сохранённый план. Текущий черновик можно скачать отдельно.");}
  });
  function assignmentText(ru,en,zh) {
    var lang=document.documentElement.lang;
    return lang==="en"?en:lang==="zh"?zh:ru;
  }
  // This page-local guard does not replace the global language or classroom
  // consent policy. It prevents that picker from reloading unsaved constructor
  // edits before the normal handler runs; other modules retain their veto.
  var approvedLanguage=null, approvedTimer=null, draftNotice=null, noticeTimer=null;
  function teacherDraftState(reason) {
    var state={dirty:editRevision!==cleanRevision,pending:saving||loading||importing,reason:reason};
    document.dispatchEvent(new CustomEvent("pp:teacher-draft-check",{detail:state}));
    return state;
  }
  function draftReloadNotice(message) {
    if(!draftNotice){draftNotice=document.createElement("div");draftNotice.className="pp-toast is-on";draftNotice.setAttribute("role","status");document.body.appendChild(draftNotice);}
    draftNotice.hidden=false;draftNotice.textContent=message;clearTimeout(noticeTimer);
    noticeTimer=setTimeout(function(){draftNotice.hidden=true;},8000);
  }
  document.addEventListener("change",function(event){
    var picker=event.target;
    if(!picker || !picker.matches || !picker.matches("[data-lang-select]"))return;
    var current=document.documentElement.lang, next=picker.value;
    if(next===current||!/^(ru|en|zh)$/.test(next))return;
    var state=teacherDraftState("language");
    var pending=state.pending, discard=state.dirty&&!pending&&window.confirm(state.pult?assignmentText(
      "Переключение языка перезагрузит страницу. Несохранённые изменения преподавателя, включая пульт, будут потеряны. Нажмите «Отмена», чтобы сохранить изменения, экспортировать отчёт или скопировать неподтверждённый текст. Переключить язык без сохранения?",
      "Changing language reloads the page. Unsaved teacher changes, including the control board, will be lost. Cancel to save changes, export the report or copy unsubmitted text. Change language without saving?",
      "切换语言会重新加载页面，教师未保存的更改（包括管理台）将丢失。请取消后保存更改、导出报告或复制尚未提交的文本。仍不保存而切换语言吗？"):state.journal?assignmentText(
      "Переключение языка перезагрузит страницу. Несохранённые данные преподавателя, включая поля журнала, будут потеряны. Нажмите «Отмена», чтобы сохранить или скопировать неподтверждённый текст. Переключить язык без сохранения?",
      "Changing language reloads the page. Unsaved teacher data, including journal fields, will be lost. Cancel to save or copy the unsubmitted text. Change language without saving?",
      "切换语言会重新加载页面，教师未保存的数据（包括日志字段）将丢失。请取消后保存或复制尚未提交的文本。仍不保存而切换语言吗？"):assignmentText(
      "Переключение языка перезагрузит страницу. Несохранённые черновики конструктора будут потеряны. Нажмите «Отмена», чтобы сохранить их или скачать JSON. Переключить язык без сохранения?",
      "Changing language reloads the page. Unsaved constructor drafts will be lost. Cancel to save them or download JSON first. Change language without saving?",
      "切换语言会重新加载页面，未保存的构建器草稿将丢失。请取消后保存或下载 JSON。仍不保存而切换语言吗？"));
    if(pending||(state.dirty&&!discard)){
      event.preventDefault();event.stopImmediatePropagation();picker.value=current;
      draftReloadNotice(pending?assignmentText("Сначала дождитесь окончания чтения или сохранения черновика. Язык не изменён.","Wait for the draft read or save to finish. Language unchanged.","请先等待草稿读取或保存结束。语言未切换。"):
        assignmentText("Язык не изменён. Черновики остались в редакторах.","Language unchanged. Drafts remain in the editors.","语言未切换。草稿仍在编辑器中。"));
      return;
    }
    if(discard){
      approvedLanguage=next;clearTimeout(approvedTimer);
      approvedTimer=setTimeout(function(){approvedLanguage=null;},1500);
    }
  },true);
  window.addEventListener("beforeunload",function(event){
    var state=teacherDraftState("unload");
    if(!state.dirty&&!state.pending)return;
    // Only the confirmed language change with an actually saved preference
    // may skip the generic second confirmation. If the shared handler vetoes
    // it (e.g. journal consent or storage denial), no preference changed.
    if(approvedLanguage&&!state.pending){
      try{if(localStorage.getItem("pp-lang")===approvedLanguage && document.documentElement.lang!==approvedLanguage)return;}catch(e){}
    }
    event.preventDefault();event.returnValue="";
  });
  function standaloneAssignment(plan) {
    if (plan.scenarios.length<2||plan.scenarios.length>5) throw new Error(assignmentText("Выберите от двух до пяти ситуаций для самостоятельной практики.","Select two to five cases for independent practice.","请选择 2–5 个情景进行独立练习。"));
    var fields={
      groupLabel:plan.group,title:plan.title,
      briefing:assignmentText("Выполните выбранные учебные ситуации в режиме практики. Сохраните JSON результата и передайте преподавателю.","Complete the selected training cases in practice mode. Save the result JSON and return it to your instructor.","在练习模式下完成所选情景。保存结果 JSON 并提交给教师。"),
      scenarioIds:plan.scenarios.slice(),mode:"practice"
    };
    var identity=JSON.stringify(fields);
    // Identical downloads from the same open constructor keep the same bytes.
    // No journal, issued control-board run or permanent assignment store is fabricated.
    if(lastStandalone&&lastStandalone.identity===identity)return lastStandalone.payload;
    if(!window.crypto||typeof window.crypto.getRandomValues!=="function")throw new Error(assignmentText("Не удалось создать безопасный код задания.","Could not create a safe assignment identifier.","无法创建安全的任务标识。"));
    var bytes=window.crypto.getRandomValues(new Uint8Array(12));
    var code="plan-"+Array.from(bytes).map(function(n){return n.toString(16).padStart(2,"0");}).join("");
    var createdAt=Date.now();
    if(!Number.isSafeInteger(createdAt)||createdAt<1)throw new Error("Некорректное время создания задания.");
    var payload=Object.assign({kind:"pp-learner-assignment",version:1,assignmentId:code},fields,{createdAt:createdAt});
    lastStandalone={identity:identity,payload:payload};
    return payload;
  }
  $("tl-assignment-export").addEventListener("click",function(){
    if(!materialsReady||!currentStages.length){say(assignmentText("Сначала соберите план из загруженных материалов.","Build a lesson plan from the loaded materials first.","请先使用已加载的材料编制教学计划。"));return;}
    if(!updateTotal()){say(assignmentText("Скорректируйте длительность этапов до выдачи задания.","Correct the stage durations before issuing the assignment.","发布任务前请修正各阶段时长。"));return;}
    try{
      var plan=getPlan();
      validateImportedPlan(JSON.stringify(plan),{topics:topics,tests:tests,scenarios:scenarios});
      var payload=standaloneAssignment(plan);
      download("samostoyatelnoe-zadanie.json",JSON.stringify(payload,null,2),"application/json;charset=utf-8");
      say(assignmentText("Файл самостоятельной практики скачан. Передайте JSON курсанту, результат импортируйте вручную; пульт не изменён.","Independent practice file downloaded. Give the JSON to the learner and import the result manually; the control board is unchanged.","独立练习文件已下载。将 JSON 交给学员，手动导入返回的结果；课堂控制台未更改。"));
    }catch(e){say(assignmentText("Задание не выгружено: ","Assignment not exported: ","任务未导出：")+e.message);}
  });
  function clearPrintFields() {
    planBox.querySelectorAll(".tp-print-field").forEach(function (field) { field.remove(); });
  }
  function preparePrintFields() {
    clearPrintFields();
    planBox.querySelectorAll(".tp-stage-card [data-field]").forEach(function (field) {
      var kind = field.getAttribute("data-field");
      var copy = document.createElement(kind === "description" ? "p" : "span");
      copy.className = "tp-print-field";
      copy.setAttribute("data-print-field", kind);
      copy.textContent = field.value;
      field.insertAdjacentElement("afterend", copy);
    });
  }
  $("tl-print").addEventListener("click", function () {
    if (!currentStages.length) { say("Сначала соберите план."); return; }
    if (!updateTotal()) { say("Перед печатью сумма минут должна точно совпадать с продолжительностью."); return; }
    try { validateImportedPlan(JSON.stringify(getPlan()),{topics:topics,tests:tests,scenarios:scenarios}); } catch(e) { say("Печать недоступна: "+e.message); return; }
    preparePrintFields();
    document.body.classList.add("print-lesson"); window.print();
  });
  window.addEventListener("afterprint", function () {
    document.body.classList.remove("print-lesson");
    clearPrintFields();
  });
  function loadRootIndex(path) {
    return window.PP && typeof window.PP.loadTeacherIndexResponse === "function" ?
      window.PP.loadTeacherIndexResponse(path) : window.PP_TRUST.data(path);
  }
  Promise.all([
    loadRootIndex("scenarios/index.json").then(function (r) { if (!r.ok) throw new Error("Не удалось загрузить банк ситуаций."); return r.json(); }),
    window.PP_TRUST.data("scenarios/lesson-topics.json").then(function (r) { if (!r.ok) throw new Error("Не удалось загрузить список тематических блоков."); return r.json(); }),
    loadRootIndex("tests/index.json").then(function (r) { if (!r.ok) throw new Error("Не удалось загрузить список тестов."); return r.json(); })
  ]).then(function (data) {
    scenarios = Array.isArray(data[0].items) ? data[0].items : [];
    tests = Array.isArray(data[2].tests) ? data[2].tests : [];
    topics = (data[1].topics || []).slice();
    topic.innerHTML = topics.map(function (item) { return '<option value="' + esc(item.id) + '">' + esc(item.title) + '</option>'; }).join("");
    testSelect.innerHTML = '<option value="">Без отдельного теста</option>' + tests.map(function (item) {
      return '<option value="' + esc(item.file) + '">' + esc(item.title) + ' · ' + esc(item.count) + ' вопросов</option>';
    }).join("");
    if (topics.some(function (x) { return x.id === "bleed"; })) topic.value = "bleed";
    if (tests.some(function (x) { return x.file === "test-04-krovotecheniya.json"; })) testSelect.value = "test-04-krovotecheniya.json";
    materialsReady=true; renderScenarios(); syncAssignmentExport(); say("Материалы загружены. Выберите тему, уровень и задачи, затем соберите план.");
    try { storageBaseline=localStorage.getItem(storageKey);baselineKnown=true;if(storageBaseline!==null)say("Есть сохранённый план. Нажмите «Загрузить сохранённый», чтобы продолжить работу."); }
    catch(e){baselineKnown=false;say("Не удалось прочитать сохранённый план. Черновик можно скачать в JSON; перед заменой существующей копии восстановите доступ.");}
  }).catch(function (error) {
    topic.innerHTML = '<option value="bleed">Кровотечения</option>';
    scenarioBox.textContent = "Не удалось загрузить банк ситуаций. Проверьте соединение и обновите страницу.";
    testSelect.innerHTML = '<option value="">Список тестов недоступен</option>';
    say(error.message + " Конструктор можно использовать после восстановления доступа к материалам.");
  });
})();
