(function(){"use strict";
function icon(path){return '<svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';}
function init(){var body=document.body;if(!body)return;var path=location.pathname.split("/").pop()||"index.html";if(path==="index.html")body.classList.add("home-page");
var nav=document.getElementById("main-nav");if(nav&&!document.querySelector(".mobile-dock")){var items=[
["index.html","Главная",'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>'],
["scenarios.html","Ситуации",'<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4z"/>'],
["tests.html","Тесты",'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h5M8 16h8"/>'],
["tools.html","Инструменты",'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>']];
var dock=document.createElement("nav");dock.className="mobile-dock";dock.setAttribute("aria-label","Быстрая навигация");
items.forEach(function(item){var a=document.createElement("a");a.href=item[0];a.innerHTML=icon(item[2])+"<span>"+item[1]+"</span>";if(path===item[0]){a.className="is-active";a.setAttribute("aria-current","page");}dock.appendChild(a);});
var menu=document.createElement("button");menu.type="button";menu.innerHTML=icon('<path d="M4 6h16M4 12h16M4 18h16"/>')+"<span>Ещё</span>";menu.setAttribute("aria-label","Открыть меню разделов");menu.addEventListener("click",function(){var toggle=document.querySelector(".nav-toggle");if(toggle)toggle.click();});dock.appendChild(menu);body.appendChild(dock);}
if(body.classList.contains("home-page")){var main=document.querySelector("main>.container");if(main){var headings=Array.prototype.slice.call(main.querySelectorAll(":scope > h2"));var heading=headings.find(function(h){return h.textContent.trim()==="Разделы сайта";});var grid=heading&&heading.nextElementSibling;if(heading&&grid&&grid.querySelector(".quick-tile")){var group=document.createElement("section");group.className="mobile-home-links";group.appendChild(heading);group.appendChild(grid);var tiles=Array.prototype.slice.call(grid.querySelectorAll(":scope > .quick-tile"));if(tiles.length>6){var details=document.createElement("details");details.className="mobile-extra-links";var summary=document.createElement("summary");summary.textContent="Другие разделы";details.appendChild(summary);tiles.slice(6).forEach(function(tile){details.appendChild(tile);});grid.classList.add("mobile-primary-grid");group.appendChild(details);}else grid.classList.add("mobile-primary-grid");main.insertBefore(group,main.children[1]||null);}}}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();