/* Единый каталог знаний: связывает существующие материалы и показывает открытые пункты экспертной проверки. */
(function () {
  "use strict";
  // Explicit study-topic crosswalk. It only groups records already published
  // in method-index.json and the scenario bank; it is not a decision tree or
  // a clinical recommendation. Stable IDs are shared by all three languages.
  var atlasCrosswalk = Object.freeze({
    pravo:["m01"], safety:["m02"], call:["m14"], bleed:["m03"],
    cpr:["m04","m05","m06"], choke:["m07"], trauma:["m11"],
    burn:["m08","m09"], poison:["m10"], water:["m12","m13"]
  });
  function buildAtlasModel(methods,glossary,bank) {
    function uniqueById(items,pattern) {
      var byId = new Map(), duplicated = new Set();
      (Array.isArray(items) ? items : []).forEach(function(item){
        if(!item || typeof item.id!=="string" || !pattern.test(item.id)) return;
        if(byId.has(item.id)) duplicated.add(item.id);
        else byId.set(item.id,item);
      });
      duplicated.forEach(function(id){byId.delete(id);});
      return byId;
    }
    var methodById=uniqueById(methods,/^m\d{2}$/);
    var termById=uniqueById(glossary,/^[a-z0-9-]{1,80}$/);
    var cases=uniqueById(bank.items,/^(?:[sr]\d{3}|k\d{2})$/);
    var topics=uniqueById(bank.topics,/^[a-z]+$/);
    var model=[];
    topics.forEach(function(topic,id){
      if(!Object.hasOwnProperty.call(atlasCrosswalk,id) || typeof topic.title!=="string" || !topic.title.trim()) return;
      var articles=atlasCrosswalk[id].map(function(methodId){return methodById.get(methodId);}).filter(function(item){
        return item && typeof item.title==="string" && item.title.trim() &&
          typeof item.file==="string" && new RegExp("^data/method/"+item.id+"-[a-z0-9-]+\\.json$").test(item.file);
      });
      var accepted = new Set(articles.map(function(item){return "method.html#"+item.id;}));
      accepted.add("scenarios.html?topic="+id);
      var terms=Array.from(termById.values()).filter(function(term){
        return typeof term.term==="string" && term.term.trim() && Array.isArray(term.links) &&
          term.links.some(function(link){return link && accepted.has(link.href);});
      });
      var allCases=Array.from(cases.values()).filter(function(item){
        return item.topic===id && typeof item.title==="string" && item.title.trim();
      });
      var examples=allCases.filter(function(item){return /^s\d{3}$/.test(item.id);}).concat(
        allCases.filter(function(item){return !/^s\d{3}$/.test(item.id);})
      ).slice(0,3);
      model.push({id:id,title:topic.title,articles:articles,terms:terms,examples:examples,count:allCases.length});
    });
    return model;
  }
  function sourceHrefAllowed(href) {
    if(typeof href!=="string" || href.length>2048 || /[\s\\]/.test(href)) return false;
    if(/^(?:npa|alg)\.html#[a-z0-9./-]+$/i.test(href)) return true;
    if(!href.startsWith("https://")) return false;
    try {
      var url=new URL(href);
      return url.protocol==="https:" && !!url.hostname && !url.username && !url.password;
    } catch(e) {return false;}
  }
  // Tests exercise the same pure grouping and URL guards as the browser.
  if(typeof module==="object" && module.exports && typeof document==="undefined") {
    module.exports={buildAtlasModel:buildAtlasModel,sourceHrefAllowed:sourceHrefAllowed};
    return;
  }
  var root = document.getElementById("reference-catalog");
  var search = document.getElementById("reference-search");
  var typeSelect = document.getElementById("reference-type");
  var status = document.getElementById("reference-status");
  var reviewRoot = document.getElementById("reference-review");
  var versionRoot = document.getElementById("reference-version");
  var records = [];
  var atlasModel = [];
  // Reserve the thematic grid in the initial HTML. Rendering late data must
  // not shift all controls/results underneath. Embedded Android stays unchanged.
  var atlasSection = document.getElementById("reference-atlas");
  var atlasStatus = document.getElementById("reference-atlas-status");
  var atlasTopics = document.getElementById("reference-atlas-topics");
  var atlasEmbedded = !!window.PP_EMBEDDED || location.pathname.startsWith("/assets/www/");
  if(atlasSection && atlasEmbedded)atlasSection.hidden=true;
  if(atlasStatus && !atlasEmbedded)atlasStatus.textContent=label("Загрузка тем атласа…","Loading atlas topics…","正在加载图册主题…");
  var catalogReady = false;
  var catalogLoading = false;
  var retryButton = null;
  var atlasRetryButton = null;
  // Late catalogue data may fulfill the initial deep link only while the
  // visitor has not started navigating. Native input, unlike a scroll event,
  // distinguishes deliberate interaction from the browser's fragment scroll.
  var atlasInitialAnchor = !atlasEmbedded && location.hash === "#reference-atlas";
  var atlasInteractionEvents = ["pointerdown", "touchstart", "wheel", "keydown"];
  function clearAtlasInitialAnchor() {
    atlasInitialAnchor = false;
    atlasInteractionEvents.forEach(function(type){window.removeEventListener(type, cancelAtlasInitialAnchor, true);});
  }
  function cancelAtlasInitialAnchor(event) {
    if (event.isTrusted) clearAtlasInitialAnchor();
  }
  if (atlasInitialAnchor) atlasInteractionEvents.forEach(function(type){window.addEventListener(type, cancelAtlasInitialAnchor, {capture:true, passive:true});});
  var metadataState = null; // Only the web path uses paired release/register evidence.
  var studyReturn = document.getElementById("reference-study-return");
  if (studyReturn && PP.query("study") === "1") studyReturn.hidden = false;
  var query = "";
  var type = "all";

  function esc(value) { return PP.escapeHtml(value == null ? "" : value); }
  function norm(value) { return PP.normalizeText(value); }
  function label(ru, en, zh) {
    var lang = PP.getLang();
    return lang === "en" ? en : lang === "zh" ? zh : ru;
  }

  function renderVersion(release) {
    if (!versionRoot) return;
    if (!release || !release.content_release) {
      versionRoot.innerHTML = '<p role="status"><strong>' + esc(label("Версия справочника недоступна.", "Reference version unavailable.", "无法获取参考资料版本。")) +
        '</strong> ' + esc(label("Статус медицинской проверки нельзя считать подтверждённым.", "The medical review status cannot be treated as confirmed.", "医学审核状态未经确认。")) + '</p>';
      return;
    }
    var statusLabel = metadataState && metadataState !== "matched"
      ? label("Статус экспертной проверки не подтверждён: выпуск и реестр не удалось согласовать.", "Expert review status is unconfirmed: the release and register could not be reconciled.", "专家审核状态未经确认：版本与登记表无法核对。")
      : release.review_status === "expert_review_required"
      ? label("Требуется экспертная проверка", "Expert review required", "需要专家审核")
      : release.review_status === "expert_review_confirmed"
      ? (metadataState === "matched"
        ? label("В записи выпуска указана подтверждённая экспертиза; это отображение сведений реестра, а не новая независимая оценка.", "The release record declares a confirmed review; this displays recorded information, not a new independent assessment.", "版本记录标明审核已确认；这里仅显示记录信息，并非新的独立评估。")
        : label("Профильная экспертиза содержания подтверждена. Учебные формулировки сохранены.", "Subject-matter review of the content is confirmed. Teaching wording is unchanged.", "内容已通过专业审核确认。教学表述未作改动。"))
      : label("Статус проверки указан в реестре", "See the register for the review status", "审核状态见登记表");
    versionRoot.innerHTML = '<p class="pp-kicker">' + esc(label("Выпуск справочника", "Reference release", "参考资料版本")) +
      '</p><p><strong>' + esc(release.content_release) + '</strong> · ' + esc(label("опубликован", "published", "发布日期")) + ' ' + esc(release.published_on) +
      '</p><p>' + esc(statusLabel) + '</p><p><a href="docs/medical-content-versioning.md">' +
      esc(label("Правила версионирования", "Versioning rules", "版本管理规则")) + '</a></p>';
    if (Array.isArray(release.changelog) && release.changelog.length) {
      versionRoot.innerHTML += '<details><summary>' +
        esc(label("История выпусков", "Release history", "版本历史")) + '</summary><p>' +
        esc(label("Записи из реестра выпусков на русском. Это журнал изменений, а не архив медицинских инструкций.", "Entries from the Russian-language release register. This is a changelog, not an archive of medical instructions.", "俄语版本登记记录。这是变更日志，而不是医学指导存档。")) +
        '</p><ul>' + release.changelog.map(function (entry) {
          return '<li><strong>' + esc(entry.release) + ' · ' + esc(entry.date) + '</strong> — <span lang="ru" translate="no">' + esc(entry.summary) + '</span></li>';
        }).join("") + '</ul></details>';
      if(metadataState && typeof versionRoot.querySelector === "function" && validReviewRelease(release)) {
        versionRoot.innerHTML += '<details><summary>' +
          esc(label("Сверить версию из отчёта", "Check a release ID from a report", "核对报告中的版本号")) +
          '</summary><p>' + esc(label("Сопоставляется только записанный номер выпуска. Исторический текст не восстанавливается.",
          "Only the recorded release ID is matched. Historical text is not restored.",
          "仅匹配登记的版本号，不恢复历史正文。")) + '</p><div class="pp-field"><label for="ref-release-id">' +
          esc(label("Номер выпуска","Release ID","版本号")) +
          '</label><input id="ref-release-id" type="text" inputmode="decimal" maxlength="24" autocomplete="off"></div><button id="ref-release-find" type="button" class="btn secondary" style="min-height:44px">' +
          esc(label("Сверить", "Check", "核对")) + '</button><p id="ref-release-result" role="status" aria-live="polite"></p></details>';
        var input=versionRoot.querySelector("#ref-release-id"), trigger=versionRoot.querySelector("#ref-release-find"), out=versionRoot.querySelector("#ref-release-result");
        if(input&&trigger&&out) {
          input.placeholder=release.content_release;
          function match(){
            var match=findHistory(release,input.value.trim());
            if(!match){out.textContent=label("Нет записи с таким точным номером. Не подставляйте текущую редакцию вместо исторической.", "No entry with that exact ID. Do not substitute current text for historical text.", "没有完全匹配的版本号记录。请勿用当前正文替代历史正文。");return;}
            out.replaceChildren();
            var intro=document.createElement("span");
            intro.textContent=match.entry.release+" · "+match.entry.date+" · "+(match.current?
                label("Номер текущего выпуска; содержание отчёта не проверено. ","Current release ID; report content not checked. ","当前版本号；报告内容未经核对。"):
                label("Только запись истории; текст этой редакции недоступен. ","Changelog entry only; text of that edition unavailable. ","仅有变更记录；此版本正文不可用。"));
            var recorded=document.createElement("span");
            recorded.lang="ru";recorded.setAttribute("translate","no");recorded.textContent=match.entry.summary;
            out.appendChild(intro);out.appendChild(recorded);
          }
          input.addEventListener("input",function(){out.textContent="";});
          input.addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();match();}});
          trigger.addEventListener("click",match);
        }
      }
    }
  }

  function renderReview(registry, methods) {
    if (!reviewRoot) return;
    if (!registry || !Array.isArray(registry.findings)) {
      reviewRoot.innerHTML = '<div class="notice" role="note"><p><strong>' +
        esc(label("Статус экспертной проверки не удалось загрузить.", "Could not load the expert review status.", "无法加载专家审核状态。")) +
        '</strong></p><p>' + esc(label("До восстановления реестра не считайте медицинские материалы полностью проверенными. Откройте первоисточники и методические разделы перед использованием.",
          "Until the register is available again, do not treat the medical materials as fully reviewed. Consult the primary sources and teaching materials before use.",
          "登记表恢复之前，请勿将医学材料视为已完成审核。使用前请查阅原始资料及教学材料。")) + '</p></div>';
      return;
    }
    var sources = Object.create(null);
    (registry.sources || []).forEach(function (source) { sources[source.id] = source; });
    var pending = registry.findings.filter(function (finding) { return finding.status === "review_required"; });
    var heading = '<section class="pp-card" style="margin:18px 0;padding:18px" aria-labelledby="reference-review-title">' +
      '<h2 id="reference-review-title">' + esc(label("Экспертная проверка материалов", "Expert review of materials", "材料专家审核")) + '</h2>' +
      '<p>' + esc(registry.scope || label("Реестр редакционных замечаний не является клинической валидацией или юридическим заключением.",
        "The editorial review register does not constitute clinical validation or a legal opinion.", "编辑审核登记表不构成临床验证或法律意见。")) + '</p>' +
      '<p class="pp-level">' + esc(label("Дата реестра:", "Register date:", "登记表日期：")) + ' ' + esc(registry.checked_on || label("не указана", "not specified", "未注明")) +
      ' · ' + esc(label("Открытых вопросов:", "Open issues:", "待审事项：")) + ' ' + pending.length + '</p>';
    if (!pending.length) {
      reviewRoot.innerHTML = heading + '<p>' + esc(label("В реестре нет пунктов со статусом «ожидает проверки». Это не заменяет независимую клиническую и юридическую экспертизу.",
        "No entries in the register are marked as awaiting review. This does not replace independent clinical or legal review.",
        "登记表中没有标记为待审的事项。这不能替代独立的临床或法律审核。")) + '</p></section>';
      return;
    }
    var cards = pending.map(function (finding) {
      var priority = finding.priority === "critical" ? label("Критический приоритет", "Critical priority", "最高优先级") :
        finding.priority === "high" ? label("Высокий приоритет", "High priority", "高优先级") : label("Требует внимания", "Needs attention", "需要关注");
      var methodLinks = (finding.paths || []).map(function (path) {
        var entry = methods.filter(function (item) { return item.file === path; })[0];
        return entry ? '<a href="method.html#' + esc(entry.id) + '">' + esc(entry.title) + '</a>' : "";
      }).filter(Boolean);
      var sourceLinks = (finding.sources || []).map(function (id) {
        var source = sources[id];
        return source ? '<a href="' + esc(source.url) + '">' + esc(source.title) + '</a>' : "";
      }).filter(Boolean);
      return '<article class="pp-term"><p class="pp-kicker">' + esc(priority) + ' · ' +
        esc(label("Ожидает экспертной проверки", "Awaiting expert review", "等待专家审核")) + '</p>' +
        '<h3>' + esc(finding.title) + '</h3><p>' + esc(finding.id) + ' · ' +
        esc(label("Практические указания по этому вопросу проходят экспертную проверку.", "Practical guidance on this issue is undergoing expert review.", "该事项的实践指导正在接受专家审核。")) + '</p>' +
        (finding.required_action ? '<p><strong>' + esc(label("Что требуется:", "What is needed:", "待办事项：")) + '</strong> ' + esc(finding.required_action) + '</p>' : '') +
        (methodLinks.length ? '<p><strong>' + esc(label("Связанные материалы:", "Related materials:", "相关材料：")) + '</strong> ' + methodLinks.join(" · ") + '</p>' : '') +
        (sourceLinks.length ? '<p><strong>' + esc(label("Источники для сверки:", "Sources for verification:", "核查来源：")) + '</strong> ' + sourceLinks.join(" · ") + '</p>' : '') +
        '</article>';
    }).join("");
    reviewRoot.innerHTML = heading + '<div class="pp-grid pp-grid-terms">' + cards + '</div></section>';
  }

  // Search ranks only existing catalogue text and labelled aliases, never diagnoses.
  function words(value) {
    return norm(value).replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(/\s+/).filter(Boolean);
  }
  function text(value) { return words(value).join(" "); }
  function tokenMatch(token, word) {
    return token === word || (token.length >= 4 && word.length >= 4 &&
      (word.startsWith(token) || token.startsWith(word)));
  }
  function near(a, b) {
    if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length === b.length) {
        if (a[i] === b[j+1] && a[i+1] === b[j]) { i += 2; j += 2; }
        else { i++; j++; }
      } else if (a.length > b.length) i++;
      else j++;
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
  }
  function compileRankQuery(raw) {
    if (!raw) return { empty: true };
    var q = text(raw);
    return { q: q, chinese: /[\u3400-\u9fff]/.test(q), terms: words(q).filter(function (v) {
      return !["как","что","это","если","при","для","где","найти","the","a","to","of","for","how"].includes(v);
    }) };
  }
  // The catalogue creates new records on each successful load. Lazily retain
  // only deterministic lexemes derived from those records, not query/results
  // or user data. Ranking, original card text and stable ordering are unchanged.
  var rankLexemes = new WeakMap();
  function lexemes(item) {
    var cached=rankLexemes.get(item);
    if (!cached) {
      cached={ titles: [text(item.title)].concat((item.aliases || []).map(text)) };
      rankLexemes.set(item,cached);
    }
    return cached;
  }
  function ranked(item, compiled) {
    if (compiled.empty) return 1;
    var q=compiled.q;
    if (!q) return 0;
    var cached=lexemes(item), titles=cached.titles;
    if (titles.includes(q)) return 120;
    if (titles.some(function (v) { return (" " + v + " ").includes(" " + q + " "); })) return 100;
    var ts=compiled.terms;
    if (!ts.length) return 0;
    if (!cached.strong) {
      cached.strong=words(titles.join(" "));
      cached.body=words(item.description);
      cached.all=cached.strong.concat(cached.body);
      cached.bodyText=cached.body.join(" ");
    }
    var strong=cached.strong;
    // Exact local vocabulary is also searchable when the prose is incidental.
    if (ts.every(function (t) { return strong.some(function (w) { return tokenMatch(t,w); }); })) return 80;
    if (ts.every(function (t) { return cached.all.some(function (w) { return tokenMatch(t,w); }); })) return 40;
    // Chinese is often written without word spaces: only literal substring matches.
    if (compiled.chinese) {
      if (titles.some(function (v) { return v.includes(q); })) return 100;
      if (cached.bodyText.includes(q)) return 40;
    }
    if (ts.length === 1 && strong.some(function (w) { return near(ts[0],w); })) return 20;
    return 0;
  }
  function makeCard(item) {
    var meta = item.type === "condition" ? label("Учебная тема", "Learning topic", "学习主题") : item.type === "term" ? label("Термин", "Term", "术语") : label("Практические ситуации", "Practice scenarios", "实践情景");
    return '<article class="pp-term"><p class="pp-kicker">' + esc(meta) + '</p><h3><a href="' + esc(item.href) + '">' + esc(item.title) + '</a></h3><p>' + esc(item.description) + '</p>' +
      (item.source ? '<p class="pp-level">' + esc(label("Источник:", "Source:", "来源：")) + ' ' + esc(item.source) + '</p>' : '') +
      '<a href="' + esc(item.href) + '">' + esc(item.type === "scenario" ? label("Открыть ситуации →", "Open scenarios →", "打开情景 →") : label("Открыть материал →", "Open material →", "打开资料 →")) + '</a></article>';
  }

  function render() {
    // Search input and type changes must not replace the loading or load-error state.
    if (!catalogReady) return;
    var compiled=compileRankQuery(query);
    var filtered = records.filter(function (item) {
      return type === "all" || item.type === type;
    }).map(function (item) { return {item: item, score: ranked(item, compiled)}; })
      .filter(function (entry) { return entry.score > 0; })
      .sort(function (a,b) { return b.score-a.score; });
    if (query.trim()) {
      root.innerHTML = filtered.length ? '<section class="pp-card" style="margin:14px 0;padding:18px"><h2>' +
        esc(label("Результаты поиска", "Search results", "搜索结果")) + '</h2><p>' +
        esc(label("Совпадения по названиям и существующим определениям; не медицинская оценка.", "Matches in existing titles and definitions; not a medical assessment.", "根据现有标题和定义匹配，并非医学评估。")) +
        '</p><div class="pp-grid pp-grid-terms">' + filtered.map(function (entry) { return makeCard(entry.item); }).join("") + '</div></section>' :
        '<div class="notice"><p>' + esc(label("По запросу ничего не найдено. Попробуйте другое название или выберите «Все материалы».", "No materials match your search. Try another name or select “All materials”.", "未找到匹配的资料。请尝试其他名称，或选择“全部资料”。")) + '</p></div>';
      updateCount(filtered.length);
      return;
    }
    filtered = filtered.map(function (entry) { return entry.item; });
    var groups = [];
    filtered.forEach(function (item) {
      var name = item.group || (item.type === "condition" ? "Учебные темы" : item.type === "term" ? "Терминология" : "Практические ситуации");
      var group = groups.filter(function (g) { return g.name === name; })[0];
      if (!group) { group = { name: name, items: [] }; groups.push(group); }
      group.items.push(item);
    });
    root.innerHTML = groups.length ? groups.map(function (group) {
      return '<section class="pp-card" style="margin:14px 0;padding:18px"><h2>' + esc(group.name) + '</h2><div class="pp-grid pp-grid-terms">' +
        group.items.map(makeCard).join("") + '</div></section>';
    }).join("") : '<div class="notice"><p>' + esc(label(
      "По запросу ничего не найдено. Попробуйте другое название или выберите «Все материалы».",
      "No materials match your search. Try another name or select “All materials”.",
      "未找到匹配的资料。请尝试其他名称，或选择“全部资料”。")) + '</p></div>';
    updateCount(filtered.length);
  }
  function updateCount(count) {
    status.textContent = label(
      "Найдено материалов: " + count + " из " + records.length,
      "Materials found: " + count + " of " + records.length,
      "找到 " + count + " 项资料（共 " + records.length + " 项）");
  }

  if (search) { search.placeholder = label("Например: кровотечение, СЛР, ожог, потеря сознания", "E.g. bleeding, CPR, burn, loss of consciousness", "例如：出血、心肺复苏、烧伤、意识丧失"); search.maxLength = 120; search.addEventListener("input", function () { query = search.value.slice(0,120); render(); }); }
  if (typeSelect) typeSelect.addEventListener("change", function () { type = typeSelect.value; render(); });

  // Keep the bundled Android view on its existing load-and-reload path.
  if (!window.PP_EMBEDDED && !location.pathname.startsWith("/assets/www/")) {
    retryButton = document.createElement("button");
    retryButton.id = "reference-retry";
    retryButton.type = "button";
    retryButton.className = "btn secondary";
    retryButton.textContent = label("Повторить загрузку", "Retry catalogue load", "重试加载目录");
    retryButton.setAttribute("aria-controls", root.id);
    retryButton.hidden = true;
    status.insertAdjacentElement("afterend", retryButton);
    retryButton.addEventListener("click", function () {
      if (!catalogLoading && !catalogReady) loadCatalog();
    });
  }

  // The release and localized register must agree before the page repeats a
  // review claim. A signed transport is not itself a clinical review decision.
  function validCalendarDate(value) {
    if(typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    var instant=new Date(value+"T00:00:00.000Z");
    return !Number.isNaN(instant.getTime()) && instant.toISOString().slice(0,10)===value;
  }
  function validReleaseId(value) {
    return typeof value === "string" && /^20\d{2}\.(0[1-9]|1[0-2])\.[1-9]\d{0,3}$/.test(value);
  }
  // Release lookup matches a recorded ID exactly. A historical changelog is
  // not a historical snapshot of medical text, and never authorizes one.
  function findHistory(release,id) {
    if(!validReviewRelease(release)||!validReleaseId(id))return null;
    var entry=release.changelog.find(function(e){return e.release===id;});
    if(!entry)return null;
    return {entry:entry,current:id===release.content_release};
  }
  function validReviewRegister(value) {
    if (!value || !validCalendarDate(value.checked_on) ||
        !Array.isArray(value.findings) || !Array.isArray(value.sources)) return false;
    var ids = new Set(), sourceIds = new Set();
    if (!value.sources.every(function(item) {
      if (!item || typeof item.id !== "string" || !item.id || sourceIds.has(item.id) ||
          typeof item.title !== "string" || typeof item.url !== "string") return false;
      sourceIds.add(item.id); return true;
    })) return false;
    return value.findings.every(function(item) {
      if (!item || typeof item.id !== "string" || !item.id || ids.has(item.id) ||
          typeof item.title !== "string" || !["review_required","corrected"].includes(item.status) ||
          (item.paths != null && (!Array.isArray(item.paths) || !item.paths.every(function(path){return typeof path === "string";}))) ||
          (item.sources != null && (!Array.isArray(item.sources) || !item.sources.every(function(id){return typeof id === "string" && sourceIds.has(id);})))) return false;
      ids.add(item.id); return true;
    });
  }
  function validReviewRelease(value) {
    if(!value || !validReleaseId(value.content_release) ||
        !validCalendarDate(value.published_on) ||
        !validCalendarDate(value.medical_review_checked_on) ||
        value.medical_review_register !== "data/medical-review.json" ||
        !["expert_review_required","expert_review_confirmed"].includes(value.review_status) ||
        !Array.isArray(value.changelog) || !value.changelog.length) return false;
    var seen=new Set(), current=false;
    if(!value.changelog.every(function(entry) {
      if(!entry || !validReleaseId(entry.release) || seen.has(entry.release) ||
         !validCalendarDate(entry.date) || entry.date>value.published_on ||
         typeof entry.summary!=="string" || !entry.summary.trim())return false;
      seen.add(entry.release);
      if(entry.release===value.content_release) {
        if(entry.date!==value.published_on)return false;
        current=true;
      }
      return true;
    }))return false;
    return current;
  }
  function reconcileReview(release, registry) {
    if (!validReviewRelease(release) || !validReviewRegister(registry)) return "unavailable";
    if (release.medical_review_checked_on !== registry.checked_on ||
        (release.review_status === "expert_review_confirmed" &&
          registry.findings.some(function(finding){return finding.status === "review_required";}))) return "mismatch";
    return "matched";
  }
  function setupMetadata(initialMethods) {
    var metadataRetry = document.createElement("button");
    metadataRetry.type = "button";
    metadataRetry.id = "reference-metadata-retry";
    metadataRetry.className = "btn secondary";
    metadataRetry.style.minHeight = "44px";
    metadataRetry.textContent = label("Повторить сверку версии и реестра", "Retry release and register check", "重试核对版本与登记表");
    metadataRetry.setAttribute("aria-controls", versionRoot.id + " " + reviewRoot.id);
    metadataRetry.hidden = true;
    versionRoot.insertAdjacentElement("afterend", metadataRetry);
    var generation = 0, active = false;
    function settled(fn) {return Promise.resolve().then(fn).catch(function(){return null;});}
    function load(methods) {
      var turn = ++generation;
      active = true;
      metadataRetry.setAttribute("aria-disabled","true");
      versionRoot.setAttribute("aria-busy","true");
      reviewRoot.setAttribute("aria-busy","true");
      // Never retain a prior positive message while the integrity-backed
      // resources are being re-read.
      versionRoot.textContent = label("Сверка выпуска и реестра…", "Checking release and register…", "正在核对版本和登记表…");
      reviewRoot.textContent = label("Загрузка реестра…", "Loading register…", "正在加载登记表…");
      // common.js memoizes successful JSON loads for the page lifetime. A
      // deliberate metadata retry must validate both current resources, even
      // when only one failed earlier. PP.fetchText still calls PP_TRUST.data
      // with the existing integrity allowlist and no-cache request.
      var lang=PP.getLang();
      var registerPath=(lang==="en" || lang==="zh" ? lang+"/" : "")+"data/medical-review.json";
      var fresh=turn>1;
      function freshJson(path){return PP.fetchText(path).then(function(raw){return JSON.parse(raw);});}
      var reviewPromise = settled(function(){return fresh ? freshJson(registerPath) : PP.loadReferenceJson("data/medical-review.json");});
      var methodItems = [], readyRegistry = null;
      var methodPromise = settled(function(){return methods || PP.loadReferenceJson("data/method-index.json");});
      methodPromise.then(function(methodData) {
        if (generation !== turn) return;
        methodItems = methodData && Array.isArray(methodData.articles) ? methodData.articles.filter(function(item){return item && typeof item.file==="string" && typeof item.id==="string" && typeof item.title==="string";}) : [];
        // Related links are optional. A slow catalogue may not hold review
        // status hostage or replace a link already focused by a user.
        if (readyRegistry && !reviewRoot.contains(document.activeElement)) renderReview(readyRegistry,methodItems);
      });
      var releasePromise = settled(function(){return fresh ? freshJson("data/reference-release.json") : PP.loadReferenceReleaseJson();});
      Promise.all([releasePromise, reviewPromise]).then(function(pair) {
        if (generation !== turn) return;
        var release=pair[0], registry=pair[1];
        metadataState = reconcileReview(release,registry);
        // Keep the release number visible when the release is available, but
        // distinguish unresolved review status from the version itself.
        renderVersion(validReviewRelease(release) ? release : null);
        versionRoot.setAttribute("aria-busy","false");
        readyRegistry = validReviewRegister(registry) ? registry : null;
        renderReview(readyRegistry,methodItems);
        reviewRoot.setAttribute("aria-busy","false");
        active=false;
        metadataRetry.setAttribute("aria-disabled","false");
        if (metadataState==="matched" && document.activeElement===metadataRetry) {
          versionRoot.tabIndex=-1; versionRoot.focus();
        }
        metadataRetry.hidden=metadataState==="matched";
      }).catch(function(){
        if (generation !== turn) return;
        active=false; metadataState="unavailable";
        renderVersion(null); renderReview(null,[]);
        versionRoot.setAttribute("aria-busy","false");
        reviewRoot.setAttribute("aria-busy","false");
        metadataRetry.setAttribute("aria-disabled","false");
        metadataRetry.hidden=false;
      });
    }
    function interrupt(){
      if (!active) return;
      ++generation; active=false; metadataState="unavailable";
      renderVersion(null); renderReview(null,[]);
      versionRoot.setAttribute("aria-busy","false");
      reviewRoot.setAttribute("aria-busy","false");
      metadataRetry.setAttribute("aria-disabled","false");
      metadataRetry.hidden=false;
    }
    window.addEventListener("pagehide",interrupt);
    metadataRetry.addEventListener("click",function(){if(!active)load();});
    load(initialMethods);
  }

  var reviewLoad = retryButton ? null : PP.loadReferenceJson("data/medical-review.json").catch(function () { return null; });
  var initialMethodLoad = PP.loadReferenceJson("data/method-index.json");
  if (retryButton && versionRoot && reviewRoot) {
    setupMetadata(initialMethodLoad);
  } else {
    // Embedded catalogue retains its existing reload-only behavior.
    var versionLoad = PP.loadReferenceReleaseJson().catch(function () { return null; });
    versionLoad.then(function (release) {
      renderVersion(release);
      return (reviewLoad || Promise.resolve(null)).then(function (registry) {
        if (release && registry && versionRoot && release.medical_review_checked_on !== registry.checked_on) {
          versionRoot.innerHTML = '<p role="alert">' + esc(label("Даты выпуска и реестра не согласованы. Статус экспертной проверки не подтверждён.",
            "Release and register dates do not match. Expert review status is not confirmed.", "版本日期和登记表日期不一致。专家审核状态未经确认。")) + '</p>';
        }
      });
    });
  }

  function buildCatalog(data) {
    var methods = data[0].articles || [];
    var glossary = data[1].items || [];
    var bank = PP_ROUTES.expand(data[2],PP.getLang());
    atlasModel=buildAtlasModel(methods,glossary,bank);
    if (!retryButton) renderReview(data[3], methods);
    var nextRecords = [];
    methods.forEach(function (item) {
      nextRecords.push({
        type: "condition", group: item.group || "Учебные темы",
        title: item.title, description: item.lead || "",
        searchText: item.id + " " + item.file,
        href: "method.html#" + encodeURIComponent(item.id)
      });
    });
    glossary.forEach(function (item) {
      nextRecords.push({
        type: "term", group: label("Терминология", "Terminology", "术语"),
        title: item.term, description: item.definition || "",
        id: item.id, aliases: item.aliases || [],
        searchText: (item.aliases || []).join(" ") + " " + (item.source || ""),
        source: item.source || "", href: "glossary.html#g-" + encodeURIComponent(item.id)
      });
    });
    var topicCounts = {};
    (bank.items || []).forEach(function (item) {
      topicCounts[item.topic] = (topicCounts[item.topic] || 0) + 1;
    });
    (bank.topics || []).forEach(function (topic) {
      var count = topicCounts[topic.id] || 0;
      if (!count) return;
      nextRecords.push({
        type: "scenario", group: label("Практические ситуации", "Practice scenarios", "实践情景"),
        title: topic.title,
        description: topic.short + ". " + label("Учебных ситуаций: ", "Learning scenarios: ", "学习情景：") + count + ".",
        searchText: topic.id + " " + topic.short,
        href: "scenarios.html?topic=" + encodeURIComponent(topic.id)
      });
    });
    return nextRecords;
  }

  function setupAtlas() {
    var section=document.getElementById("reference-atlas");
    if (!section || atlasEmbedded) return;
    var buttons=document.getElementById("reference-atlas-topics"),
      output=document.getElementById("reference-atlas-selection"),
      notice=document.getElementById("reference-atlas-status");
    if(!buttons||!output||!notice)return;
    if(!atlasModel.length){
      if(atlasRetryButton && document.activeElement===atlasRetryButton && search)search.focus();
      buttons.replaceChildren();
      buttons.setAttribute("aria-busy","false");
      notice.textContent=label("Темы атласа недоступны. Используйте поиск ниже.","Atlas topics unavailable. Use the search below.","图册主题不可用。请使用下方搜索。");
      return;
    }
    var chosen=null, generation=0;
    function element(tag,content,parent) {
      var node=document.createElement(tag);
      if(content)node.textContent=content;
      if(parent)parent.appendChild(node);
      return node;
    }
    function link(parent,caption,href) {
      var a=element("a",caption,parent); a.href=href;
      a.style.overflowWrap="anywhere";
      a.setAttribute("translate","no");
      return a;
    }
    function heading(name) {return element("h3",name,output);}
    function methodSources(parent,item,turn) {
      var panel=element("details","",parent);
      var summary=element("summary",label("Источники статьи","Article sources","文章来源"),panel);
      panel.dataset.methodSources=item.id;
      var status=element("p","",panel);status.setAttribute("role","status");
      var list=element("ul","",panel);
      var retry=element("button",label("Повторить загрузку","Retry load","重新加载"),panel);
      retry.type="button";retry.className="btn secondary";retry.hidden=true;
      retry.style.minHeight="44px";
      var busy=false, hasLoaded=false, requestId=0;
      function read(){
        if(busy || hasLoaded || turn!==generation)return;
        busy=true;retry.setAttribute("aria-disabled","true");panel.setAttribute("aria-busy","true");
        var request=++requestId;
        list.replaceChildren();
        status.textContent=label("Загрузка ссылок статьи…","Loading article links…","正在加载文章链接…");
        var lang=PP.getLang();
        // Read only existing links from the resolved language asset. Never fall
        // back silently to a different language or show the instructional text.
        var path=(lang==="en"||lang==="zh" ? lang+"/" : "")+item.file;
        Promise.resolve().then(function(){return PP.fetchText(path);}).then(function(raw){
          var article=JSON.parse(raw);
          if(!article || article.id!==item.id || article.title!==item.title || !Array.isArray(article.sources) ||
            !article.sources.every(function(s){return s && typeof s.label==="string" && s.label.trim() && sourceHrefAllowed(s.href);})) {
            throw new Error("Unexpected article or source");
          }
          if(turn!==generation || request!==requestId)return;
          article.sources.forEach(function(s){link(element("li","",list),s.label,s.href);});
          status.textContent=article.sources.length?label(
            "Ссылки из текущей статьи. Наличие ссылки не означает новую экспертную проверку.",
            "Links from the current article. A link does not establish a new expert review.",
            "当前文章中的链接，并不代表新的专家审核。"):
            label("В статье нет отдельных ссылок.","No separate links in this article.","文章未列出单独链接。");
          hasLoaded=true;
          if(document.activeElement===retry)summary.focus();
          retry.hidden=true;
        }).catch(function(){
          if(turn!==generation || request!==requestId)return;
          list.replaceChildren();
          status.textContent=label("Источники не загрузились; сверяйтесь с полной статьёй.",
            "Sources could not be loaded; consult the full article.","无法加载来源；请查阅完整文章。");
          retry.hidden=false;
        }).then(function(){
          if(turn!==generation || request!==requestId)return;
          busy=false;retry.setAttribute("aria-disabled","false");panel.setAttribute("aria-busy","false");
        });
      }
      panel.addEventListener("toggle",function(){
        if(panel.open){read();return;}
        // Never let a response from a collapsed panel reappear on a new request.
        if(busy){requestId++;busy=false;retry.setAttribute("aria-disabled","false");panel.setAttribute("aria-busy","false");
          status.textContent="";retry.hidden=true;}
      });
      retry.addEventListener("click",read);
    }
    function select(topic) {
      chosen=topic.id;var turn=++generation;
      Array.from(buttons.children).forEach(function(b){
        b.setAttribute("aria-pressed",String(b.dataset.topic===chosen));
        b.className=b.dataset.topic===chosen?"btn":"btn secondary";
      });
      output.replaceChildren();
      var title=element("h3",topic.title,output);title.setAttribute("translate","no");
      notice.textContent=topic.title+" · "+label("Учебных ситуаций: ","Learning cases: ","学习情景：")+topic.count;
      // Remember only the public topic identifier in the URL; no searches,
      // progress or personal data. A pasted link reopens the same route.
      try {
        var currentUrl=new URL(location.href);
        currentUrl.searchParams.set("atlas",topic.id);
        history.replaceState(history.state,"",currentUrl.href);
      } catch(e) {}
      link(element("p","",output),label("Постоянная ссылка на тему","Link to this topic","此主题链接"),
        "reference.html?atlas="+topic.id+"#reference-atlas").removeAttribute("translate");
      heading(label("Статьи и их источники","Articles and their sources","文章及其来源"));
      if(!topic.articles.length)element("p",label("Связанные статьи недоступны.","Linked articles unavailable.","相关文章不可用。"),output);
      topic.articles.forEach(function(item){
        var card=element("article","",output);card.className="pp-term";
        var name=element("h4","",card);link(name,item.title,"method.html#"+item.id);
        methodSources(card,item,turn);
      });
      heading(label("Термины со связью из глоссария","Terms linked in the glossary","术语表中的关联术语"));
      if(!topic.terms.length)element("p",label("Прямых ссылок из терминов на этот раздел нет.","No direct links from glossary entries to this topic.","术语条目未直接链接此主题。"),output);
      else {
        var terms=element("ul","",output);
        topic.terms.forEach(function(item){link(element("li","",terms),item.term,"glossary.html#g-"+item.id);});
      }
      heading(label("Учебные ситуации по выбранной теме","Practice cases for the selected topic","所选主题的练习情景"));
      if(!topic.examples.length)element("p",label("Ситуации недоступны.","Cases unavailable.","情景不可用。"),output);
      else {
        var cases=element("ol","",output);
        topic.examples.forEach(function(item){link(element("li","",cases),item.title,"scenarios.html?case="+item.id);});
        var all=link(element("p","",output),label("Все ситуации по теме","All cases for this topic","该主题全部情景")+" ("+topic.count+")","scenarios.html?topic="+topic.id);
        all.className="btn secondary";
        all.style.cssText="max-width:100%;white-space:normal;min-height:44px";
      }
    }
    var nextButtons=document.createDocumentFragment();
    output.replaceChildren();
    atlasModel.forEach(function(topic){
      var btn=element("button",topic.title+" · "+topic.count,nextButtons);
      btn.type="button";btn.className="btn secondary";btn.dataset.topic=topic.id;
      btn.style.cssText="box-sizing:border-box;height:68px;min-height:68px;margin:0;padding:6px 8px;font-size:.95rem;line-height:1.25;white-space:normal;overflow-wrap:anywhere;min-width:0";
      btn.setAttribute("aria-pressed","false");
      btn.setAttribute("aria-controls",output.id);
      btn.setAttribute("translate","no");
      btn.addEventListener("click",function(){if(chosen!==topic.id)select(topic);});
    });
    // Replace placeholders in one paint; the fixed-height grid prevents CLS.
    var returnAtlasFocus=atlasRetryButton && document.activeElement===atlasRetryButton;
    buttons.replaceChildren(nextButtons);
    buttons.setAttribute("aria-busy","false");
    // The route is enabled only after the corresponding signed catalogue loads.
    notice.textContent=label("Выберите тему.","Choose a topic.","请选择主题。");
    section.hidden=false;
    var preset=PP.query("atlas");
    var initial=atlasModel.find(function(topic){return topic.id===preset;});
    var active=document.activeElement;
    var allowInitialAnchor=atlasInitialAnchor && (active===document.body || active===document.documentElement || active===section);
    clearAtlasInitialAnchor();
    if(initial) {
      select(initial);
      if(allowInitialAnchor && location.hash==="#reference-atlas" && !atlasRetryButton) {
        section.tabIndex=-1;
        section.focus({preventScroll:true});
        section.scrollIntoView({block:"start",behavior:"instant"});
      }
    }
    if(returnAtlasFocus) (buttons.querySelector('[aria-pressed="true"]') || buttons.firstElementChild).focus();
  }

  function setupCompare() {
    var panel = document.getElementById("reference-compare");
    if (!panel) return;
    var terms = records.filter(function (item) { return item.type === "term"; });
    var first = panel.querySelector("#compare-first"), second = panel.querySelector("#compare-second");
    var out = panel.querySelector("#compare-results");
    [first,second].forEach(function (select) {
      terms.forEach(function (item,index) { var option = document.createElement("option"); option.value = String(index); option.textContent = item.title; select.appendChild(option); });
    });
    function update() {
      if (first.value === "" || second.value === "") { out.innerHTML = ""; return; }
      if (first.value === second.value) {
        out.textContent = label("Выберите два разных термина.", "Choose two different terms.", "请选择两个不同的术语。"); return;
      }
      var a=terms[Number(first.value)], b=terms[Number(second.value)];
      // Reject malformed/restored select values instead of indexing arbitrary properties.
      if (!/^(0|[1-9]\d*)$/.test(first.value) || !/^(0|[1-9]\d*)$/.test(second.value) || !a || !b || !a.id || a.id===b.id) {
        out.textContent=label("Выберите два существующих разных термина.", "Choose two different existing terms.", "请选择两个不同的现有术语。"); return;
      }
      var bWords=new Set(words(b.description));
      var shared=new Set(words(a.description).filter(function(token){return token.length>=3 && bWords.has(token);}));
      function marked(item){
        // Exact token matches only. Styling is not a clinical classification.
        var body=item.description.split(/([^\p{L}\p{N}]+)/u).map(function(token){
          return shared.has(norm(token)) ? '<mark>' + esc(token) + '</mark>' : esc(token);
        }).join("");
        var card=makeCard(item);
        // Keep the entire original definition; only add markup around tokens.
        return card.replace('<p>' + esc(item.description) + '</p>', function(){return '<p translate="no" data-exact-definition="' + esc(item.id) + '">' + body + '</p>';});
      }
      out.innerHTML = '<p>' + esc(label("Выделены совпадающие слова исходных определений. Неотмеченные слова не обязательно означают различие медицинских признаков.", "Matching words from the source definitions are highlighted. Unmarked words do not necessarily indicate different medical features.", "标出原文定义中相同的词语；未标出词语不一定表示医学特征不同。")) + '</p><div class="pp-grid pp-grid-terms">' + marked(a) + marked(b) + '</div><p>' + esc(label("Самопроверка: найдите в полных определениях одно сходство и одно различие, затем обсудите вывод с преподавателем.", "Self-check: identify one similarity and one difference in the full definitions, then discuss your conclusion with an instructor.", "自检：从完整定义中找出一处相同和一处不同，再与教师讨论结论。")) + '</p>';
    }
    first.addEventListener("change",update); second.addEventListener("change",update);
    panel.hidden = false;
  }

  // Catalogue data are fetched via the existing integrity-checked PP.fetchText.
  // Only fixed glossary paths; never invent or machine-translate missing text.
  function setupParallel() {
    var panel = document.getElementById("reference-parallel");
    if (!panel || window.PP_EMBEDDED || location.pathname.startsWith("/assets/www/")) return;
    var select = panel.querySelector("#parallel-term"), out = panel.querySelector("#parallel-results");
    var terms = records.filter(function (item) { return item.type === "term"; });
    terms.forEach(function (item) {
      var option = document.createElement("option"); option.value = item.id; option.textContent = item.title; select.appendChild(option);
    });
    var seq = 0;
    var retry = document.createElement("button");
    retry.id="parallel-retry"; retry.type="button"; retry.className="btn secondary";
    retry.textContent=label("Повторить загрузку переводов", "Retry translation load", "重试加载译文");
    retry.setAttribute("aria-controls",out.id); retry.hidden=true;
    out.insertAdjacentElement("afterend",retry);
    var interrupted=false, loading=false;
    var languages = [
      {code:"ru", label:"Русский", path:"data/glossary.json"},
      {code:"en", label:"English", path:"en/data/glossary.json"},
      {code:"zh", label:"中文", path:"zh/data/glossary.json"}
    ];
    function load(spec) {
      // Re-read through the existing trust API, including retries. No cross-request
      // catalogue cache means a revoked or unavailable source is not masked.
      return PP.fetchText(spec.path).then(function (raw) {
        var data = JSON.parse(raw);
        if (!data || !Array.isArray(data.items)) throw new Error("Missing terms");
        var ids = new Set();
        if (!data.items.every(function (item) {
          if (!item || typeof item.id!=="string" || !item.id || ids.has(item.id) ||
            typeof item.term!=="string" || typeof item.definition!=="string" ||
            typeof item.source!=="string") return false;
          ids.add(item.id); return true;
        })) throw new Error("Invalid or ambiguous terms");
        return data;
      });
    }
    function renderVariant(spec,id,data) {
      var item = data && data.items.find(function (entry) { return entry.id === id; });
      var html = '<article class="pp-term"><p class="pp-kicker" lang="' + spec.code + '">' + esc(spec.label) + '</p>';
      if (!item) return html + '<p>' + esc(label("Текст недоступен. Повторите выбор после восстановления загрузки.", "Text unavailable. Select again after load is restored.", "文本不可用。恢复加载后请重新选择。")) + '</p></article>';
      return html + '<div lang="' + spec.code + '" data-term-id="' + esc(id) + '" translate="no"><h3>' + esc(item.term) + '</h3><p>' + esc(item.definition) + '</p><p class="pp-level">' +
        esc(item.source) + '</p></div><p class="pp-level">' + esc(label("Дата каталога:", "Catalogue date:", "目录日期：")) + ' ' + esc(data.updated) + '</p></article>';
    }
    function requestTranslations() {
      var id = select.value, turn = ++seq;
      interrupted=false; loading=false;
      var retryFocused=document.activeElement===retry;
      if(!retryFocused) retry.hidden=true;
      retry.setAttribute("aria-disabled","false");
      out.setAttribute("aria-busy","false");
      if (!id) { if(retryFocused)select.focus(); retry.hidden=true; out.innerHTML = ""; return; }
      if (!terms.some(function(item){return item.id===id;})) {
        if(retryFocused)select.focus(); retry.hidden=true;
        out.textContent=label("Неизвестный термин. Выберите его заново.","Unknown term. Select it again.","未知术语，请重新选择。"); return;
      }
      loading=true;
      retry.setAttribute("aria-disabled","true");
      out.setAttribute("aria-busy","true");
      out.textContent = label("Загрузка существующих переводов…", "Loading existing translations…", "正在加载现有译文…");
      Promise.all(languages.map(function (spec) {
        return Promise.resolve().then(function(){return load(spec);}).catch(function () { return null; });
      })).then(function (variants) {
        if (turn !== seq) return;
        // Native details toggle is queued and may be delivered after promises.
        if (!panel.open) { interruptTranslations(); return; }
        loading=false;
        out.setAttribute("aria-busy","false");
        out.innerHTML = '<div class="pp-grid pp-grid-terms">' + variants.map(function (data,i) { return renderVariant(languages[i],id,data); }).join("") + '</div>';
        var incomplete=variants.some(function(data){return !data || !data.items.some(function(item){return item.id===id;});});
        retry.setAttribute("aria-disabled","false");
        if (!incomplete && document.activeElement===retry) select.focus();
        retry.hidden=!incomplete;
      });
    }
    function interruptTranslations(){
      if (!loading) return;
      ++seq; loading=false; interrupted=true;
      retry.setAttribute("aria-disabled","false");
      out.setAttribute("aria-busy","false");
      out.textContent=label("Загрузка остановлена. Повторите её при необходимости.","Load stopped. Retry if needed.","加载已停止，必要时请重试。");
      retry.hidden=!select.value;
    }
    select.addEventListener("change",requestTranslations);
    retry.addEventListener("click",function(){if (!loading) requestTranslations();});
    panel.addEventListener("toggle",function(){if (!panel.open) interruptTranslations();});
    window.addEventListener("pagehide",interruptTranslations);
    window.addEventListener("pageshow",function(){if (interrupted && select.value) retry.hidden=false;});
    panel.hidden = false;
  }

  // Plan II: literal study tools. No medical inference, no remote service,
  // no new clinical claims. Existing integrity-checked catalog is the source.
  function addLearningTools() {
    if (window.PP_EMBEDDED || location.pathname.startsWith("/assets/www/")) return;
    var anchor = document.getElementById("reference-parallel");
    if (!anchor || document.getElementById("reference-learning")) return;
    function element(tag, value, parent) {
      var e = document.createElement(tag);
      if (value) e.textContent = value;
      if (parent) parent.appendChild(e);
      return e;
    }
    function details(parent, id, heading) {
      var section = element("details", "", parent);
      section.id = id;
      section.className = "pp-card";
      section.style.cssText = "margin:18px 0;padding:18px;overflow-wrap:anywhere";
      element("summary", heading, section);
      return section;
    }
    function field(parent, id, title, type) {
      var div = element("div", "", parent); div.className = "pp-field";
      var name = element("label", title, div); name.htmlFor = id;
      var control = element(type, "", div); control.id = id;
      control.style.maxWidth = "100%";
      return control;
    }
    function option(control, key, title) {
      var item = element("option", title, control); item.value = key;
    }
    function button(parent, id, title, fn) {
      var e = element("button", title, parent); e.type = "button";
      e.className = "btn secondary"; e.id = id; e.style.cssText = "min-height:44px;max-width:100%;white-space:normal";
      e.addEventListener("click", fn);
      return e;
    }
    function live(parent, id) {
      var e = element("p", "", parent); e.id = id;
      e.setAttribute("role", "status"); e.setAttribute("aria-live", "polite");
      return e;
    }
    function srcLink(item, parent) {
      var link = element("a", item.title, parent); link.href = item.href;
      link.setAttribute("translate","no");
    }
    var box = document.createElement("section"); box.id = "reference-learning";
    box.setAttribute("translate","no");
    anchor.insertAdjacentElement("afterend", box);
    var reverse = details(box, "reference-reverse", label("Поиск по цели занятия", "Search by learning goal", "按学习目标查找"));
    element("p", label("Выберите раздел, вид материала и знакомые слова. Показаны буквальные совпадения, а не медицинские рекомендации.", "Choose a section, material type and familiar words. Results are literal matches, not medical recommendations.", "选择学习分组、资料类型和熟悉的词语。结果是文字匹配，并非医学建议。"), reverse);
    var goal = field(reverse,"ref-goal",label("Раздел занятия","Learning section","学习分组"),"select");
    option(goal,"",label("Все разделы","All sections","全部分组"));
    var goals = Array.from(new Set(records.map(function (item) {return item.group;}))).sort();
    goals.forEach(function (name) {option(goal,name,name);});
    var material = field(reverse,"ref-context",label("Вид материала","Material type","资料类型"),"select");
    option(material,"",label("Любой","Any","不限"));
    option(material,"condition",label("Методическая статья","Learning article","学习文章"));
    option(material,"term",label("Термин","Term","术语"));
    option(material,"scenario",label("Учебные ситуации","Practice scenarios","学习情景"));
    var keyword = field(reverse,"ref-keyword",label("Предмет или знакомые слова","Object or familiar words","对象或熟悉的词语"),"input");
    keyword.type="search"; keyword.maxLength=120; keyword.autocomplete="off";
    var found = live(reverse,"ref-reverse-status");
    found.tabIndex=-1;
    var result = element("ul","",reverse); result.id="ref-reverse-results";
    var pager=element("div","",reverse);pager.className="pp-actions";
    var reversePage=0;
    var prevPage=button(pager,"ref-reverse-prev",label("Предыдущие 20","Previous 20","前20项"),function(){if(reversePage>0){reversePage--;refreshReverse(true);}});
    var nextPage=button(pager,"ref-reverse-next",label("Следующие 20","Next 20","后20项"),function(){if(!nextPage.disabled){reversePage++;refreshReverse(true);}});
    function refreshReverse(stepping) {
      if(stepping!==true)reversePage=0;
      result.replaceChildren();
      var raw=keyword.value.trim();
      if (!goal.value && !material.value && !raw) {
        found.textContent=label("Выберите хотя бы один фильтр.", "Choose at least one filter.", "请至少选择一项筛选条件。");
        prevPage.disabled=true;nextPage.disabled=true;return;
      }
      var compiled=compileRankQuery(raw);
      var hits=records.filter(function(item){return (!goal.value || item.group===goal.value)&&(!material.value || item.type===material.value);})
        .map(function(item){return {item:item, score:ranked(item,compiled)};})
        .filter(function(hit){return hit.score>0;}).sort(function(a,b){return b.score-a.score;});
      reversePage=Math.min(reversePage,Math.max(0,Math.ceil(hits.length/20)-1));
      var offset=reversePage*20;
      found.textContent=label("Найдено: ","Found: ","找到：")+hits.length+
        (hits.length>20?" · "+label("показано ","showing ","显示 ")+(offset+1)+"–"+Math.min(offset+20,hits.length):"");
      prevPage.disabled=reversePage===0;
      nextPage.disabled=offset+20>=hits.length;
      if(stepping===true)found.focus();
      hits.slice(offset,offset+20).forEach(function(hit){
        var li=element("li","",result); srcLink(hit.item,li);
        var why=[];
        if(goal.value)why.push(label("Раздел: ","Section: ","分组：")+hit.item.group);
        if(material.value)why.push(label("Выбранный вид материала","Selected material type","已选资料类型"));
        if(raw) {
          var fields=[hit.item.title].concat(hit.item.aliases||[],[hit.item.description]);
          var exactFields=fields.filter(function(v){return text(v).includes(compiled.q);});
          var reason=exactFields[0];
          if (reason) why.push(label("Точное совпадение в тексте: ","Exact text match: ","精确文字匹配：")+reason.slice(0,180));
          else why.push(hit.score===20?label("Похожее написание названия; проверьте вручную","Similar title spelling; check manually","标题拼写近似；请人工核对"):label("Совпадение слов в названии/описании; проверьте вручную","Words match in title/description; check manually","标题或描述的词语匹配；请人工核对"));
        }
        element("p",why.join(" · "),li);
      });
    }
    [goal,material].forEach(function(c){c.addEventListener("change",refreshReverse);});
    keyword.addEventListener("input",refreshReverse); refreshReverse();

    var reading=details(box,"reference-reading",label("Одна мысль: буквальное чтение и цитаты", "One thought: literal reading and quotations", "逐段阅读与引文"));
    element("p",label("Карточки содержат точные фрагменты существующего определения. Они не упрощают, не исключают и не добавляют медицинские условия. Полный текст всегда доступен.", "Cards contain exact excerpts from the existing definition. They do not simplify, omit or add medical conditions. Full text remains available.", "卡片仅含现有定义的原文片段，不简化、不省略、不增加医学条件。始终可查阅全文。"),reading);
    var select=field(reading,"ref-reading-term",label("Термин","Term","术语"),"select");
    option(select,"",label("Выберите термин","Choose a term","请选择术语"));
    var terms=records.filter(function(item){return item.type==="term";});
    terms.forEach(function(item){option(select,item.id,item.title);});
    var nav=element("div","",reading); nav.className="pp-actions";
    var itemLink=element("p","",reading);
    var meter=live(reading,"ref-reading-position");
    var card=element("blockquote","",reading); card.id="ref-reading-card"; card.style.whiteSpace="pre-wrap";
    var whole=element("details","",reading);
    element("summary",label("Полное исходное определение и источник","Full original definition and source","完整原文定义与来源"),whole);
    var source=element("p","",whole); source.id="ref-reading-source"; source.style.whiteSpace="pre-wrap";
    var provenance=element("p","",whole); provenance.id="ref-reading-provenance";
    var item=null, parts=[], position=0, speaking=null, speechGen=0;
    function stopAudio() {
      ++speechGen;
      if(speaking && window.speechSynthesis) {try{window.speechSynthesis.cancel();}catch(e){}}
      speaking=null;
    }
    function showPart() {
      stopAudio();
      card.textContent=parts[position]||"";
      meter.textContent=item?String(position+1)+" / "+parts.length:"";
      back.disabled=!item||position===0; next.disabled=!item||position===parts.length-1;
      copy.disabled=!item; play.disabled=!item; pause.disabled=true; resume.disabled=true; stop.disabled=true;
      audioStatus.textContent="";
      // Moving through the source is not a request to replace a quotation.
      // Keep the learner's draft until an explicit selection or term change.
      if(document.activeElement===back && back.disabled && !next.disabled)next.focus();
      else if(document.activeElement===next && next.disabled && !back.disabled)back.focus();
    }
    var back=button(nav,"ref-reading-prev",label("Назад","Previous","上一段"),function(){if(position>0){position--;showPart();}});
    var next=button(nav,"ref-reading-next",label("Далее","Next","下一段"),function(){if(position<parts.length-1){position++;showPart();}});
    var copy=button(nav,"ref-reading-copy",label("Выбрать цитату","Select quotation","选择引文"),function(){quote.value=card.textContent;quote.focus();quote.select();validation.textContent=label("Цитата выделена. При необходимости скопируйте вручную.","Quotation selected. Copy it manually if needed.","已选中引文，可手动复制。");});
    var exercise=element("fieldset","",reading); 
    element("legend",label("Отметьте, что следует из источника (самопроверка)","Mark what follows from the source (self-check)","标出原文所支持内容（自检）"),exercise);
    element("p",label("Запишите утверждение своими словами. Выберите категорию и укажите точную цитату либо причину отсутствия сведений. Оценка смысла только преподавателем; сервис сверяет только буквальную цитату.","Write a claim in your own words. Choose a category and give an exact quotation or explain the absence of information. Only an instructor can assess meaning; this tool only checks literal quotation.","请自行写出陈述，选择类别并填写原文引文，或说明原文缺少该信息的原因。语义仅由教师评估，工具只核对原文字面引文。"),exercise);
    var claim=field(exercise,"ref-claim",label("Утверждение (без персональных данных)","Claim (no personal data)","陈述（勿填个人信息）"),"textarea");
    claim.maxLength=600;claim.rows=2;
    var verdict=field(exercise,"ref-verdict",label("Ваш вывод","Your decision","你的判断"),"select");
    option(verdict,"",label("Не выбрано","Not selected","未选择"));
    option(verdict,"yes",label("Подтверждается текстом","Supported by text","原文支持"));
    option(verdict,"no",label("Противоречит тексту","Contradicted by text","与原文矛盾"));
    option(verdict,"unknown",label("Источник не рассматривает","Not addressed by source","原文未涉及"));
    var quote=field(exercise,"ref-quote",label("Дословная цитата","Exact quotation","原文引文"),"textarea");
    quote.maxLength=12000;quote.rows=3;
    var why=field(exercise,"ref-why",label("Обоснование (не оценивается автоматически)","Reason (not automatically scored)","理由（不自动评分）"),"textarea");
    why.maxLength=600;why.rows=2;
    var validation=live(exercise,"ref-quote-status");
    button(exercise,"ref-quote-check",label("Сверить цитату","Check quotation","核对引文"),function(){
      if(!item||!claim.value.trim()||!["yes","no","unknown"].includes(verdict.value)){validation.textContent=label("Выберите источник, запишите утверждение и категорию.","Choose a source, enter a claim and select a category.","请选择原文、填写陈述并选择类别。");return;}
      var q=quote.value.trim();
      if(verdict.value==="unknown") {
        if(!why.value.trim()) {validation.textContent=label("Обоснуйте отсутствие сведений. Дословная цитата сама по себе этого не доказывает.", "Explain the absence of information. An exact quotation alone cannot establish absence.", "请说明信息缺失的理由；仅凭原文引文不能证明信息缺失。");return;}
        if(q && !item.description.includes(q)){validation.textContent=label("Введённая цитата не найдена дословно. Исправьте или оставьте поле пустым.", "The entered quotation is not verbatim. Correct it or leave it empty.", "引文与原文不完全一致。请更正或留空。");return;}
        validation.textContent=label("Обоснование заполнено; отсутствие сведений должен проверить преподаватель.","Reason entered; absence of information must be assessed by an instructor.","已填写理由；信息缺失需由教师核实。");return;
      }
      if(!q || !item.description.includes(q)){validation.textContent=label("Цитата не найдена дословно. Сверьте полный текст.","Quotation not found verbatim. Check the full text.","未找到完全一致的引文，请核对全文。");return;}
      validation.textContent=label("Цитата найдена дословно. Это не подтверждает правильность вывода.","Quotation found verbatim. This does not confirm the conclusion.","找到完全一致的引文；这不表示结论正确。");
    });
    [claim,verdict,quote,why].forEach(function(c){c.addEventListener("input",function(){validation.textContent="";});});
    var audio=element("fieldset","",reading);
    element("legend",label("Прослушать точный фрагмент (только локальный голос)","Listen to exact excerpt (local voice only)","朗读原文片段（仅本地语音）"),audio);
    element("p",label("После фрагмента чтение останавливается; следующий открывается вручную. Если локальный голос недоступен, используйте полный текст. Озвучка не проходила экспертную проверку.","Reading stops after each excerpt; move on manually. If a local voice is unavailable, use the full text. Speech has not been expert-reviewed.","每段朗读结束后停止，手动进入下一段。如无本地语音，请阅读全文。语音未经专家审核。"),audio);
    var speed=field(audio,"ref-audio-rate",label("Скорость","Speed","语速"),"select");
    ["0.75","1","1.25"].forEach(function(n){option(speed,n,n+"×");});speed.value="1";
    var audioStatus=live(audio,"ref-audio-status");
    function controls(active, paused) {
      pause.disabled=!active||paused;resume.disabled=!active||!paused;stop.disabled=!active;
      // Do not steal focus while reading in another control. If a button
      // itself becomes disabled, move to its visible reachable replacement.
      if(reading.open) {
        var focused=document.activeElement;
        if(!active && [pause,resume,stop].includes(focused))play.focus();
        else if(active && paused && focused===pause)resume.focus();
        else if(active && !paused && focused===resume)pause.focus();
      }
    }
    var play=button(audio,"ref-audio-play",label("Слушать","Listen","朗读"),function(){
      if(!item)return;
      stopAudio();controls(false,false);
      var synth=window.speechSynthesis;
      var lang=PP.getLang();
      var voice=null;
      try {
        if(synth&&typeof synth.getVoices==="function")voice=synth.getVoices().find(function(v){return v.localService===true && typeof v.lang==="string" && v.lang.toLowerCase().split(/[-_]/)[0]===lang;});
      } catch(e) { voice=null; }
      if(!voice || typeof SpeechSynthesisUtterance!=="function"){
        audioStatus.textContent=label("Подходящий локальный голос недоступен. Полный текст выше.","Matching local voice unavailable. Full text above.","没有可用的匹配本地语音。请阅读上方全文。");return;
      }
      var generation=speechGen, utterance=new SpeechSynthesisUtterance(parts[position]);
      speaking=utterance;utterance.voice=voice;utterance.lang=voice.lang;utterance.rate=Number(speed.value);
      function ended(failed){if(generation!==speechGen)return;speaking=null;controls(false,false);
        audioStatus.textContent=failed?label("Чтение недоступно; прочитайте текст.","Speech unavailable; read the text.","语音不可用，请阅读文字。"):label("Пауза перед следующим фрагментом. Сформулируйте мысль своими словами.","Pause before the next excerpt. State the thought in your own words.","下一段前暂停，请用自己的话表达要点。");}
      utterance.onend=function(){ended(false);};utterance.onerror=function(){ended(true);};
      try {
        synth.speak(utterance);
        // Some voice providers report immediate failure synchronously.
        if (speaking===utterance && generation===speechGen) {
          controls(true,false);audioStatus.textContent=label("Чтение…","Reading…","朗读中…");
        }
      } catch(e){ended(true);}
    });
    function speechAction(action, paused) {
      if (!speaking) return;
      var utterance=speaking;
      try {
        window.speechSynthesis[action]();
        if(speaking===utterance) controls(true,paused);
      } catch(e) {
        stopAudio(); controls(false,false);
        audioStatus.textContent=label("Чтение недоступно; прочитайте текст.","Speech unavailable; read the text.","语音不可用，请阅读文字。");
      }
    }
    var pause=button(audio,"ref-audio-pause",label("Пауза","Pause","暂停"),function(){speechAction("pause",true);});
    var resume=button(audio,"ref-audio-resume",label("Продолжить","Resume","继续"),function(){speechAction("resume",false);});
    var stop=button(audio,"ref-audio-stop",label("Остановить","Stop","停止"),function(){stopAudio();controls(false,false);audioStatus.textContent="";});
    function suspendAudio(){stopAudio();controls(false,false);audioStatus.textContent="";}
    window.addEventListener("pagehide",suspendAudio);
    reading.addEventListener("toggle",function(){if(!reading.open) suspendAudio();});
    select.addEventListener("change",function(){
      item=terms.find(function(term){return term.id===select.value;})||null;
      // Preserve every code unit including whitespace and punctuation. Sentence-like
      // split is mechanical, never interpreted as an independent medical instruction.
      parts=item?(item.description.match(/[^。！？.!?]*(?:[。！？.!?]+(?:\s+|$)|$)|[。！？.!?]+(?:\s+|$)/gu)||[]).filter(Boolean):[];
      if(item && parts.join("")!==item.description)parts=[item.description];
      if(item && !parts.length)parts=[item.description];
      position=0;source.textContent=item?item.description:"";provenance.textContent=item?item.source:"";
      itemLink.replaceChildren();if(item)srcLink(item,itemLink);
      claim.value="";why.value="";verdict.value="";quote.value="";validation.textContent="";showPart();
    });
    showPart();
  }

  function showAtlasRetry() {
    if (!atlasRetryButton) {
      atlasRetryButton=document.createElement("button");
      atlasRetryButton.type="button";
      atlasRetryButton.className="btn secondary";
      atlasRetryButton.id="reference-atlas-retry";
      atlasRetryButton.textContent=label("Повторить загрузку атласа","Retry atlas load","重试加载图册");
      atlasRetryButton.setAttribute("aria-controls",atlasTopics.id+" "+root.id);
      atlasRetryButton.setAttribute("aria-describedby",atlasStatus.id);
      atlasRetryButton.addEventListener("click",function(){if(!catalogLoading&&!catalogReady)loadCatalog();});
    }
    if(atlasRetryButton.parentElement!==atlasTopics)atlasTopics.replaceChildren(atlasRetryButton);
  }

  function loadCatalog(methods) {
    catalogLoading = true;
    if (!atlasEmbedded && atlasTopics && atlasStatus) {
      atlasTopics.setAttribute("aria-busy","true");
      if(atlasRetryButton)atlasRetryButton.setAttribute("aria-disabled","true");
      atlasStatus.textContent=label("Загрузка тем атласа…","Loading atlas topics…","正在加载图册主题…");
    }
    if (retryButton) root.setAttribute("aria-busy", "true");
    if (retryButton && !retryButton.hidden) {
      retryButton.setAttribute("aria-disabled", "true");
      status.textContent = label("Повторная загрузка каталога…", "Retrying catalogue load…", "正在重试加载目录…");
    }
    Promise.all([
      methods || PP.loadReferenceJson("data/method-index.json"),
      PP.loadReferenceJson("data/glossary.json"),
      PP.loadReferenceJson("scenarios/bank.json"),
      retryButton ? null : reviewLoad
    ]).then(function (data) {
      records = buildCatalog(data);
      rankLexemes = new WeakMap();
      catalogReady = true;
      render();
      setupCompare();
      setupParallel();
      setupAtlas();
      addLearningTools();
      if (retryButton) {
        if (document.activeElement === retryButton && search) search.focus();
        retryButton.hidden = true;
      }
    }).catch(function (error) {
      catalogReady = false;
      if(!atlasEmbedded && atlasTopics && atlasStatus){
        atlasTopics.setAttribute("aria-busy","false");
        atlasStatus.textContent=label("Темы атласа не загрузились. Повторите загрузку.","Atlas topics could not load. Retry the load.","无法加载图册主题。请重试加载。");
        showAtlasRetry();
      }
      if (!retryButton && reviewRoot) reviewRoot.innerHTML = '<div class="notice" role="note"><p><strong>' +
      esc(label("Не удалось загрузить данные справочника и реестр экспертной проверки.", "Could not load the reference catalogue and expert review register.", "无法加载参考目录和专家审核登记表。")) +
      '</strong></p><p>' + esc(label("Не считайте материалы полностью проверенными до восстановления загрузки.",
        "Do not treat the materials as fully reviewed until they can be loaded again.", "在恢复加载之前，请勿将材料视为已完成审核。")) + '</p></div>';
      PP.renderError(root, error);
      if (retryButton) retryButton.hidden = false;
      status.textContent = label("Не удалось загрузить каталог. Проверьте подключение или повторите попытку.",
        "Could not load the catalogue. Check your connection or try again.", "无法加载目录，请检查网络连接或重试。");
    }).then(function () {
      catalogLoading = false;
      if(atlasRetryButton)atlasRetryButton.removeAttribute("aria-disabled");
      if (retryButton) {
        root.removeAttribute("aria-busy");
        retryButton.removeAttribute("aria-disabled");
      }
    });
  }

  loadCatalog(initialMethodLoad);
})();
