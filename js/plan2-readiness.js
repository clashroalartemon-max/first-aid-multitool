/* Technical readiness only. Never read or transmit names, user records or answers. */
(function(root){
  'use strict';
  const safePath=p=>typeof p==='string' && /^[a-z0-9._/-]+$/.test(p) && !p.includes('..') && !p.startsWith('/');
  const own=(obj,p)=>Object.prototype.hasOwnProperty.call(obj,p);
  function collect(meta,scene,lang) {
    if (!['ru','en','zh'].includes(lang)|| !scene || !scene.scenes || !scene.id) throw Error('Unsupported scenario');
    const files=Object.keys(meta.files), prefix=lang==='ru'?'':lang+'/';
    for (const p of ['scenarios.html',prefix+'scenarios/bank.json','js/scenario-routes.js']) if(!own(meta.files,p)) throw Error('Missing core dependency');
    // All core is required for a version-specific offline check. Every authored
    // scene, including unchosen branches, contributes its own illustration.
    const paths=new Set(files);
    for(const node of Object.values(scene.scenes)) {
      if(!node || !safePath(node.media)) throw Error('Unknown scene resource');
      if(!own(meta.files,node.media) && !own(meta.images,node.media)) throw Error('Unlisted scene resource');
      paths.add(node.media);
    }
    if (scene.thumb) {if(!safePath(scene.thumb) || (!own(meta.files,scene.thumb)&&!own(meta.images,scene.thumb))) throw Error('Unlisted thumbnail');paths.add(scene.thumb);}
    return Array.from(paths).sort();
  }
  async function checkCache(cache,meta,paths,base,onProgress) {
    const missing=[],invalid=[]; let bytes=0,checked=0;
    for(let i=0;i<paths.length;i+=8){
      await Promise.all(paths.slice(i,i+8).map(async p=>{
        if(!safePath(p)) throw Error('Unsafe resource path');
        const expected=own(meta.files,p)?meta.files[p]:meta.images[p];
        if(!expected) throw Error('Missing signed hash');
        const url=new URL(p,base).href;
        let response;try {response=await cache.match(url);} catch {invalid.push(p);return;}
        if(!response){missing.push(p);return;}
        if(!response.ok||response.redirected||response.url!==url){invalid.push(p);return;}
        try {
          const data=await response.arrayBuffer();
          const actual=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',data))));
          if(actual!==expected){invalid.push(p);return;}
          bytes+=data.byteLength;checked++;
        } catch {invalid.push(p);}
      }));
      if(onProgress)onProgress(Math.min(i+8,paths.length),paths.length);
    }
    return {checked,bytes,missing:missing.sort(),invalid:invalid.sort(),total:paths.length};
  }
  const core={collect,checkCache,safePath};
  if(typeof module==='object')module.exports=core;
  if(!root.document)return;
  const $=id=>document.getElementById(id), base=new URL('./',location.href);
  const locale=$('ready-lang'), selection=$('ready-case'), status=$('ready-status'), list=$('ready-missing');
  const dict={
    ru:{title:'Готовность к занятию',intro:'Сверьте номер подписанного веб-комплекта на устройствах. Проверка не собирает имена или ответы.',lang:'Язык задания',scenario:'Учебный сюжет',load:'Загрузить список',run:'Проверить кэш',prepare:'Загрузить недостающее и проверить',link:'Открыть тренажёр',paper:'Если проверка не завершена, сохраняйте бумажный резерв. Техническая проверка не заменяет проверку в авиарежиме на устройстве.',waiting:'Проверяю подпись…',listReady:'Выберите сюжет для проверки.',checking:'Сверено файлов: ',integrity:'Подпись или список не подтверждены. Проверьте адрес и соединение.',unsigned:'Этот экран не входит в подписанную версию. Локальный кандидат; готовность не подтверждена.',noWorker:'Офлайн-модуль не контролирует страницу. Откройте опубликованную версию и дождитесь установки.',cacheAbsent:'Кэш текущей подписанной версии не найден или неоднозначен.',mismatch:'Сменился комплект или контроллер. Повторите проверку.',ready:'Кэш выбранного сюжета совпадает с подписанным комплектом.',notReady:'Комплект выбранного сюжета неполон или повреждён.',files:'файлов',missing:'Отсутствуют',invalid:'Не совпадают',size:'Объём совпавших файлов',unknown:'Точный объём недостающего не указан в манифесте.',version:'Подписанный комплект'},
    en:{title:'Lesson readiness',intro:'Compare the signed web package version on devices. No names or answers are collected.',lang:'Lesson language',scenario:'Training scenario',load:'Load scenario list',run:'Check cache',prepare:'Download missing files and check',link:'Open trainer',paper:'Keep a paper fallback if the check is incomplete. A technical check does not replace airplane-mode testing on a device.',waiting:'Verifying signature…',listReady:'Select a scenario to check.',checking:'Files checked: ',integrity:'Signature or list not verified. Check address and connection.',unsigned:'This screen is not in the signed version. Local candidate; readiness is not verified.',noWorker:'The offline worker does not control this page. Open the published version and wait for installation.',cacheAbsent:'The current signed cache was not found or is ambiguous.',mismatch:'The package or controller changed. Run the check again.',ready:'The selected scenario cache matches the signed package.',notReady:'The selected scenario package is incomplete or damaged.',files:'files',missing:'Missing',invalid:'Mismatched',size:'Matching files size',unknown:'The exact missing size is not in the manifest.',version:'Signed package'},
    zh:{title:'课程准备状态',intro:'比较设备上的已签名网页资源包版本。本检查不收集姓名或答案。',lang:'课程语言',scenario:'训练情景',load:'加载情景列表',run:'检查缓存',prepare:'下载缺失文件并检查',link:'打开训练器',paper:'若检查未完成，请保留纸质备用资料。技术检查不能代替设备飞行模式测试。',waiting:'正在验证签名…',listReady:'请选择要检查的情景。',checking:'已检查文件：',integrity:'无法确认签名或列表。请检查地址和连接。',unsigned:'此页面不属于已签名版本。本地候选版本；未确认准备状态。',noWorker:'离线服务未控制当前页面。请打开正式版本并等待安装。',cacheAbsent:'未找到当前已签名缓存或存在歧义。',mismatch:'资源包或控制器已改变，请重新检查。',ready:'所选情景缓存与已签名资源包一致。',notReady:'所选情景资源包不完整或已损坏。',files:'文件',missing:'缺失',invalid:'不匹配',size:'匹配文件大小',unknown:'清单中未提供缺失文件的确切大小。',version:'已签名资源包'}
  };
  let lang='ru', items=[], loadedMeta=null, busy=false, result=null;
  const t=k=>dict[lang][k], say=(k,detail='')=>{status.textContent=t(k)+detail;};
  function text(){document.documentElement.lang=lang;document.title=t('title');for(const el of document.querySelectorAll('[data-ready-text]'))el.textContent=t(el.dataset.readyText);$('ready-version-label').textContent=t('version');}
  async function inspect(){if(!root.PP_TRUST?.inspectRelease)throw Error('Missing verifier');return root.PP_TRUST.inspectRelease();}
  const same=(a,b)=>a?.version===b?.version&&a?.keyTag===b?.keyTag&&JSON.stringify(a.files)===JSON.stringify(b.files)&&JSON.stringify(a.images)===JSON.stringify(b.images);
  function setBusy(v){busy=v;locale.disabled=v;selection.disabled=v||!items.length;for(const id of ['ready-run','ready-prepare'])$(id).disabled=v||!items.length;$('ready-load').disabled=v;}
  function clear(){list.replaceChildren();result=null;status.dataset.state='';}
  async function load(){if(busy)return;items=[];selection.replaceChildren();clear();setBusy(true);say('waiting');$('ready-version').textContent='—';
    try{const meta=await inspect();$('ready-version').textContent=meta.version;const path=(lang==='ru'?'':lang+'/')+'scenarios/bank.json';const bank=await root.PP_TRUST.data(path);const expanded=root.PP_ROUTES.expand(await bank.json(),lang);items=expanded.items.filter(s=>typeof s.id==='string' && /^[a-z0-9-]+$/.test(s.id));for(const s of items){const option=document.createElement('option');option.value=s.id;option.textContent=s.id+' · '+s.title;selection.append(option);}loadedMeta=meta;say(own(meta.files,'plan2-readiness.html')?'listReady':'unsigned');}
    catch{loadedMeta=null;items=[];say('integrity');}finally{setBusy(false);}}
  function render(result){list.replaceChildren();const groups=[['missing',result.missing],['invalid',result.invalid]];for(const [key,paths] of groups){if(!paths.length)continue;const heading=document.createElement('h3');heading.textContent=t(key)+' ('+paths.length+')';list.append(heading);const ul=document.createElement('ul');for(const p of paths){const li=document.createElement('li');li.textContent=p;ul.append(li);}list.append(ul);}const summary=document.createElement('p');summary.textContent=t('size')+': '+(result.bytes/1048576).toFixed(2)+' MiB. '+(result.missing.length?t('unknown'):'');list.prepend(summary);}
  async function run(prepare){if(busy)return;clear();setBusy(true);say('waiting');
    try{const initial=await inspect();if(!same(loadedMeta,initial)){say('mismatch');return;}if(!own(initial.files,'plan2-readiness.html')){say('unsigned');return;}
      if (location.origin==='https://appassets.androidplatform.net') {
        const scene=items.find(s=>s.id===selection.value);
        const paths=collect(initial,scene,lang);
        const apk={match:url=>fetch(url,{redirect:'error',credentials:'omit',cache:'no-store',mode:'same-origin'})};
        result=await checkCache(apk,initial,paths,base,(current,total)=>say('checking',current+' / '+total));
        if(!same(initial,await inspect())){say('mismatch');return;}
        const ok=!result.missing.length&&!result.invalid.length;
        status.dataset.state=ok?'ready':'incomplete';say(ok?'ready':'notReady',' APK · '+result.checked+' / '+result.total+' '+t('files')+'.');render(result);return;
      }
      const controller=navigator.serviceWorker?.controller;
      if(!controller || controller.scriptURL!==new URL('sw.js',base).href){say('noWorker');return;}
      const suffix='-first-aid-'+base.pathname+'-'+initial.keyTag;
      const candidates=(await caches.keys()).filter(name=>/^pp-v\d+\.\d+-first-aid-/.test(name)&&name.endsWith(suffix));
      if(candidates.length!==1){say('cacheAbsent');return;}
      const cache=await caches.open(candidates[0]);
      const manifest=await cache.match(new URL('release.json',base).href);
      if(!manifest?.ok || manifest.redirected || manifest.url!==new URL('release.json',base).href){say('cacheAbsent');return;}
      // Do not infer identity merely from a version string; all file hashes
      // must agree with the same pinned manifest obtained above.
      const record=await manifest.json();if(record.payload?.version!==initial.version||JSON.stringify(record.payload.files)!==JSON.stringify(initial.files)||JSON.stringify(record.payload.images)!==JSON.stringify(initial.images)){say('mismatch');return;}
      const scene=items.find(s=>s.id===selection.value);const paths=collect(initial,scene,lang);
      const progress=(current,total)=>say('checking',current+' / '+total);
      result=await checkCache(cache,initial,paths,base,progress);
      if(prepare){const repair=[...result.missing,...result.invalid];for(let i=0;i<repair.length;i+=6)await Promise.all(repair.slice(i,i+6).map(async p=>{try{const expected=own(initial.files,p)?initial.files[p]:initial.images[p];const response=await fetch(new URL(p,base),{cache:'reload',mode:'same-origin',credentials:'omit',redirect:'error',integrity:'sha256-'+expected});if(response.ok)await response.arrayBuffer();}catch{}}));result=await checkCache(cache,initial,paths,base,progress);}
      const after=await inspect();if(!same(initial,after)||navigator.serviceWorker.controller!==controller){say('mismatch');return;}
      const ok=!result.missing.length&&!result.invalid.length;status.dataset.state=ok?'ready':'incomplete';say(ok?'ready':'notReady',' '+result.checked+' / '+result.total+' '+t('files')+'.');render(result);
    }catch{say('integrity');}finally{setBusy(false);}}
  locale.addEventListener('change',()=>{lang=locale.value;text();load();});selection.addEventListener('change',()=>{clear();say(own(loadedMeta?.files||{},'plan2-readiness.html')?'listReady':'unsigned');});$('ready-load').onclick=load;$('ready-run').onclick=()=>run(false);$('ready-prepare').onclick=()=>run(true);text();load();
})(globalThis);
