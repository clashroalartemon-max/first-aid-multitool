import * as T from './three.module.js';
const $=id=>document.getElementById(id);
const views=['доску','столы','полку','окно'];
const facts=['Перед тёмно-синей доской стоит стол. На нём красная книга и жёлтая папка. На доске два магнита.','На левом столе зелёный блокнот. Правый стол пуст. Над столами висят часы.','На верхней полке синяя коробка, в середине два светлых листа, нижняя полка пустая.','Под окном стоит скамья. На её правом краю фиолетовая кружка.'];
const canvas=$('scene');
let view=0,renderer,camera,world,text=false,startX=null;
function update(){
 const title='Вид на '+views[view]+' · '+(view+1)+' из 4',description=facts[view],mode=text?'Показать комнату':'Читать описание';
 if($('view').textContent!==title)$('view').textContent=title;
 if($('description').textContent!==description)$('description').textContent=description;
 if($('description').hidden!==!text)$('description').hidden=!text;
 if($('stage').hidden!==text)$('stage').hidden=text;
 if($('mode').textContent!==mode)$('mode').textContent=mode;
 if(!renderer||text||$('observe').hidden||renderer.xr.isPresenting)return;
 camera.rotation.set(-.12,-view*Math.PI/2,0,'YXZ');
 const w=canvas.clientWidth,h=canvas.clientHeight;
 camera.aspect=w/h;camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(.50,.64/camera.aspect)));
 camera.updateProjectionMatrix();renderer.setSize(w,h,false);renderer.render(world,camera);
}
function turn(step){view=(view+step+4)%4;update()}
$('next').onclick=()=>turn(1);$('prev').onclick=()=>turn(-1);
$('mode').onclick=()=>{text=!text;update()};
canvas.onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1)}};
canvas.onpointerdown=e=>{startX=e.clientX;canvas.setPointerCapture(e.pointerId)};
canvas.onpointercancel=()=>startX=null;
canvas.onpointerup=e=>{if(startX!==null&&Math.abs(startX-e.clientX)>34)turn(Math.sign(startX-e.clientX));startX=null};
$('recall').onclick=()=>{$('observe').hidden=true;$('quiz').hidden=false;$('title').focus()};
$('questions').onsubmit=e=>{
 e.preventDefault();let correct=0,skip=0;
 const answers=['Два','Зелёный','Вверху','Фиолетовый'];
 const mode=text?'Текст':'Обзор комнаты';
 e.currentTarget.querySelectorAll('select').forEach((s,i)=>{if(!s.value)skip++;if(s.value===answers[i])correct++;s.disabled=true});
 $('score').textContent=mode+'. Верно '+correct+' из 4. Пропущено '+skip+'. Ответы по порядку — два магнита, зелёный блокнот, коробка вверху, фиолетовая кружка.';
 e.currentTarget.querySelector('button').hidden=true;
 $('score').focus();
};
$('again').onclick=()=>{
 $('questions').reset();$('questions').querySelectorAll('select,button').forEach(el=>{el.disabled=false;el.hidden=false});
 $('score').textContent='';$('quiz').hidden=true;$('observe').hidden=false;view=0;update();$('prev').focus();
};
function room(){
 renderer=new T.WebGLRenderer({canvas,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));
 renderer.outputColorSpace=T.SRGBColorSpace;
 world=new T.Scene();world.background=new T.Color(0xe8eff0);camera=new T.PerspectiveCamera(55,1,.04,24);camera.position.y=1.48;
 world.add(new T.HemisphereLight(0xfff8ef,0xdbe8fa,1.76));
 const light=new T.DirectionalLight(0xfff3d5,1.76);light.position.set(-3,5,1);world.add(light);
 let wall=world;
 function mesh(shape,x,y,z,color){
  const m=new T.Mesh(shape,new T.MeshStandardMaterial({color,roughness:.76}));m.position.set(x,y,z);wall.add(m);return m;
 }
 const box=(x,y,z,w,h,d,c)=>mesh(new T.BoxGeometry(w,h,d),x,y,z,c);
 const disk=(x,y,z,r,c)=>mesh(new T.CylinderGeometry(r,r,.025,36),x,y,z,c).rotateX(Math.PI/2);
 const wood=0xc68b56,edge=0x294455,metal=0x436574;
 function table(x,w,y,z){
  box(x,y,z,w,.075,.68,wood);box(x,y-.058,z,w-.08,.05,.61,metal);
  for(const a of [-1,1])for(const b of [-1,1])box(x+a*(w/2-.08),y/2,z+b*.25,.057,y,.057,edge);
 }
 box(0,-.06,0,6.2,.12,6.2,0xccb9a1);box(0,3.2,0,6.2,.1,6.2,0xf4f6f8);
 for(let i=-12;i<=12;i++)box(i*.25,.001,0,.004,.002,6,0xb7a891);
 for(let i=0;i<4;i++){
  wall=new T.Group();world.add(wall);wall.rotation.y=-i*Math.PI/2;
  box(0,1.57,-3.06,6.12,3.14,.12,0xe1e9e8);box(0,.47,-2.98,6,.94,.05,0x81a6a5);
  box(0,.95,-2.94,6,.041,.06,0xf7faf6);box(0,.06,-2.95,6,.11,.05,edge);
  if(i===0){
   box(0,1.8,-2.91,2.7,1.29,.11,metal);box(0,1.8,-2.842,2.61,1.2,.04,0x143852);
   disk(-.89,2.13,-2.805,.073,0xffcb42);disk(-.61,2.13,-2.805,.073,0xef5749);
   table(0,1.95,.79,-2.21);box(-.4,.88,-2.17,.42,.095,.29,0xb62f25).rotation.y=.12;
   box(.43,.86,-2.2,.49,.064,.39,0xffbd0e).rotation.y=-.15;
  }else if(i===1){
   for(const x of [-.68,.68])table(x,1.19,.77,-2.3);
   box(-.68,.852,-2.28,.45,.09,.33,0x10833f);
   disk(0,2,-2.89,.32,edge);disk(0,2,-2.86,.285,0xfffcf1);
   box(-.07,2,-2.84,.15,.025,.015,edge);box(0,2.10,-2.84,.02,.22,.015,edge);
   for(let k=0;k<12;k++)disk(.24*Math.sin(k*Math.PI/6),2+.24*Math.cos(k*Math.PI/6),-2.835,.012,metal);
  }else if(i===2){
   box(0,1.06,-2.8,1.62,2.12,.08,0x986945);
   for(const x of [-.8,.8])box(x,1.06,-2.56,.07,2.12,.51,wood);
   for(let k=0;k<4;k++)box(0,.12+.65*k,-2.56,1.6,.065,.51,wood);
   box(-.14,1.65,-2.55,.75,.39,.4,0x2061cb);box(-.14,1.865,-2.55,.79,.065,.45,0x3285ee);
   for(const x of [-.32,.32])box(x,.815,-2.52,.4,.018,.33,0xffffff).rotation.y=.2;
  }else{
   box(0,1.91,-2.93,2.65,1.61,.1,0xffffff);box(0,1.91,-2.85,2.5,1.5,.07,0x8ed5ff);
   box(0,1.91,-2.78,.065,1.5,.08,0xffffff);box(0,2.23,-2.78,2.55,.05,.08,0xffffff);
   box(0,1.13,-2.76,2.77,.08,.29,0xffffff);table(0,2.17,.52,-2.33);
   mesh(new T.CylinderGeometry(.118,.095,.23,32),.78,.68,-2.26,0x8234bd);
   mesh(new T.TorusGeometry(.07,.023,12,28),.897,.69,-2.26,0x8234bd);
   mesh(new T.CylinderGeometry(.095,.095,.01,32),.78,.796,-2.26,0x421460);
  }
 }
 renderer.xr.enabled=true;
 renderer.xr.addEventListener('sessionend',()=>{renderer.setAnimationLoop(null);requestAnimationFrame(update)});
 window.addEventListener('resize',update);
}
async function enableVR(){
 try{
  if(!await navigator.xr?.isSessionSupported('immersive-vr'))throw Error();
  $('vr').hidden=false;$('status').textContent='Доступен режим VR. Завершите сеанс в гарнитуре, чтобы перейти к вопросам.';
  $('vr').onclick=async()=>{
   let session;
   try{
    session=await navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']});
    text=false;view=0;update();camera.rotation.set(0,0,0);
    await renderer.xr.setSession(session);
    renderer.setAnimationLoop(()=>renderer.render(world,camera));
   }catch{if(session)await session.end().catch(()=>{});$('status').textContent='Сеанс не запущен. Продолжайте на экране.';update()}
  };
 }catch{$('status').textContent='Гарнитура не обнаружена. Переключайте ракурсы кнопками, стрелками или свайпом.'}
}
try{room();enableVR()}catch{renderer=null;text=true;$('mode').hidden=true;$('status').textContent='3D недоступно. Все четыре ракурса доступны текстом.'}
update();
