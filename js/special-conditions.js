(function(){ "use strict";
  var root=document.getElementById("special-tracks");
  var pageTitles={ru:"Первая помощь в особых условиях",en:"First aid in special conditions",zh:"特殊环境下的急救"};
  var labels={
    ru:{track:"Отдельное направление",audience:"Аудитория",topics:"Темы библиотеки",sources:"Источники и первоисточники",missing:"Источник не найден"},
    en:{track:"Separate knowledge track",audience:"Intended audience",topics:"Library topics",sources:"Sources and primary references",missing:"Source not found"},
    zh:{track:"独立专题",audience:"目标读者",topics:"资料库主题",sources:"来源与原始资料",missing:"未找到来源"}
  };
  PP_KNOWLEDGE_LOCALE.mount({
    output:root, titles:pageTitles,
    prepare:function(lang){
      return Promise.all([PP.loadKnowledgeJson("data/special-conditions.json",lang),PP.loadKnowledgeJson("data/international-sources.json",lang)]).then(function(data){
        var t=labels[lang];
        var tracks=data[0].tracks||[], sources=data[1].sources||[], byId={};
        sources.forEach(function(source){byId[source.id]=source;});
        var outputHtml=tracks.map(function(track){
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
        return {output:outputHtml};
      });
    },
    render:function(snapshot,initial){
      PP_KNOWLEDGE_LOCALE.replaceCards(root,snapshot.output,initial);
    }
  });
})();
