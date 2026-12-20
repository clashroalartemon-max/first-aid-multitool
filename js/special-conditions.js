(function(){ "use strict";
  var root=document.getElementById("special-tracks");
  var lang=PP.getLang();
  var pageTitles={ru:"Первая помощь в особых условиях",en:"First aid in special conditions",zh:"特殊环境下的急救"};
  document.documentElement.lang=lang;
  document.title=pageTitles[lang]||pageTitles.ru;
  var tabs=document.querySelector(".knowledge-tabs");
  var tabLabels={ru:"Разделы базы знаний",en:"Knowledge base sections",zh:"知识库分区"};
  if(tabs) tabs.setAttribute("aria-label",tabLabels[lang]||tabLabels.ru);
  var labels={
    ru:{track:"Отдельное направление",audience:"Аудитория",topics:"Темы библиотеки",sources:"Источники и первоисточники",missing:"Источник не найден"},
    en:{track:"Separate knowledge track",audience:"Intended audience",topics:"Library topics",sources:"Sources and primary references",missing:"Source not found"},
    zh:{track:"独立专题",audience:"目标读者",topics:"资料库主题",sources:"来源与原始资料",missing:"未找到来源"}
  };
  var t=labels[lang]||labels.ru;
  Promise.all([PP.loadJson("data/special-conditions.json"),PP.loadJson("data/international-sources.json")]).then(function(data){
    var tracks=data[0].tracks||[], sources=data[1].sources||[], byId={};
    sources.forEach(function(source){byId[source.id]=source;});
    root.innerHTML=tracks.map(function(track){
      var sourceLinks=(track.sources||[]).map(function(id){
        var source=byId[id];
        if(!source) return '<li><span>'+PP.escapeHtml(t.missing)+': '+PP.escapeHtml(id)+'</span></li>';
        var href=String(source.url||"");
        var link=href.indexOf("https://")===0
          ? '<a href="'+PP.escapeHtml(href)+'" target="_blank" rel="noopener noreferrer">'+PP.escapeHtml(source.title)+'</a>'
          : PP.escapeHtml(source.title);
        return '<li>'+link+' <span class="knowledge-meta">— '+PP.escapeHtml(source.organization||"")+' · '+PP.escapeHtml(source.date||"")+'</span></li>';
      }).join("");
      return '<article id="track-'+PP.escapeHtml(track.id)+'" class="knowledge-card"><p class="pp-kicker">'+PP.escapeHtml(t.track)+'</p><h2>'+PP.escapeHtml(track.title)+'</h2>'+
        '<p>'+PP.escapeHtml(track.description)+'</p><p class="knowledge-meta"><strong>'+PP.escapeHtml(t.audience)+':</strong> '+PP.escapeHtml(track.audience)+'</p>'+
        '<h3>'+PP.escapeHtml(t.topics)+'</h3><ul>'+track.topics.map(function(topic){return '<li>'+PP.escapeHtml(topic)+'</li>';}).join("")+
        '</ul><h3>'+PP.escapeHtml(t.sources)+'</h3><ul>'+sourceLinks+'</ul></article>';
    }).join("");
    const target = document.getElementById(location.hash.slice(1));
    if (target && root.contains(target)) {
      target.tabIndex = -1;
      target.focus({preventScroll:true});
      target.scrollIntoView({block:"start",behavior:"instant"});
    }
  }).catch(function(error){PP.renderError(root,error);});
})();