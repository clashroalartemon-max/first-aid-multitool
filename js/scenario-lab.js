(function(root){
  "use strict";
  const keys = root.PP_SCENARIO_KEYS;
  const $ = id=>document.getElementById("lab-"+id);
  const t = (ru,en,zh)=>({ru,en,zh})[PP.getLang()];
  const esc = PP.escapeHtml;
  const button = (id,name)=>'<button type="button" class="btn secondary" id="lab-'+id+'">'+name+'</button>';
  const input = (id,name,attrs)=>'<label>'+name+'<input id="lab-'+id+'" '+attrs+'></label>';
  const file = (id,name)=>input(id,name,'type="file"');
  const password = id=>input(id,t("Пароль преподавателя · от 12 символов","Teacher password · 12+ characters","教师密码 · 至少12个字符"),'type="password" maxlength="200" autocomplete="off"');
  let teacher, api, selected = new Set(), accepted = new Set();
  const valid = value=>{if(!value) throw Error();};
  function download(name,data) {
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/octet-stream"}));
    link.download=name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),3000);
  }
  async function read(id) {
    const f=$(id).files[0];
    valid(f && f.size>0 && f.size<=({vault:1000000,task:250000,receipt:16384})[id]);
    return JSON.parse(await f.text());
  }
  function bind(id,action) {
    const target=$(id);
    target.onclick=async()=>{
      const msg=target.closest("details").querySelector("[role=status]");
      msg.textContent="";
      target.disabled=true;
      try {
        if(!window.PP_TRUST?.sensitive || !crypto.subtle) throw Error(t("Нужен защищённый адрес HTTPS.","HTTPS is required.","需要 HTTPS。"));
        await action(msg);
      } catch(e) {
        msg.textContent=t("Проверьте поля, пароль, код участника и соответствие файлов. Изменённые и чужие отчёты не принимаются.",
          "Check the fields, password, learner code and matching files. Altered or mismatched reports are rejected.",
          "请核对输入、密码、学员代码和文件。已修改或不匹配的报告将被拒绝。");
      } finally { target.disabled=false; }
    };
  }
  function rules(ids) {
    return ids.map(id=>{
      const s=api.lookup(id);
      return (s.steps||[s.start]).map(k=>{
        const c=s.scenes[k].choices;
        return [c.length,c.findIndex(x=>x.correct)];
      });
    });
  }
  function plan() {
    const minutes=Number($("minutes").value), size=Number($("size").value);
    if(!selected.size) valid(Number.isInteger(size)&&size>=1&&size<=50);
    const ids=selected.size?[...selected]:api.sample(size);
    valid(Number.isInteger(minutes)&&minutes>=1&&minutes<=240 && ids.length && ids.length<=50);
    valid(selected.size || ids.length===size);
    return {minutes,ids};
  }
  function update() {
    if(!$("count")) return;
    $("count").textContent=selected.size?t("Отмечено вручную","Hand-picked","手动选取")+" · "+selected.size:
      t("Доступно по фильтрам","Matching filters","符合筛选条件")+" · "+api.count();
    $("size").disabled=!!selected.size;
    $("clear").hidden=!selected.size;
    $("run").disabled=!(selected.size||api.count());
    $("selection").textContent=[...selected].map(id=>api.lookup(id).title).join(" • ");
  }
  function configure(opts) {
    api=opts;
    $("panel").innerHTML=
      '<div class="lab-controls">'+
      input("size",t("Задач в серии","Cases per set","情景数"),'type="number" min="1" max="50" value="5"')+
      input("minutes",t("Минут на всю серию","Minutes for the whole set","整组限时（分钟）"),'type="number" required min="1" max="240" value="5"')+
      button("run",t("Начать серию на время","Start timed set","开始计时练习"))+
      '<span id="lab-count" aria-live="polite"></span>'+button("clear",t("Снять отметки","Clear picks","清空选择"))+'</div>'+
      '<p id="lab-selection"></p><p id="lab-info" role="status"></p>'+
      '<details id="lab-create"><summary>'+t("Преподавателю · составить задание","Teacher · create assignment","教师 · 创建任务")+'</summary>'+
      '<p>'+t("Задайте время выше. Отметьте нужные карточки или выберите темы и количество. Укажите условные коды через пробел. Скачайте личный файл, затем откройте его ниже, чтобы выдать задание.",
        "Set the time above. Pick cards or select topics and a count. Separate learner aliases with spaces. Save your private file, then open it below to issue the assignment.",
        "在上方设置时间，勾选情景卡或选择主题和数量。学员代号以空格分隔。保存教师私密文件，然后在下方打开以分发任务。")+'</p><div class="lab-controls">'+
      input("title",t("Название","Title","名称"),'maxlength="100"')+
      input("codes",t("Коды участников","Learner aliases","学员代号"),'placeholder="A01 A02" maxlength="4099"')+
      password("newpass")+button("create-key",t("Скачать личный файл","Save private file","下载教师私密文件"))+'</div><p role="status"></p></details>'+
      '<details id="lab-check"><summary>'+t("Преподавателю · выдать задание и расшифровать отчёт","Teacher · distribute and decrypt","教师 · 分发任务并解密报告")+'</summary>'+
      '<div class="lab-controls">'+file("vault",t("Личный файл .vault","Private .vault file","私密文件 .vault"))+password("password")+
      button("unlock",t("Открыть","Unlock","解锁"))+'</div><p role="status"></p>'+
      '<div id="lab-desk" hidden><h3 id="lab-work"></h3><p>'+t("Передайте группе только .task, каждому отдельно — его ключ входа. Никому не передавайте .vault и пароль. Через 10 минут бездействия доступ закроется. Проверка локальная. Файл не удостоверяет личность.",
        "Share only the .task with the group and each access key privately. Keep the .vault and password secret. Access locks after 10 idle minutes. Local checks cannot prove identity.",
        "只向全组发放 .task，单独发送个人密钥。请保管好 .vault 和密码。闲置10分钟后自动锁定。本地验证不能证明身份。")+'</p>'+
      button("paper",t("Скачать задание","Download assignment","下载任务"))+
      '<details><summary>'+t("Личные ключи входа","Individual access keys","个人访问密钥")+'</summary><pre id="lab-invites"></pre></details>'+
      '<div class="lab-controls"><label>'+t("Чей отчёт проверяем","Expected learner","指定学员")+'<select id="lab-expected"></select></label>'+
      file("receipt",t("Отчёт .key","Report .key","报告 .key"))+button("verify",t("Расшифровать","Decrypt","解密"))+
      button("lock",t("Закрыть доступ","Lock","锁定"))+'</div><div id="lab-grade" aria-live="polite"></div></div></details>'+
      '<details id="lab-learn"><summary>'+t("Курсанту · открыть задание по ключу","Learner · open with access key","学员 · 用密钥打开任务")+'</summary><div class="lab-controls">'+
      file("task",t("Файл .task","Assignment .task","任务 .task"))+input("token",t("Ключ входа","Access key","访问密钥"),'type="password" autocomplete="off" maxlength="40"')+
      button("join",t("Начать контрольную","Start assessment","开始考核"))+'</div><p role="status"></p></details>';
    function openSection(){
      const hash=location.hash.slice(1);
      if(["create","check","learn"].includes(hash) && !document.getElementById("pane-list").hidden){
        $(hash).open=true;
        $(hash).scrollIntoView();
      }
    }

    $("run").onclick=()=>{
      try {const work=plan();$("info").textContent="";api.start(work);}
      catch { $("info").textContent=t("Выберите от 1 до 50 доступных задач и от 1 до 240 минут.","Choose 1–50 available cases and 1–240 minutes.","请选择1至50个可用情景，并设置1至240分钟。"); }
    };
    $("clear").onclick=()=>{selected.clear();api.refresh();};
    const restricted=["create","check","learn"].map($);
    function disable(){
      restricted.forEach(panel=>{panel.hidden=true;panel.inert=true;});
      $("info").textContent=t("Для работы с ключами откройте официальный сайт и обновите страницу.",
        "To use keys, open the official site and reload.","如需使用密钥，请打开官网并刷新页面。");
    }
    restricted.forEach(panel=>{panel.hidden=true;panel.inert=true;});
    update();
    if(!window.PP_TRUST?.sensitive){disable();return;}
    window.PP_TRUST.authorize().then(()=>{
      restricted.forEach(panel=>{panel.hidden=false;panel.inert=false;});
      openSection();
      window.addEventListener("hashchange",openSection);
    }).catch(disable);
    bind("create-key",async msg=>{
      const work=plan();
      work.rules=rules(work.ids);
      work.title=$("title").value.trim();
      const codes=$("codes").value.trim().split(/[\s,，]+/);
      const pass=$("newpass").value;
      $("newpass").value="";
      const vault=await keys.create(work,codes,pass);
      valid(window.PP_TRUST.sensitive);
      download("teacher-"+vault.exam.slice(0,8)+".vault",vault);
      msg.textContent=t("Сохраните файл и пароль. Откройте файл в следующем блоке.","Keep the file and password. Open the file in the next panel.","请保存文件和密码，并在下方打开文件。");
    });
    let timer, deadline=0, generation=0;
    function expired(){
      if(teacher && Date.now()>=deadline){
        lock();
        $("check").querySelector("[role=status]").textContent=t("Доступ закрыт после 10 минут бездействия.",
          "Locked after 10 minutes of inactivity.","闲置10分钟后已锁定。");
      }
    }
    function activity(){
      expired();
      if(!teacher) return;
      clearTimeout(timer);
      deadline=Date.now()+600000;
      timer=setTimeout(expired,600010);
    }
    ["keydown","pointerdown","change"].forEach(name=>$("check").addEventListener(name,activity,true));
    document.addEventListener("visibilitychange",expired);
    function reset(){
      lock();
      for(const field of ["newpass","token","vault","task"]) $(field).value="";
    }
    window.addEventListener("pagehide",reset);
    window.addEventListener("pp:trust-error",()=>{reset();disable();});
    function lock() {
      generation++;
      clearTimeout(timer);
      $("work").textContent="";
      $("invites").parentElement.open=false;
      teacher=null;
      $("desk").hidden=true;
      $("invites").textContent=$("grade").textContent=$("password").value="";
      $("receipt").value="";
      $("expected").replaceChildren();
    }
    $("lock").onclick=lock;
    $("vault").onchange=()=>{lock();$("check").querySelector("[role=status]").textContent="";};
    bind("unlock",async()=>{
      const pass=$("password").value, file=$("vault").files[0];
      lock();
      const attempt=generation;
      const unlocked=await keys.unlock(await read("vault"),pass);
      valid(attempt===generation && file===$("vault").files[0] && window.PP_TRUST.sensitive);
      deadline=Date.now()+600000;
      teacher=unlocked;
      activity();
      $("work").textContent=teacher.work.title+" · "+teacher.work.ids.length+" · "+teacher.work.minutes+" "+t("мин","min","分钟");
      $("invites").textContent=teacher.members.map(m=>m.code+"   "+m.slot+"-"+m.token).join("\n");
      teacher.members.forEach(m=>$("expected").add(new Option(m.code,m.code)));
      $("desk").hidden=false;
    });
    $("paper").onclick=()=>download("cases-"+teacher.paper.exam.slice(0,8)+".task",teacher.paper);
    $("receipt").onchange=$("expected").onchange=()=>{$("grade").textContent="";};
    bind("verify",async()=>{
      $("grade").textContent="";
      const current=teacher, code=$("expected").value, file=$("receipt").files[0], receipt=await read("receipt");
      const result=await keys.verify(current,receipt,code);
      valid(current===teacher && code===$("expected").value && file===$("receipt").files[0]);
      const tag=receipt.exam+"-"+current.members.find(m=>m.code===code).slot;
      let repeat=accepted.has(tag);
      try {
        repeat=repeat||sessionStorage.getItem("pp-checked-"+tag)==="1";
        sessionStorage.setItem("pp-checked-"+tag,"1");
      } catch {}
      accepted.add(tag);
      const heading=document.createElement("h3");
      heading.textContent=[code,statusText(result.status),result.status==="void"?"—":result.points+" / "+result.max,
        result.seconds+" "+t("с","s","秒"),repeat?t("Код уже проверяли в этой вкладке","Alias already checked in this tab","此标签页已核对过该代号"):""].filter(Boolean).join(" · ");
      $("grade").append(heading);
      if(result.answers){
        let offset=0;
        current.work.ids.forEach((id,i)=>{
          const p=document.createElement("p");
          const marks=current.work.rules[i].map(()=>{const n=offset++;return n>=result.answers.length?"—":result.earned[n]?"✓":"✗";});
          p.textContent=api.lookup(id).title+" · "+marks.join(" ");
          $("grade").append(p);
        });
      }
    });
    bind("join",async()=>{
      const code=$("token").value, file=$("task").files[0], attempt=generation;
      $("token").value="";
      const session=await keys.join(await read("task"),code);
      valid(attempt===generation && file===$("task").files[0] && window.PP_TRUST.sensitive);
      valid(!document.hidden && !document.getElementById("pane-list").hidden);
      rules(session.work.ids);
      lock();
      api.start(session.work,session);
    });
    update();
  }
  function statusText(status) {
    return status==="void"?t("Попытка сброшена","Attempt voided","作答已作废"):status==="timeout"?
      t("Время истекло","Time is up","时间到"):t("Задание завершено","Assignment complete","任务完成");
  }
  function report(container,session,answers,status,seconds) {
    const header=document.createElement("h3");
    header.textContent=session.code+" · "+statusText(status);
    container.append(header);
    const save=document.createElement("button");
    save.type="button";save.className="btn";save.id="lab-save";
    save.textContent=t("Скачать зашифрованный отчёт .key","Download encrypted .key report","下载加密报告 .key");
    container.append(save);
    let sealed;
    save.onclick=async()=>{
      save.disabled=true;
      try{
        sealed=sealed||await keys.finish(session,answers,status,seconds);
        download("report-"+session.exam.slice(0,8)+"-"+session.slot+".key",sealed);
      } catch {save.textContent=t("Ошибка. Скачать ещё раз","Error. Retry download","出错，请重新下载");}
      finally {save.disabled=false;}
    };
  }
  function pick(id,checked) {
    if(checked) selected.add(id); else selected.delete(id);
    update();
  }
  root.PP_LAB={configure,report,pick,checked:id=>selected.has(id),update,statusText};
})(globalThis);
