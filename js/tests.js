(function () {
  "use strict";

  var state = {
    index: null,
    current: null,
    qIndex: 0,
    answers: [],
    startedAt: 0
  };

  var RECO = {
    "test-01-obiazannosti.json": [
      { label: "Правовые основы", href: "method.html#m01" },
      { label: "Статья 12 ФЗ-3", href: "npa.html#fz-3/st-12" },
      { label: "Ситуации: право", href: "scenarios.html?topic=pravo" }
    ],
    "test-02-algoritm.json": [
      { label: "Алгоритм по шагам", href: "alg.html" },
      { label: "Порядок № 220н", href: "npa.html#prikaz-220n" },
      { label: "Ситуации: безопасность", href: "scenarios.html?topic=safety" }
    ],
    "test-03-slr-and.json": [
      { label: "СЛР", href: "method.html#m04" },
      { label: "СЛР и АНД", href: "method.html#m05" },
      { label: "Ситуации: реанимация", href: "scenarios.html?topic=cpr" }
    ],
    "test-04-krovotecheniya.json": [
      { label: "Кровотечения", href: "method.html#m03" },
      { label: "Травмы", href: "method.html#m11" },
      { label: "Ситуации: кровотечения", href: "scenarios.html?topic=bleed" }
    ],
    "test-05-situacii.json": [
      { label: "Все ситуации", href: "scenarios.html" },
      { label: "Глоссарий", href: "glossary.html" },
      { label: "Алгоритм", href: "alg.html" }
    ]
  };

  var listPane = document.getElementById("pane-list");
  var quizPane = document.getElementById("pane-quiz");
  var listEl = document.getElementById("test-list");
  var lang = PP.getLang();
  function tr(ru, en, zh) { return lang === "en" ? en : lang === "zh" ? zh : ru; }
  var esc = PP.escapeHtml;
  function el(id) { return document.getElementById(id); }
  var levels = [tr("Все уровни","All levels","所有难度"), tr("Базовый","Basic","基础"),
    tr("Средний","Intermediate","中级"), tr("Продвинутый","Advanced","高级")];
  var topics, bank, requested = 32, diagnosticPair = null, initialBuilderForm = null, bankLoading = false;
  var course = tr("Весь курс","Full course","全部课程");
  var mixed = tr("По темам","By topic","按主题");
  var practice = tr("Тренировка","Practice","练习");
  var control = tr("Контроль","Assessment","测验");

  function renderList() {
    var html = '<div class="test-list">';
    state.index.forEach(function (t, i) {
      html += '<article class="test-card"><div class="meta">' + (i+1).toString().padStart(2,"0") +
        '　/　' + tr("Вопросов","Questions","题数") + ' · ' + t.count + '</div>' +
        '<h3>' + esc(t.title) + '</h3>' +
        (t.description ? '<p class="meta">' + esc(t.description) + '</p>' : '') +
        '<button class="btn secondary" type="button" id="ready-test-' + (i+1) + '" data-test="' + esc(t.file) + '">' + tr("Начать","Start","开始") + '</button></article>';
    });
    listEl.innerHTML = html + '</div>';
  }

  function buildPanel() {
    el("builder").hidden = false;
    el("builder").setAttribute("aria-busy","false");
    el("quiz-intro").textContent = bank.length + tr(" вопросов · "," questions · "," 题 · ") +
      topics.length + tr(" тем · "," topics · "," 个主题 · ") + state.index.length + tr(" готовый тест"," ready tests"," 套测验");
    el("builder").innerHTML =
      '<div class="qb-quick"><div><strong>' + tr("Быстрая тренировка","Quick practice","快速练习") +
      '</strong><p id="quick-info">' + tr("5 вопросов по разным темам с разбором каждого ответа.","5 questions on different topics with instant feedback.","涵盖 5 个不同主题，每题作答后立即查看解析。") +
      '</p></div><button type="button" class="btn key-3d key-orange" id="quick-practice" aria-describedby="quick-info">' +
      tr("Начать тренировку","Start practice","开始练习") + '</button></div>' +
      '<div class="qb-row"><h2>' + tr("Собрать тест","Build a test","组卷") + '</h2><div class="qb-shortcuts"><a href="#ready">' +
      tr("Готовые тесты ↓","Ready tests ↓","现成测验 ↓") + '</a><a href="#paired-diagnostic-title">' +
      tr("Диагностика A/B ↓","A/B diagnostic ↓","A/B 诊断 ↓") + '</a></div></div>' +
      '<div class="qb-row qb-scope"><button type="button" class="chip" id="whole" aria-pressed="true">' + course +
      '</button><button type="button" class="chip" id="pick" aria-pressed="false">' + mixed + '</button></div>' +
      '<div id="pick-list" hidden><div class="qb-row"><span>' + tr("Отметьте одну или несколько тем","Choose one or more topics","选择一个或多个主题") +
      '</span><button type="button" class="chip" id="clear">' + tr("Снять выбор","Clear","清空") + '</button></div>' +
      '<div class="topic-grid">' + topics.map(function (t) {
        return '<label><input type="checkbox" value="' + t.topic + '"><span>' + esc(t.title) + '</span><b></b></label>';
      }).join("") + '</div></div>' +
      '<div class="qb-fields"><label>' + tr("Сложность","Difficulty","难度") +
      '<select id="difficulty">' + levels.map(function (v,i) { return '<option value="' + i + '">' + v + '</option>'; }).join("") + '</select></label>' +
      '<label>' + tr("Режим","Mode","模式") + '<select id="mode"><option value="0">' +
      tr("Контроль · разбор в конце","Assessment · review at end","测验 · 结束后解析") + '</option><option value="1">' +
      tr("Тренировка · сразу после ответа","Practice · instant feedback","练习 · 即时反馈") + '</option></select></label>' +
      '<label>' + tr("Количество вопросов","Question count","题数") +
      '<input type="number" step="1" inputmode="numeric" id="amount" aria-describedby="quiz-meta"></label></div>' +
      '<div class="qb-row qb-presets">' + [5,10,16,32,50,0].map(function (n) {
        return '<button type="button" class="chip" data-size="' + n + '">' + (n || tr("Все","All","全部")) + '</button>';
      }).join("") + '</div>' +
      '<p id="quiz-meta" aria-live="polite"></p><div class="qb-row qb-submit"><button class="btn key-3d key-violet" type="button" id="generate"></button>' +
      '<button class="btn secondary key-3d key-dark" type="button" id="share">' + tr("Ссылка на настройки","Share settings","分享设置") + '</button></div>' +
      '<div id="shared" role="status"></div>';

    el("ready").textContent = tr("Готовые тесты","Ready tests","现成测验");
    el("shuffle-label").textContent = tr("Перемешать вопросы","Shuffle questions","打乱顺序");
    function scope(all) {
      el("whole").setAttribute("aria-pressed", all);
      el("pick").setAttribute("aria-pressed", !all);
      el("pick-list").hidden = all;
      refresh(true);
    }
    el("whole").onclick = function () { scope(true); };
    el("pick").onclick = function () { scope(false); };
    el("clear").onclick = function () { checks().forEach(function (c) { c.checked = false; }); refresh(true); };
    el("pick-list").onchange = el("difficulty").onchange = function () { refresh(true); };
    el("mode").onchange = function () { refresh(false); };
    el("amount").oninput = function () {
      if (this.valueAsNumber > 0 && Number.isInteger(this.valueAsNumber)) requested = this.valueAsNumber;
      refresh(false);
    };
    el("builder").querySelectorAll("[data-size]").forEach(function (b) {
      b.onclick = function () {
        requested = Number(b.dataset.size) || Number(el("amount").max);
        refresh(true);
      };
    });
    el("quick-practice").onclick = quickPractice;
    el("generate").onclick = generate;
    el("share").onclick = function () {
      var url = new URL("tests.html",document.baseURI);
      url.searchParams.set("mix", config().code);
      var box = el("shared");
      box.innerHTML = '<label>' + tr("Для нового варианта с теми же настройками","New draw with these settings","同一设置的新试卷") + '<input readonly></label>';
      var input = box.querySelector("input");
      input.value = url.href;
      input.select();
      if (navigator.clipboard) navigator.clipboard.writeText(input.value).then(function () {
        box.appendChild(document.createTextNode(tr("Скопировано","Copied","已复制")));
      }).catch(function () {});
    };
    var saved = /^([a-f0-9]{1,4})-([0-3])-(\d{1,3})-([01])$/.exec(PP.query("mix"));
    if (saved && parseInt(saved[1],16)) {
      var mask = parseInt(saved[1],16);
      checks().forEach(function (c,i) { c.checked = !!(mask & (1 << i)); });
      el("difficulty").value = saved[2];
      requested = Number(saved[3]);
      el("mode").value = saved[4];
      scope(mask === 65535);
    } else refresh(true);
    initialBuilderForm = builderFormSnapshot();
    buildDiagnosticPanel();
    el("paired-diagnostic-title").setAttribute("tabindex","-1");
  }

  function buildDiagnosticPanel(){
    diagnosticPair=null;
    var host=el("builder");
    var section=document.createElement("section");
    section.id="paired-diagnostic";
    section.setAttribute("aria-labelledby","paired-diagnostic-title");
    section.className="pp-card";
    section.style.marginTop="20px";
    if(!window.PP_DIAGNOSTIC_PAIR){
      section.innerHTML='<h3 id="paired-diagnostic-title">'+tr("Парная диагностика","Paired diagnostic","配对诊断")+'</h3><p role="status">'+tr("Подбор пар недоступен. Обычные тесты работают.","Pair builder unavailable. Ordinary quizzes still work.","配对生成不可用。普通测验仍可使用。")+'</p>';
      host.appendChild(section);return;
    }
    section.innerHTML='<h3 id="paired-diagnostic-title">'+tr("Парная короткая диагностика","Short paired diagnostic","短配对诊断")+'</h3><p>'+
      tr("Два варианта A и B по 8–12 вопросов: одинаковые темы, уровни сложности и типы ответов, разные ключи вопросов. Это структурное сопоставление, не психометрическая калибровка или доказанная равноценность; число вариантов ответа может различаться. Учебная апробация не проведена.","Two forms A and B of 8–12 questions: same topics, difficulty levels and response types, different question keys. Structural matching only, not psychometric calibration or proven equivalence; option counts may differ. No educational pilot has been conducted.","A、B两卷各8–12题：主题、难度和作答类型相同，题目键不同。仅结构匹配，非心理测量校准或已证实等值；选项数量可能不同。未进行教育试验。")+'</p><p>'+
      tr("Выберите только нужные темы, длину и число для воспроизводимого подбора. Наборы хранятся в памяти этой страницы. Завершённый вариант учитывается как обычная личная попытка при включённом сохранении; до завершения результаты не записываются. Баллы начисляются по прежним правилам.","Choose only relevant topics, length and a reproducibility number. Forms stay in this page's memory. A completed form counts as an ordinary personal attempt when saving is enabled; nothing is recorded before completion. Existing points rules apply.","仅选择相关主题、题数和可复现编号。试卷仅保存在本页内存中。开启保存时，完成的试卷计为普通个人练习；完成前不写入结果。积分沿用原规则。")+'</p>'+
      '<fieldset><legend>'+tr("Темы диагностики","Diagnostic topics","诊断主题")+'</legend><div class="topic-grid">'+topics.map(function(t){
        return '<label><input type="checkbox" data-pair-topic value="'+t.topic+'"><span>'+esc(t.title)+'</span></label>';
      }).join("")+'</div></fieldset>'+
      '<div class="qb-fields"><label>'+tr("Вопросов в каждом варианте","Questions per form","每卷题数")+'<select id="pair-count"><option value="">'+tr("Выберите","Choose","请选择")+'</option>'+[8,9,10,11,12].map(function(n){return '<option value="'+n+'">'+n+'</option>';}).join("")+'</select></label>'+
      '<label>'+tr("Сложность","Difficulty","难度")+'<select id="pair-level">'+levels.map(function(v,i){return '<option value="'+i+'">'+esc(v)+'</option>';}).join("")+'</select></label>'+
      '<label>'+tr("Число воспроизводимости (0–4294967295)","Reproducibility number (0–4294967295)","可复现编号（0–4294967295）")+'<input id="pair-seed" type="number" min="0" max="4294967295" step="1" inputmode="numeric"></label></div>'+
      '<div class="qb-row qb-submit"><button type="button" class="btn secondary" id="pair-build">'+tr("Подобрать A и B","Build A and B","生成A、B")+'</button></div><p id="pair-status" role="status" aria-live="polite"></p><div id="pair-output" hidden></div>';
    host.appendChild(section);
    function settings(){
      var picked=Array.from(section.querySelectorAll("[data-pair-topic]:checked")).map(function(c){return Number(c.value);});
      var count=Number(el("pair-count").value),seedInput=el("pair-seed"),seed=seedInput.valueAsNumber,level=Number(el("pair-level").value);
      return {topics:picked,count:count,seed:seed,levels:level?[level]:[1,2,3],valid:picked.length>0&&count>=8&&count<=12&&seedInput.value!==""&&Number.isSafeInteger(seed)&&seed>=0&&seed<=4294967295};
    }
    function invalidate(){
      diagnosticPair=null;el("pair-output").hidden=true;el("pair-output").innerHTML="";
      var status=el("pair-status"),message=tr("Настройки изменены. Подберите новую пару.","Settings changed. Build a new pair.","设置已变化，请重新生成。");
      if(status.textContent!==message)status.textContent=message;
      el("pair-build").disabled=!settings().valid;
    }
    section.querySelectorAll("[data-pair-topic],#pair-count,#pair-level").forEach(function(c){c.addEventListener("change",invalidate);});
    el("pair-seed").addEventListener("input",invalidate);
    el("pair-build").disabled=true;
    el("pair-status").textContent=tr("Выберите темы, длину и число.","Choose topics, length and number.","请选择主题、题数和编号。");
    function responseType(type){return type==="single"?tr("Один вариант","Single choice","单选"):type==="multiple"?tr("Несколько вариантов","Multiple choice","多选"):tr("Ввод ответа","Written answer","填答");}
    el("pair-build").onclick=function(){
      var cfg=settings(),output=el("pair-output"),status=el("pair-status");diagnosticPair=null;output.hidden=true;output.innerHTML="";
      if(!cfg.valid)return;
      var result;
      try{result=window.PP_DIAGNOSTIC_PAIR.build(bank,cfg);}catch(e){status.textContent=tr("Не удалось проверить банк вопросов. Пара не создана.","Question bank validation failed. No pair created.","题库验证失败，未生成配对。");return;}
      if(!result.ok){
        var message=result.reason==="too-many-topics"?tr("Тем больше, чем вопросов в каждом варианте.","More selected topics than questions per form.","所选主题多于每卷题数。"):
          result.reason==="unpaired-topic"?tr("Для одной или нескольких тем нет пары при выбранной сложности.","At least one topic has no pair at the selected level.","至少一个主题在所选难度下无匹配题。"):
          tr("Недостаточно разных вопросов для двух вариантов.","Not enough distinct questions for two forms.","不同题目不足以生成两卷。");
        status.textContent=message+" "+tr("Доступных пар: ","Available pairs: ","可用配对：")+result.availablePairs+". "+
          tr("Пара не создана. Измените темы, длину или сложность.","No forms created. Change topics, length or difficulty.","未生成试卷。请更改主题、题数或难度。");
        output.innerHTML='<ul>'+result.topicCapacity.map(function(row){return '<li>'+esc(topics[row.topic-1].title)+': '+row.pairs+'</li>';}).join("")+'</ul>';output.hidden=false;return;
      }
      // Rebind only by canonical composite source identity, then validate
      // again against actual bank rows before opening the existing engine.
      var byKey=new Map(bank.map(function(q){return [q.file+"::"+q.id,q];}));
      function bind(form){return form.map(function(ref){
        var q=byKey.get(ref.key);if(!q||q.topic!==ref.topic||q.level!==ref.level||q.type!==ref.type)throw Error("Question metadata changed");return q;
      });}
      try{
        if(new Set(result.formA.concat(result.formB).map(function(q){return q.key;})).size!==cfg.count*2)throw Error("Question overlap");
        diagnosticPair={result:result,A:bind(result.formA),B:bind(result.formB)};
      }catch(err){status.textContent=tr("Не удалось связать точные вопросы. Пара не создана.","Could not bind exact questions. No pair created.","无法绑定准确题目，未生成配对。");return;}
      status.textContent=tr("Два набора готовы. В каждом вопросов: ","Both forms ready. Questions per form: ","两卷已就绪。每卷题数：")+cfg.count+
        tr(". Общих ключей нет. Записи не созданы.",". No shared keys. No records created.","。无共享键，未创建记录。");
      output.innerHTML='<h3>'+tr("Одинаковый состав A и B","Matching composition A and B","A、B相同结构")+'</h3><ul>'+result.strata.map(function(row){
        return '<li>'+esc(topics[row.topic-1].title)+' · '+esc(levels[row.level])+' · '+responseType(row.type)+' × '+row.count+'</li>';
      }).join("")+'</ul><details><summary>'+tr("Ключи вопросов A и B","Question keys A and B","A、B题目键")+'</summary>'+
        ["A","B"].map(function(name){return '<h4>'+tr("Вариант ","Form ","试卷 ")+name+'</h4><ol>'+result["form"+name].map(function(q){return '<li><code style="overflow-wrap:anywhere">'+esc(q.key)+'</code></li>';}).join("")+'</ol>';}).join("")+'</details>'+
        '<div class="qb-row qb-submit"><button type="button" class="btn" id="pair-start-A">'+tr("Начать вариант A","Start form A","开始A卷")+'</button><button type="button" class="btn" id="pair-start-B">'+tr("Начать вариант B","Start form B","开始B卷")+'</button></div>';
      output.hidden=false;
      ["A","B"].forEach(function(name){el("pair-start-"+name).onclick=function(){startDiagnostic(name);};});
    };
    buildDiagnosticScenarios(section);
  }
  function buildDiagnosticScenarios(host){
    var panel=document.createElement("section"),raw=null,busy=false;
    panel.id="paired-scenarios";
    panel.setAttribute("aria-labelledby","paired-scenarios-title");
    panel.innerHTML='<h4 id="paired-scenarios-title">'+tr("Две диагностические ситуации","Two diagnostic situations","两个诊断情景")+'</h4><p>'+
      tr("Выберите отдельно нужную тему и заявленную сложность, затем две разные базовые ситуации из существующего каталога. Сопоставляются только эти два признака; одинаковое число шагов, смысловая или психометрическая равноценность не подтверждены. Это не задание преподавателя и не аттестация.","Choose a relevant scenario topic and declared difficulty separately, then two distinct base cases from the existing catalogue. Only these two features are matched; equal step count, semantic or psychometric equivalence is not established. This is not an instructor assignment or qualification.","单独选择相关情景主题和标示难度，再从现有目录选择两个不同的基础情景。仅匹配这两个特征；未确认步骤数量、语义或心理测量等值。这不是教师任务或资格认证。")+'</p><p>'+
      tr("Ссылка открывает обычную самостоятельную ситуацию в новой вкладке; выбранные варианты тестов останутся здесь. Результаты не объединяются и не сохраняются при выборе; завершение подчиняется обычным правилам сохранения и баллов.","Each link opens an ordinary independent scenario in a new tab; the selected quiz forms stay here. Choosing does not combine or save results; completion follows ordinary consent and points rules.","每个链接在新标签页打开普通独立情景；已选测验仍留在此页。选择不会合并或保存结果；完成时遵循普通保存和积分规则。")+'</p>'+
      '<button type="button" id="pair-scn-load" class="btn secondary">'+tr("Загрузить каталог ситуаций","Load scenario catalogue","加载情景目录")+'</button><p id="pair-scn-status" role="status" aria-live="polite"></p><div id="pair-scn-fields" hidden></div><div id="pair-scn-links" hidden></div>';
    host.appendChild(panel);
    var load=el("pair-scn-load"),status=el("pair-scn-status"),fields=el("pair-scn-fields"),links=el("pair-scn-links");
    function say(text){if(status.textContent!==text)status.textContent=text;}
    function clearLinks(){links.hidden=true;links.innerHTML="";}
    function options(rows){
      return '<option value="">'+tr("Выберите","Choose","请选择")+'</option>'+rows.map(function(q){return '<option value="'+esc(q.id)+'">'+esc(q.title)+' ('+esc(q.id)+')</option>';}).join("");
    }
    function selectedGroup(){
      var topic=el("pair-scn-topic").value,level=Number(el("pair-scn-level").value);
      return topic&&level?{topic:topic,level:level}:null;
    }
    function updatePair(){
      clearLinks();var group=selectedGroup();if(!group)return;
      var result;
      try{result=PP_DIAGNOSTIC_PAIR.scenarioPair(raw,group.topic,group.level,[el("pair-scn-A").value,el("pair-scn-B").value]);}
      catch(e){say(tr("Каталог не удалось проверить. Ситуации не выбраны.","Catalogue validation failed. No situations selected.","目录验证失败，未选择情景。"));return;}
      if(!result.ok){
        say(result.reason==="insufficient-cases"?tr("Недостаточно разных базовых ситуаций. Доступно: ","Not enough distinct base cases. Available: ","不同基础情景不足。可用：")+result.available+
          tr(". Выберите другую тему или сложность.",". Change topic or difficulty.","。请选择其他主题或难度。"):
          result.reason==="duplicate-case"?tr("Нужны две разные ситуации. Ссылки не созданы.","Choose two distinct cases. No links created.","请选择两个不同情景，未生成链接。"):
          tr("Выберите две ситуации из этой группы. Доступно: ","Choose two cases from this group. Available: ","从此组选择两个情景。可用：")+result.available);
        return;
      }
      say(tr("Выбраны две разные ситуации с одинаковой заявленной темой и сложностью. Записи не созданы.","Two distinct cases with the same declared topic and difficulty selected. No records created.","已选择主题及标示难度相同的两个不同情景，未创建记录。"));
      links.innerHTML='<div class="qb-row qb-submit">'+result.pair.map(function(q,i){
        var name=i?"B":"A";return '<a class="btn secondary" id="pair-scn-open-'+name+'" target="_blank" rel="noopener" href="scenarios.html?case='+encodeURIComponent(q.id)+'">'+
          tr("Открыть ситуацию ","Open case ","打开情景 ")+name+' · '+esc(q.title)+' ('+esc(q.id)+')</a>';
      }).join("")+'</div>';links.hidden=false;
    }
    function refreshGroup(){
      clearLinks();var group=selectedGroup(),a=el("pair-scn-A"),b=el("pair-scn-B");
      a.innerHTML=b.innerHTML=options([]);a.disabled=b.disabled=true;
      if(!group){say(tr("Выберите тему и сложность ситуаций.","Choose the scenario topic and difficulty.","请选择情景主题和难度。"));return;}
      try{
        var result=PP_DIAGNOSTIC_PAIR.scenarioPair(raw,group.topic,group.level,[]);
        a.innerHTML=b.innerHTML=options(result.choices);a.disabled=b.disabled=result.available<2;updatePair();
      }catch(e){say(tr("Каталог не удалось проверить. Ситуации не выбраны.","Catalogue validation failed. No situations selected.","目录验证失败，未选择情景。"));}
    }
    load.onclick=function(){
      if(busy)return;
      busy=true;load.setAttribute("aria-disabled","true");say(tr("Загрузка каталога…","Loading catalogue…","正在加载目录…"));
      Promise.resolve().then(function(){return PP.loadScenarioBankJson();}).then(function(data){
        var catalogue=PP_DIAGNOSTIC_PAIR.scenarioCatalogue(data);if(!panel.isConnected)return;
        raw=data;
        fields.innerHTML='<div class="qb-fields"><label>'+tr("Тема ситуаций","Scenario topic","情景主题")+'<select id="pair-scn-topic">'+options(catalogue.topics.map(function(t){return {id:t.id,title:t.title};}))+'</select></label>'+
          '<label>'+tr("Заявленная сложность","Declared difficulty","标示难度")+'<select id="pair-scn-level"><option value="">'+tr("Выберите","Choose","请选择")+'</option>'+[1,2,3].map(function(n){return '<option value="'+n+'">'+esc(levels[n])+'</option>';}).join("")+'</select></label></div>'+
          '<div class="qb-fields"><label>'+tr("Ситуация A","Case A","情景A")+'<select id="pair-scn-A" disabled>'+options([])+'</select></label>'+
          '<label>'+tr("Ситуация B","Case B","情景B")+'<select id="pair-scn-B" disabled>'+options([])+'</select></label></div>';
        fields.hidden=false;
        ["pair-scn-topic","pair-scn-level"].forEach(function(id){el(id).addEventListener("change",refreshGroup);});
        ["pair-scn-A","pair-scn-B"].forEach(function(id){el(id).addEventListener("change",updatePair);});
        var owned=document.activeElement===load;load.hidden=true;refreshGroup();if(owned)el("pair-scn-topic").focus();
      }).catch(function(){
        if(!panel.isConnected)return;
        raw=null;fields.hidden=true;clearLinks();load.hidden=false;load.removeAttribute("aria-disabled");
        say(tr("Каталог ситуаций недоступен. Повторите загрузку; обычные тесты по-прежнему доступны.","Scenario catalogue unavailable. Retry loading; ordinary quizzes remain available.","情景目录不可用。请重试加载；普通测验仍可使用。"));
      }).finally(function(){busy=false;});
    };
  }
  function startDiagnostic(name){
    if(!diagnosticPair||!(name==="A"||name==="B"))return;
    var result=diagnosticPair.result,rows=diagnosticPair[name],ids=result.topics;
    var category=ids.length===1?"builder-"+String(ids[0]).padStart(2,"0"):"mixed";
    var title=tr("Диагностика ","Diagnostic ","诊断 ")+name+" · "+tr("Число ","Number ","编号 ")+result.seed;
    begin({file:category+".json",category:category,title:title,questions:rows,instant:false,pairedDiagnostic:true,returnFocus:"pair-start-"+name});
  }

  function checks() { return Array.from(el("pick-list").querySelectorAll("input")); }

  function builderFormSnapshot() {
    if (!el("pick-list") || !el("difficulty") || !el("amount") || !el("mode")) return null;
    return JSON.stringify([el("pick-list").hidden, checks().map(function(c){return c.checked;}),
      el("difficulty").value, el("amount").value, el("mode").value]);
  }

  function config() {
    var all = el("pick-list").hidden;
    var level = Number(el("difficulty").value);
    var size = el("amount").valueAsNumber;
    var pool = bank.filter(function (q) { return !level || level === q.level; });
    var mask = 0, groups = [], available = 0;
    checks().forEach(function (c,i) {
      var rows = pool.filter(function (q) { return q.topic === Number(c.value); });
      c.parentNode.querySelector("b").textContent = rows.length;
      if (!all && !c.checked) return;
      groups.push(rows);
      mask |= 1 << i;
      available += rows.length;
    });
    var mode = el("mode").value;
    return { groups:groups, available:available, level:level, size:size, instant:mode==="1",
      code:[mask.toString(16),level,size,mode].join("-") };
  }

  function refresh(adjust) {
    var c = config(), n = c.groups.length, input = el("amount");
    input.min = 1;
    input.max = c.available;
    if (adjust) input.value = n ? Math.min(c.available,requested) : "";
    var size = input.valueAsNumber;
    var valid = n && Number.isInteger(size) && size >= 1 && size <= c.available;
    input.disabled = !n;
    input.setAttribute("aria-invalid", !!n && !valid);
    el("builder").querySelectorAll("[data-size]").forEach(function (b) {
      var count = Number(b.dataset.size);
      b.disabled = !n || count > c.available;
      b.setAttribute("aria-pressed", (count || c.available) === size);
    });
    var summary = tr("Доступно","Available","可用") + " · " + c.available + "　";
    if (!n) summary = tr("Выберите хотя бы одну тему.","Select at least one topic.","请至少选择一个主题。");
    else if (!valid) summary += tr("Введите целое число от 1 до ","Enter a whole number from 1 to ","请输入整数 1 至 ") + c.available;
    else if (size < n) summary += tr("Случайных тем","Random topics","随机主题") + " · " + size + " / " + n +
      tr(". Для охвата всех выберите минимум ",". For full coverage choose at least ","。全部覆盖至少需要 ") + n;
    else summary += tr("Войдут все выбранные темы","All selected topics included","覆盖全部所选主题") + " · " + n;
    el("quiz-meta").textContent = summary;
    el("generate").disabled = el("share").disabled = !valid;
    el("generate").textContent = tr("Начать тест","Start test","开始测验") + (valid ? "　→　" + size : "");
    el("shared").textContent = "";
  }

  function generate() {
    if (!el("generate").disabled) draw(config(), "generate");
  }

  // A separate preset keeps even incomplete, unshared builder edits intact.
  function quickPractice() {
    var groups = topics.map(function (t) {
      return bank.filter(function (q) { return q.topic === t.topic; });
    });
    draw({groups:groups, size:5, level:0, instant:true,
      code:[(Math.pow(2,topics.length)-1).toString(16),0,5,1].join("-")}, "quick-practice");
  }

  // Draw one question per topic each round. Small pools drop out as they empty.
  function draw(c, returnFocus) {
    var groups = c.groups.map(shuffle), selected = [];
    if (!Number.isInteger(c.size) || c.size < 1 ||
        c.size > groups.reduce(function (n, g) { return n + g.length; }, 0)) return;
    while (selected.length < c.size) {
      shuffle(groups).forEach(function (g) {
        if (g.length && selected.length < c.size) selected.push(g.pop());
      });
    }
    var ids = c.groups.filter(function (g) { return g.length; }).map(function (g) { return g[0].topic; });
    var title = ids.map(function (id) { return topics[id-1].title; }).join(" + ");
    if (ids.length === topics.length) title = c.size >= ids.length ? course : tr("Выборка по курсу","Course sample","课程抽测");
    else if (title.length > 108) title = mixed + " " + ids.join(", ");
    title += " · " + levels[c.level] + " · " + (c.instant ? practice : control);
    begin({title:title, questions:shuffle(selected), file:"mix-" + c.code + ".json", instant:c.instant, custom:true,
      returnFocus:returnFocus, mix:c.code, category:ids.length === 1 ? "builder-" + String(ids[0]).padStart(2,"0") :
        ids.length === topics.length && c.size >= ids.length ? "course" : "mixed"});
  }

  function t(ru, en) {
    return window.PP && PP.t ? PP.t(ru, en) : ru;
  }

  function scoreLine(score, total) {
    var lang = window.PP && PP.getLang ? PP.getLang() : "ru";
    if (lang === "zh") return "得分：" + score + " / " + total;
    if (lang === "en") return "Score: " + score + " of " + total;
    return "Итог: " + score + " из " + total;
  }

  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  function scrollToQuizTop() {
    var head = quizPane.querySelector(".quiz-head") || quizPane;
    head.setAttribute("tabindex","-1");
    head.focus({preventScroll:true});
    var topbar = document.querySelector(".topbar");
    // Retain the usual position, but an enlarged sticky header must not
    // cover the focused question or result container.
    var offset = Math.max(90, topbar ? topbar.getBoundingClientRect().height + 8 : 90);
    var top = head.getBoundingClientRect().top + window.pageYOffset - offset;
    window.scrollTo({ top: Math.max(0, top), behavior: "instant" });
  }

  function prepareQuestion(q) {
    if (!q || q.type === "input" || !q.options || !q.options.length) return q;
    var order = shuffle(q.options.map(function (_, i) { return i; }));
    var map = {};
    order.forEach(function (orig, idx) { map[orig] = idx; });
    var res = {};
    for (var k in q) {
      if (Object.prototype.hasOwnProperty.call(q, k)) res[k] = q[k];
    }
    res.options = order.map(function (i) { return q.options[i]; });
    res.correct = (q.correct || []).map(function (i) { return map[i]; });
    if (q.explanations && q.explanations.length === q.options.length) {
      res.explanations = order.map(function (i) { return q.explanations[i]; });
    }
    return res;
  }

  function start(file, preserveFocus) {
    var entry = state.index.find(function (t) { return t.file === file; });
    if (!entry) return;
    var rows = bank.filter(function (q) { return q.file === file; });
    if (el("q-random").checked) rows = shuffle(rows);
    else rows.sort(function (a,b) { return a.level - b.level; });
    begin({file:file, title:entry.title, questions:rows,
      returnFocus:"ready-test-" + (state.index.indexOf(entry)+1)}, preserveFocus);
  }

  function begin(test, preserveFocus) {
    state.original = test;
    state.current = Object.assign({},test,{questions:test.questions.map(prepareQuestion)});
    state.startedAt = Date.now();
    state.reported = false;
    state.qIndex = 0;
    state.answers = [];
    listPane.hidden = true;
    quizPane.hidden = false;
    renderQuestion();
    if (!preserveFocus) scrollToQuizTop();
  }

  function closeQuiz() {
    var returnFocus=state.current&&state.current.returnFocus;
    quizPane.hidden = true;
    quizPane.innerHTML = "";
    listPane.hidden = false;
    state.current = state.original = null;
    state.answers = [];
    var target=returnFocus&&el(returnFocus)||el("generate");
    target.focus({preventScroll:true});
    if(returnFocus)target.scrollIntoView({block:"nearest",inline:"nearest"});
    else window.scrollTo({top:0});
  }

  function currentQuestion() {
    return state.current.questions[state.qIndex];
  }

  function renderQuestion() {
    var q = currentQuestion();
    var total = state.current.questions.length;
    var pct = Math.round((state.qIndex / total) * 100);
    var previousBar = quizPane.querySelector(".bar > i");
    var from = previousBar ? parseFloat(previousBar.style.width) || 0 : 0;
    var hint =
      q.type === "multiple"
        ? tr("Выберите один или несколько вариантов.","Choose one or more options.","选择一个或多个选项。")
        : q.type === "input"
        ? tr("Введите ответ: число или слово (фразу).","Enter the answer: a number or a word (phrase).","输入答案：一个数字或一个单词（短语）。")
        : tr("Выберите один вариант.","Choose one option.","选择一个选项。");

    var html = "";
    html +=
      '<div class="quiz-head"><h2>' + PP.escapeHtml(state.current.title) +
      '</h2><div class="q-count">' + tr("Вопрос " + (state.qIndex + 1) + " из " + total,"Question " + (state.qIndex + 1) + " of " + total,"第 " + (state.qIndex + 1) + " 题，共 " + total + " 题") + "</div></div>";
    html += '<div class="bar"><i style="width:' + pct + '%;--pp-from:' + from / 100 + ';--pp-to:' + pct / 100 + '"></i></div>';

    html += '<div class="quiz-body">';
    html += '<div class="qb-row qa-level"><span>' + levels[q.level] + " · " + (state.current.instant ? practice : control) + '</span>' +
      '<button class="chip" type="button" id="quit">' + tr("Выйти","Exit","退出") + '</button></div>';
    html += '<p class="q-text" id="question">' + PP.escapeHtml(q.text) + "</p>";
    html += '<p class="q-hint">' + hint + "</p>";
    html += '<p class="notice" role="note">' + tr("Ответы этой попытки хранятся только в памяти вкладки и исчезнут при перезагрузке.","Answers for this attempt stay only in this tab and disappear if the page is reloaded.","本次作答只保存在当前标签页，刷新后会消失。") + "</p>";

    if (q.type === "single" || q.type === "multiple") {
      html += '<div class="q-opts" role="group" aria-labelledby="question">';
      q.options.forEach(function (opt, i) {
        var inputType = q.type === "single" ? "radio" : "checkbox";
        html +=
          '<label class="q-opt"><input type="' + inputType + '" name="q-opt" value="' + i + '"><span>' +
          PP.escapeHtml(opt) + "</span></label>";
      });
      html += "</div>";
    } else {
      html += '<input aria-labelledby="question" maxlength="160" class="q-input" type="text" id="q-input" autocomplete="off" placeholder="' + tr("Введите ответ","Enter the answer","输入你的答案") + '">';
    }

    html +=
      '<div id="feedback" role="status"></div><div class="quiz-foot">' +
      (state.qIndex && !state.current.instant ? '<button class="btn secondary" type="button" id="prev">' + tr("Назад","Back","返回") + '</button>' : '') +
      '<button class="btn key-3d key-violet" type="button" id="q-next">' + (state.current.instant ? tr("Проверить","Check","检查") :
        state.qIndex + 1 === total ? tr("Завершить","Finish","完成") : tr("Ответить","Answer","回答")) + '</button></div></div>';

    quizPane.innerHTML = html;
    el("quit").onclick = function () {
      if (window.confirm(tr("Завершить без результата? Ответы этой попытки будут потеряны.","Leave without a result? Answers will be lost.","退出并放弃本次作答？"))) closeQuiz();
    };
    if (el("prev")) el("prev").onclick = function () {
      state.answers[state.qIndex] = collectAnswer();
      state.qIndex--;
      renderQuestion();
      scrollToQuizTop();
    };
    var previous = state.answers[state.qIndex];
    if (previous && q.type === "input") el("q-input").value = previous;
    quizPane.querySelectorAll(".q-opt input").forEach(function (inp) {
      if (previous && previous.includes(Number(inp.value))) {
        inp.checked = true;
        inp.closest(".q-opt").classList.add("selected");
      }
      inp.addEventListener("change", function () {
        if (q.type === "single") {
          quizPane.querySelectorAll(".q-opt").forEach(function (l) {
            l.classList.remove("selected");
          });
          inp.closest(".q-opt").classList.add("selected");
        } else {
          inp.closest(".q-opt").classList.toggle("selected", inp.checked);
        }
      });
    });

    el("q-next").onclick = nextQuestion;
    var input = document.getElementById("q-input");
    if (input) {

      input.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && !e.isComposing) nextQuestion();
      });
    }
  }

  function collectAnswer() {
    var q = currentQuestion();
    if (q.type === "single") {
      var sel = quizPane.querySelector(".q-opt input:checked");
      return sel ? [Number(sel.value)] : null;
    }
    if (q.type === "multiple") {
      var arr = [];
      quizPane.querySelectorAll(".q-opt input:checked").forEach(function (i) {
        arr.push(Number(i.value));
      });
      return arr;
    }
    var v = document.getElementById("q-input").value;
    return v;
  }

  function meaningfulAnswer(answer) {
    return Array.isArray(answer) ? answer.length > 0 : typeof answer === "string" && !!answer.trim();
  }
  // The language preference reloads the document. Report in-memory answers
  // without persisting or exporting them; completed/empty tests need no prompt.
  window.PP_TEST_PAGE = {hasUnsavedAnswers:function(){
    return !!state.current && state.qIndex < state.current.questions.length &&
      (state.answers.some(meaningfulAnswer) || meaningfulAnswer(collectAnswer()));
  },hasUnsavedBuilder:function(){
    return initialBuilderForm !== null && listPane && !listPane.hidden && builderFormSnapshot() !== initialBuilderForm;
  }};

  function nextQuestion() {
    var ans = collectAnswer();
    if (ans === null || (Array.isArray(ans) && ans.length === 0) || (typeof ans === "string" && !ans.trim())) {
      el("feedback").textContent = tr("Выберите ответ или заполните поле.","Select or type an answer.","请选择或输入答案。");
      return;
    }
    state.answers[state.qIndex] = ans;
    if (state.current.instant) {
      var q = currentQuestion(), ok = isCorrect(q,ans);
      quizPane.querySelectorAll("input").forEach(function (inp) { inp.disabled = true; });
      el("feedback").innerHTML = "<strong>" + (ok ? tr("Верно","Correct","正确") :
        tr("Правильный ответ — ","Correct answer — ","正确答案为 ") + esc(correctText(q))) + "</strong><p>" + esc(q.explanation) + "</p>";
      el("q-next").textContent = state.qIndex+1 === state.current.questions.length ? tr("К итогу","See results","查看结果") : tr("Дальше","Next","下一题");
      el("q-next").onclick = advance;
      el("q-next").focus();
    } else advance();
  }

  function advance() {
    state.qIndex++;
    if (state.qIndex < state.current.questions.length) {
      renderQuestion();
      scrollToQuizTop();
    } else {
      renderResult();
      scrollToQuizTop();
    }
  }

  function norm(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/(\d)[.,](?=\d)/g, "$1.")
      .replace(/[.,;:!?"«»()]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function isCorrect(q, ans) {
    if (q.type === "input") {
      var accepted = (q.correct || []).map(norm);
      return accepted.indexOf(norm(ans)) !== -1;
    }
    var correct = (q.correct || []).slice().sort().join(",");
    return correct === (Array.isArray(ans) ? ans.slice().sort().join(",") : "");
  }

  function answerText(q, ans) {
    if (q.type === "input") return ans;
    return (ans || [])
      .map(function (i) {
        return q.options[i];
      })
      .join("; ");
  }

  function correctText(q) {
    if (q.type === "input") return (q.correct || []).join(" / ");
    return (q.correct || [])
      .map(function (i) {
        return q.options[i];
      })
      .join("; ");
  }

  function downloadQuizResult(file, title, score, total) {
    var payload = { kind: "pp-quiz-result", version: 1, file: file, title: title, score: score, total: total, completedAt: Date.now() };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = "rezultat-" + file.replace(/\.json$/i, "") + ".json";
    a.hidden = true; document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function renderResult() {
    var total = state.current.questions.length;
    var score = 0;
    var items = "", misses = [], counts = {};
    state.current.questions.forEach(function (q, k) {
      var ok = isCorrect(q, state.answers[k]);
      var row = counts[q.topic] || (counts[q.topic] = {right:0,total:0});
      row.total++;
      if (ok) { score++; row.right++; }
      else misses.push(q);
      items +=
        '<div class="review-item ' + (ok ? "ok" : "fail") + '">' +
        '<div class="rv-status">' + (ok ? t("Верно", "Correct") : t("Неверно", "Incorrect")) + "</div>" +
        '<div class="rv-q">' + (k + 1) + ". " + PP.escapeHtml(q.text) + "</div>" +
        '<div class="rv-line"><b>' + t("Ваш ответ: ", "Your answer: ") + "</b>" + PP.escapeHtml(answerText(q, state.answers[k]) || t("нет ответа", "no answer")) + "</div>" +
        (ok ? "" : '<div class="rv-line"><b>' + t("Правильный ответ: ", "Correct answer: ") + "</b>" + PP.escapeHtml(correctText(q)) + "</div>") +
        '<div class="rv-expl">' + PP.escapeHtml(q.explanation || "") + "</div>" +
        (q.explanations && !/^u\d+$/.test(q.id)
          ? '<div class="rv-opts">' +
            q.options.map(function (opt, oi) {
              var good = (q.correct || []).indexOf(oi) !== -1;
              return '<div class="rv-opt ' + (good ? "ok" : "no") + '"><span class="rv-opt-mark">' +
                (good ? "✓" : "✕") + "</span><span>" + PP.escapeHtml(opt) +
                " — " + PP.escapeHtml(q.explanations[oi] || "") + "</span></div>";
            }).join("") +
            "</div>"
          : "") +
        (q.source ? '<div class="rv-src">Источник: ' + PP.escapeHtml(q.source) + "</div>" : "") +
        "</div>";
    });

    var pct = Math.round((score / total) * 100);
    var html = "";
    html +=
      '<div class="result-head"><div class="score-ring" style="--p:' + pct + '%"><span>' + pct + "%</span></div>" +
      '<div class="result-summary"><h2>' + esc(state.current.title) + '</h2><h3>' + scoreLine(score, total) + '</h3>' +
      (state.current.drill ? tr("Повтор ошибок не влияет на журнал.","Review does not affect the gradebook.","错题复习不计分。") :
        tr("Для журнала скачайте обезличенный результат и передайте его преподавателю.","Download and send your anonymous score to your instructor.","下载匿名成绩并交给教师。")) +
      (state.current.pairedDiagnostic?'<p>'+tr("Структурно сопоставленный вариант; результат не доказывает уровень навыка или эквивалентность A и B.","Structurally matched form; the score does not establish a skill level or equivalence between A and B.","结构匹配试卷；成绩不能证明技能水平或A、B等值。")+'</p>':"")+'</div></div>';
    html += '<div class="quiz-foot qa-actions">' +
      (misses.length ? '<button class="btn" id="retry">' + tr("Повторить ошибки","Retry mistakes","重做错题") + " · " + misses.length + '</button>' : "") +
      (state.current.custom ? '<button class="btn secondary" id="redraw">' + tr("Новый вариант","New variant","新试卷") + '</button>' : "") +
      '<button class="btn secondary" id="r-again">' + tr("Пройти заново","Retake","重做") + '</button>' +
      (!state.current.drill ? '<button class="btn secondary" id="r-export">' + tr("Скачать файл для преподавателя","Download for instructor","下载成绩文件") + '</button>' : "") +
      '<button class="btn secondary" id="r-print">' + tr("Печать","Print","打印") + '</button>' +
      '<button class="btn secondary" id="r-close">' + tr("К тестам","All tests","返回测验") + '</button></div>';
    html += '<h3>' + tr("Результат по темам","Results by topic","各主题成绩") + '</h3><div class="topic-grid qa-review">';
    Object.keys(counts).forEach(function (id) {
      var row = counts[id];
      var link = id === "16" ? "alg.html" : id === "15" ? "scenarios.html?topic=water" : "method.html#m" + id.padStart(2,"0");
      html += '<a href="' + link + '" target="_blank" rel="noopener">' + esc(topics[id-1].title) + ' ↗ <b>' + row.right + ' / ' + row.total + '</b></a>';
    });
    html += '</div>';
    if (misses.length && RECO[state.current.file]) html += '<div class="qb-row">' + RECO[state.current.file].map(function (r) {
      return '<a target="_blank" rel="noopener" href="' + r.href + '">' + esc(r.label) + ' ↗</a>';
    }).join("") + '</div>';
    if (misses.length) html += '<label class="qa-filter"><input type="checkbox" id="errors">' + tr("Только ошибки","Only mistakes","仅看错题") + '</label>';
    quizPane.innerHTML = html + items;
    if (el("errors")) el("errors").onchange = function () { quizPane.classList.toggle("only-errors",this.checked); };
    quizPane.classList.remove("only-errors");

    if (!state.reported && !state.current.drill) {
      state.reported = true;
      document.dispatchEvent(new CustomEvent("pp:test-complete", {
        detail: {
          file: state.current.category ? state.current.category + ".json" : state.current.file,
          mix: state.current.mix,
          title: state.current.title,
          score: score,
          total: total,
          topicResults: Object.keys(counts).map(function (id) {
            return {id: Number(id), correct: counts[id].right, total: counts[id].total};
          }),
          elapsedSeconds: Math.max(0, Math.round((Date.now() - state.startedAt) / 1000)),
          completedAt: Date.now()
        }
      }));
    }

    document.getElementById("r-print").addEventListener("click", function () { window.print(); });
    if (el("r-export")) el("r-export").onclick = function () { downloadQuizResult(state.current.file, state.current.title, score, total); };
    el("r-again").onclick = function () { begin(state.original); };
    if (el("redraw")) el("redraw").onclick = state.current.returnFocus === "quick-practice" ? quickPractice : generate;
    if (el("retry")) el("retry").onclick = function () {
      begin({title:tr("Работа над ошибками","Review mistakes","错题复习"),questions:misses,drill:true,instant:true,custom:state.current.custom,returnFocus:state.current.returnFocus});
    };
    el("r-close").onclick = closeQuiz;
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest("#test-list [data-test]");
    if (b) {
      var f = b.getAttribute("data-test");
      start(f);
    }
  });

  function loadBank(retryControl) {
    if (bankLoading) return;
    bankLoading = true;
    // These anchors are either hidden or not yet present before the verified
    // bank arrives. Remember an initial, un-interrupted navigation only.
    var initialHash = !retryControl && /^#(?:ready|paired-diagnostic-title)$/.test(location.hash) ? location.hash : "";
    var fragmentIntent = initialHash ? new AbortController() : null;
    function abandonFragment(){if(fragmentIntent)fragmentIntent.abort();}
    if(fragmentIntent){
      ["wheel","touchstart","pointerdown","keydown"].forEach(function(type){
        window.addEventListener(type,function(e){if(e.isTrusted)abandonFragment();},
          {capture:true,passive:true,signal:fragmentIntent.signal});
      });
    }
    function finishFragment(){
      if(!fragmentIntent||fragmentIntent.signal.aborted)return;
      function apply(){
        if(fragmentIntent.signal.aborted)return;
        abandonFragment();
        var target=el(initialHash.slice(1));
        if(location.hash!==initialHash||!target||!target.isConnected||
           (document.activeElement!==document.body&&document.activeElement!==target))return;
        target.focus({preventScroll:true});
        // Short viewports can lose the heading behind scroll-padding + its
        // own margin. Align it below the actual header, not a guessed offset.
        var topbar=document.querySelector(".topbar");
        if(topbar&&window.matchMedia("(max-height:480px)").matches){
          window.scrollTo({top:Math.max(0,window.scrollY+target.getBoundingClientRect().top-topbar.getBoundingClientRect().height-8),behavior:"instant"});
        }else target.scrollIntoView({block:"start",behavior:"instant"});
      }
      if(document.readyState==="complete")apply();
      else window.addEventListener("load",function(){requestAnimationFrame(apply);},{once:true,signal:fragmentIntent.signal});
    }
    var owned = retryControl && document.activeElement === retryControl;
    var moved = false;
    function observeFocus(event) {
      if (event.target !== retryControl && event.target !== document.body) moved = true;
    }
    if (owned) document.addEventListener("focusin", observeFocus);
    var retryStatus = null;
    if (retryControl) {
      var oldError = listEl.querySelector(".notice.danger");
      if (oldError) oldError.hidden = true;
      retryControl.setAttribute("aria-disabled", "true");
      retryControl.textContent = tr("Повторная загрузка…", "Retrying…", "正在重试…");
      retryStatus = document.createElement("p");
      retryStatus.id = "quiz-retry-status";
      retryStatus.setAttribute("role", "status");
      retryStatus.textContent = tr("Проверяем список тестов…", "Checking the test list…", "正在检查测验列表…");
      listEl.insertBefore(retryStatus, retryControl);
      el("builder").setAttribute("aria-busy", "true");
    }
    function finishFocus(target) {
      if (owned) document.removeEventListener("focusin", observeFocus);
      var restore = owned && !moved && (document.activeElement === document.body ||
        document.activeElement === retryControl);
      if (restore && target) target.focus();
      return restore;
    }
    PP.loadJson("tests/index.json").then(function (index) {
      state.index = index.tests;
      topics = state.index.filter(function (t) { return t.topic; });
      return Promise.all(state.index.map(function (t) {
        return PP.loadJson("tests/" + t.file).then(function (data) {
          if (data.questions.length !== t.count) throw new Error(t.file);
          return data.questions.map(function (q,i) {
            var topic = t.topic || t.topics[i];
            if (!topics[topic-1]) throw new Error(t.file);
            return Object.assign({},q,{topic:topic,file:t.file});
          });
        });
      }));
    }).then(function (sets) {
      bankLoading = false;
      bank = sets.flat();
      renderList();
      buildPanel();
      var set = PP.query("set");
      if (/^[1-9]\d?$/.test(set) && state.index[Number(set)-1]) {
        abandonFragment();
        var stillOwned = finishFocus(null);
        start(state.index[Number(set)-1].file, owned && !stillOwned);
      } else {
        var heading = el("builder").querySelector("h2");
        if (heading) heading.setAttribute("tabindex", "-1");
        finishFocus(heading);
        finishFragment();
      }
    }).catch(function (err) {
      abandonFragment();
      bankLoading = false;
      el("builder").hidden = true;
      el("builder").setAttribute("aria-busy","false");
      var retry = retryControl && retryControl.isConnected ? retryControl : null;
      if (retry) {
        var errorHost = document.createElement("div"), previousError = listEl.querySelector(".notice.danger");
        PP.renderError(errorHost, err);
        if (previousError) previousError.replaceWith(errorHost.firstElementChild);
        else listEl.insertBefore(errorHost.firstElementChild, retry);
        if (retryStatus) retryStatus.remove();
      } else {
        PP.renderError(listEl, err);
        retry = document.createElement("button");
        retry.className = "btn";
        retry.onclick = function () { loadBank(retry); };
        listEl.appendChild(retry);
      }
      retry.removeAttribute("aria-disabled");
      retry.textContent = tr("Повторить загрузку","Retry","重试");
      finishFocus(retry);
    });
  }
  loadBank();
})();
