/* Signed web entry gate for Plan II modules. Standalone previews are separate. */
(function(){'use strict';
 const status=document.getElementById('plan2-release-gate-status'),gate=document.getElementById('plan2-release-gate');
 const base=new URL('./',location.href);const own=(o,p)=>Object.prototype.hasOwnProperty.call(o,p);
 const lang=()=>['ru','en','zh'].includes(document.documentElement.lang)?document.documentElement.lang:'ru';
 const message={ru:'Модуль недоступен: текущая подпись не подтверждает этот экран и его ресурсы. Локальный неподписанный кандидат не является опубликованным релизом.',en:'Module unavailable: the current signature does not establish this page and its assets. An unsigned local candidate is not a published release.',zh:'模块不可用：当前签名未确认此页面及其资源。未签名本地候选版本不是已发布版本。'};
 const targetFor=source=>{const url=new URL(source,base);if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname)||url.username||url.password)throw Error('Nonlocal asset');const name=url.pathname.slice(base.pathname.length);if(!/^[a-z0-9._/-]+$/.test(name)||name.includes('..'))throw Error('Invalid asset');return name;};
 const matching=async(path,meta)=>{if(!own(meta.files,path))throw Error('Path absent from signed manifest');const url=new URL(path,base);const r=await fetch(url,{mode:'same-origin',cache:'no-store',credentials:'omit',redirect:'error'});if(!r.ok||r.redirected)throw Error('Asset not available');const actual=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',await r.arrayBuffer()))));if(actual!==meta.files[path])throw Error('Asset digest mismatch');};
 async function open(){try{const meta=await PP_TRUST.inspectRelease();const page=targetFor(location.href);const files=[...new Set([page,...Array.from(document.querySelectorAll('script[src],link[rel=stylesheet]'),el=>targetFor(el.src||el.href))])];for(let i=0;i<files.length;i+=6)await Promise.all(files.slice(i,i+6).map(path=>matching(path,meta)));const after=await PP_TRUST.inspectRelease();if(meta.version!==after.version||meta.keyTag!==after.keyTag||JSON.stringify(meta.files)!==JSON.stringify(after.files)||!PP_TRUST.sensitive)throw Error('Release changed');
 for(const el of document.querySelectorAll('[data-plan2-protected]')){el.inert=false;el.hidden=false;}gate.hidden=true;
 }catch{status.textContent=message[lang()];gate.dataset.state='blocked';}}
 // Revocation closes interactive material again. Legacy trust controls remain available.
 window.addEventListener('pp:trust-error',()=>{for(const el of document.querySelectorAll('[data-plan2-protected]')){el.inert=true;el.hidden=true;}gate.hidden=false;gate.dataset.state='blocked';status.textContent=message[lang()];});
 open();
})();
