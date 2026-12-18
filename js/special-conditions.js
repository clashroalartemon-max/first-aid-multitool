(function(){ "use strict";
  var root=document.getElementById("special-tracks");
  function loadJson(path){
    return fetch(path,{cache:"no-store"}).then(function(response){
      if(!response.ok) throw Error("Не удалось загрузить "+path);
      return response.json();
    });
  }
  Promise.all([
    loadJson("data/special-conditions.json"),
    loadJson("data/international-sources.json")
  ]).then(function(data){
    var tracks=data[0].tracks||[];
    var sources=data[1].sources||[];
    var byId={};
    sources.forEach(function(source){byId[source.id]=source;});
    root.innerHTML=tracks.map(function(track){
      var sourceLinks=(track.sources||[]).map(function(id){
        var source=byId[id];
        if(!source) return '<li><span>Источник не найден: '+PP.escapeHtml(id)+'</span></li>';
        var href=String(source.url||"");
        var link=href.indexOf("https://")===0
          ? '<a href="'+PP.escapeHtml(href)+'" target="_blank" rel="noopener noreferrer">'+PP.escapeHtml(source.title)+'</a>'
          : PP.escapeHtml(source.title);
        return '<li>'+link+' <span class="knowledge-meta">— '+PP.escapeHtml(source.organization||"")+' · '+PP.escapeHtml(source.date||"")+'</span></li>';
      }).join("");
      return '<article class="knowledge-card"><p class="pp-kicker">Отдельное направление</p><h2>'+PP.escapeHtml(track.title)+'</h2><p>'+PP.escapeHtml(track.description)+'</p><p class="knowledge-meta"><strong>Аудитория:</strong> '+PP.escapeHtml(track.audience)+'</p><h3>Темы библиотеки</h3><ul>'+track.topics.map(function(topic){return '<li>'+PP.escapeHtml(topic)+'</li>';}).join('')+'</ul><h3>Источники и первоисточники</h3><ul>'+sourceLinks+'</ul></article>';
    }).join("");
  }).catch(function(error){PP.renderError(root,error);});
})();