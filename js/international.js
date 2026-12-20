(function(){ "use strict";
  var cats=document.getElementById("international-categories");
  var root=document.getElementById("international-sources");
  var pageTitles={ru:"Международные источники",en:"International sources",zh:"国际资料来源"};
  var labels={
    ru:{organization:"Организация",region:"Регион",audience:"Целевая аудитория",edition:"Редакция/статус",open:"Открыть первоисточник",publication:"Дата выпуска по данным издателя",documentListed:"Дата PDF в карточке издателя",verified:"Дата сверки сведений об источнике"},
    en:{organization:"Organization",region:"Region",audience:"Intended audience",edition:"Edition/status",open:"Open primary source",publication:"Publisher release date",documentListed:"PDF date in the publisher’s listing",verified:"Source details checked on"},
    zh:{organization:"机构",region:"地区",audience:"目标读者",edition:"版本／状态",open:"打开原始来源",publication:"出版机构标注的发布日期",documentListed:"出版机构页面标注的 PDF 日期",verified:"来源信息核对日期"}
  };
  function provenanceHtml(source, t) {
    var p=source.provenance;
    if (!p) return "";
    function line(label, value, kind) {
      if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return "";
      var date=PP.escapeHtml(value);
      return '<p class="knowledge-meta" data-source-date="'+kind+'"><strong>'+PP.escapeHtml(label)+
        ':</strong> <time datetime="'+date+'">'+date+'</time></p>';
    }
    var publicationLabel=p.publicationDateKind === "publisher-release" ? t.publication :
      p.publicationDateKind === "publisher-document-listing" ? t.documentListed : "";
    return (publicationLabel ? line(publicationLabel,p.publicationDate,"publication") : "")+
      line(t.verified,p.verifiedOn,"verified");
  }
  PP_KNOWLEDGE_LOCALE.mount({
    output:root, categories:cats, titles:pageTitles,
    prepare:function(lang){
      return PP.loadKnowledgeJson("data/international-sources.json",lang).then(function(d){
        var t=labels[lang];
        var categoryHtml=d.categories.map(function(c){
          return '<article class="knowledge-card"><h2>'+PP.escapeHtml(c.title)+'</h2><p>'+PP.escapeHtml(c.description)+'</p></article>';
        }).join("");
        var outputHtml=d.sources.map(function(s){
          var category=d.categories.filter(function(c){return c.id===s.category;})[0];
          return '<article id="source-'+PP.escapeHtml(s.id)+'" class="knowledge-card"><p class="pp-kicker">'+PP.escapeHtml(category?category.title:"")+'</p><h2>'+PP.escapeHtml(s.title)+'</h2>'+
            '<p class="knowledge-meta"><strong>'+PP.escapeHtml(t.organization)+':</strong> '+PP.escapeHtml(s.organization)+' · <strong>'+PP.escapeHtml(t.region)+':</strong> '+PP.escapeHtml(s.region)+'</p>'+
            '<p>'+PP.escapeHtml(s.scope)+'</p><p class="knowledge-meta"><strong>'+PP.escapeHtml(t.audience)+':</strong> '+PP.escapeHtml(s.audience)+'</p>'+
            '<p class="knowledge-meta"><strong>'+PP.escapeHtml(t.edition)+':</strong> '+PP.escapeHtml(s.date)+' — '+PP.escapeHtml(s.status)+'</p>'+
            provenanceHtml(s,t)+
            (/^https:\/\//.test(s.url) ? '<p><a href="'+PP.escapeHtml(s.url)+'" target="_blank" rel="noopener noreferrer">'+PP.escapeHtml(t.open)+'</a></p>' : '')+
            '<p class="knowledge-meta">'+PP.escapeHtml(s.notes)+'</p></article>';
        }).join("");
        return {output:outputHtml,categories:categoryHtml};
      });
    },
    render:function(snapshot,initial){
      PP_KNOWLEDGE_LOCALE.replaceCards(root,snapshot.output,initial);
      cats.innerHTML=snapshot.categories;
    }
  });
})();
