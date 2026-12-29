(()=>{
 if(location.origin!=='https://appassets.androidplatform.net'||top!==self)return;
 let port;
 addEventListener('message',e=>{
   if(e.data!=='firstaid-port'||e.ports.length!==1||e.source||port)return;
   port=e.ports[0];
   window.print=()=>port.postMessage('print');
   const objects=new Map(),create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
   URL.createObjectURL=b=>{const url=create(b);objects.set(url,b);return url};
   URL.revokeObjectURL=url=>{objects.delete(url);revoke(url)};
   function save(a){
     if(!a||!a.hasAttribute('download')||!a.href.startsWith('blob:'+location.origin+'/'))return false;
     const name=a.download||'export.txt',blob=objects.get(a.href);
     if(!blob||blob.size>2097152){port.postMessage('error');return true}
     const reader=new FileReader();
     reader.onerror=()=>port.postMessage('error');
     reader.onload=()=>port.postMessage(JSON.stringify({name,data:reader.result.split(',')[1]}));
     reader.readAsDataURL(blob);return true;
   }
   const click=HTMLAnchorElement.prototype.click;
   HTMLAnchorElement.prototype.click=function(){if(!save(this))click.call(this)};
   document.addEventListener('click',e=>{if(save(e.target.closest('a[download]')))e.preventDefault()},true);
 });
})();
