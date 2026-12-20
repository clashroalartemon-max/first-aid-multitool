(function(){ "use strict";
  var cats=document.getElementById("international-categories");
  var root=document.getElementById("international-sources");
  var lang=PP.getLang();
  var pageTitles={ru:"Международные источники",en:"International sources",zh:"国际资料来源"};
  document.documentElement.lang=lang;
  document.title=pageTitles[lang]||pageTitles.ru;
  var tabs=document.querySelector(".knowledge-tabs");
  var tabLabels={ru:"Разделы базы знаний",en:"Knowledge base sections",zh:"知识库分区"};
  if(tabs) tabs.setAttribute("aria-label",tabLabels[lang]||tabLabels.ru);
  var labels={
    ru:{organization:"Организация",region:"Регион",audience:"Целевая аудитория",edition:"Редакция/статус",open:"Открыть первоисточник"},
    en:{organization:"Organization",region:"Region",audience:"Intended audience",edition:"Edition/status",open:"Open primary source"},
    zh:{organization:"机构",region:"地区",audience:"目标读者",edition:"版本／状态",open:"打开原始来源"}
  };
  var t=labels[lang]||labels.ru;
  PP.loadJson("data/international-sources.json").then(function(d){
    cats.innerHTML=d.categories.map(function(c){
      return '<article class="knowledge-card"><h2>'+PP.escapeHtml(c.title)+'</h2><p>'+PP.escapeHtml(c.description)+'</p></article>';
    }).join("");
    root.innerHTML=d.sources.map(function(s){
      var category=d.categories.filter(function(c){return c.id===s.category;})[0];
      return '<article id="source-'+PP.escapeHtml(s.id)+'" class="knowledge-card"><p class="pp-kicker">'+PP.escapeHtml(category?category.title:"")+'</p><h2>'+PP.escapeHtml(s.title)+'</h2>'+
        '<p class="knowledge-meta"><strong>'+PP.escapeHtml(t.organization)+':</strong> '+PP.escapeHtml(s.organization)+' · <strong>'+PP.escapeHtml(t.region)+':</strong> '+PP.escapeHtml(s.region)+'</p>'+
        '<p>'+PP.escapeHtml(s.scope)+'</p><p class="knowledge-meta"><strong>'+PP.escapeHtml(t.audience)+':</strong> '+PP.escapeHtml(s.audience)+'</p>'+
        '<p class="knowledge-meta"><strong>'+PP.escapeHtml(t.edition)+':</strong> '+PP.escapeHtml(s.date)+' — '+PP.escapeHtml(s.status)+'</p>'+
        (/^https:\/\//.test(s.url) ? '<p><a href="'+PP.escapeHtml(s.url)+'" target="_blank" rel="noopener noreferrer">'+PP.escapeHtml(t.open)+'</a></p>' : '')+
        '<p class="knowledge-meta">'+PP.escapeHtml(s.notes)+'</p></article>';
    }).join("");
    const target = document.getElementById(location.hash.slice(1));
    if (target && root.contains(target)) {
      target.tabIndex = -1;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"start",behavior:"instant"});
    }
  }).catch(function(e){PP.renderError(root,e);});
})();