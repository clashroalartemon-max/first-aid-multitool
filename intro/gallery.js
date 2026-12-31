/* Preview is independent of selection. Only a deliberate selection writes
   an appearance choice. It never turns motion or the opening screen back on. */
(() => {
  "use strict";
  if (self !== top || !window.PP_INTRO) return;
  const intro = window.PP_INTRO;
  let lang="ru";
  try {lang=localStorage.getItem("pp-lang")||"ru";} catch {}
  if (!["ru","en","zh"].includes(lang))lang="ru";
  const t=(ru,en,zh)=>lang==="en"?en:lang==="zh"?zh:ru;
  const $=id=>document.getElementById(id);
  const items = [
    ["book",t("Живая книга","Living book","翻开的书")],
    ["pulse",t("Пульс","Pulse","脉搏")],
    ["badge",t("Эмалевый щит","Enamel shield","珐琅盾牌")]
  ];
  document.documentElement.lang=lang;
  $("home").textContent=t("На главную","Home","返回首页");
  $("brand").textContent=t("Первая помощь","First aid","急救");
  const heading=document.querySelector("h1");
  document.title=heading.textContent=t("Заставка при входе","Opening animation","开场动画");
  const cards=[];
  const media=matchMedia("(prefers-reduced-motion: reduce)");
  function refresh(){
    const allow=intro.allowed(), active=intro.selected();
    $("lead").textContent=allow?t("Нажмите на иллюстрацию для просмотра во весь экран.","Select an illustration for a full-screen preview.","点按插图即可全屏预览。"):
      t("Движение отключено. Можно выбрать заставку по иллюстрации.","Motion is disabled. Choose a scene from the stills.","动态效果已关闭。可使用静态图选择场景。");
    for(const {card,pick,watch,id,label} of cards){
      const on=active===id;
      card.classList.toggle("chosen",on);
      pick.setAttribute("aria-pressed",String(on));
      pick.textContent=on?t("Выбрано","Selected","已选"):t("Выбрать","Choose","选择");
      pick.setAttribute("aria-label",pick.textContent+" · "+label);
      watch.disabled=!allow;
      watch.querySelector(".play").hidden=!allow;
    }
  }
  function status(){
    let disabled=false;
    try{disabled=localStorage.getItem("pp-splash")==="0";}catch{}
    $("state").textContent=disabled||!intro.allowed()?
      t("Показ при входе отключён. Проверьте настройки движения на устройстве и в разделе «Оформление».",
        "Opening animations are off. Check motion settings on your device and in Appearance.",
        "开场动画已关闭。请在设备和外观设置中检查动态效果。"):
      t("Выбор сохранится в этом браузере. Заставку можно пропустить касанием.",
        "Your choice stays in this browser. Tap the animation to skip it.","选择会保存在此浏览器中。轻触即可跳过动画。");
  }
  function watchScene(id) {
    if(!intro.allowed())return;
    intro.play(id,lang);
  }
  for(const [index,[id,label]] of items.entries()){
    const card=$("entry").content.firstElementChild.cloneNode(true);
    const watch=card.querySelector(".watch"),pick=card.querySelector(".pick");
    card.querySelector(".number").textContent="0"+(index+1);
    card.querySelector("h2").textContent=label;
    watch.setAttribute("aria-label",t("Смотреть","Play","播放")+" · "+label);
    watch.addEventListener("click",()=>watchScene(id));
    pick.addEventListener("click",()=>{
      let saved=false, enabled=false;
      try{localStorage.setItem(intro.KEY,id);saved=localStorage.getItem(intro.KEY)===id;enabled=localStorage.getItem("pp-splash")!=="0";}catch{}
      refresh();status();
      if(!saved){
        $("state").textContent=t("Браузер не сохранил выбор. Просмотр доступен без сохранения.","Unable to save. You can still preview the animation.","无法保存。仍可预览动画。");
      }else if(intro.allowed()&&enabled){
        $("state").textContent=t("«"+label+"» появится при новом запуске главной страницы в этом браузере.",
          label+" will play on the next fresh start in this browser.","下次在此浏览器中首次打开首页时，将播放“"+label+"”。");
      }
    });
    $("options").appendChild(card);
    intro.scene(watch.querySelector(".poster"),id,lang)(1740);
    cards.push({card,watch,pick,id,label});
  }
  refresh();status();
  window.addEventListener("storage",()=>{refresh();status();});
  media.addEventListener?.("change",()=>{refresh();status();});
  const forced=new URLSearchParams(location.search).get("play");
  if(items.some(([id])=>id===forced)){
    (document.fonts?.ready || Promise.resolve()).then(()=>watchScene(forced));
  }
})();
