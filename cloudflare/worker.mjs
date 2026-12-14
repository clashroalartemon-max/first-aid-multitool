const ROOM_TTL_MS=8*60*60*1000,MAX_ROOM_PARTICIPANTS=60,MAX_RESULT_BYTES=150000;
const AUTH_WINDOW_MS=10*60*1000,AUTH_MAX_FAILURES=8,AUTH_BLOCK_MS=15*60*1000;
const ROOM_CODE_RE=/^[A-HJ-NP-Z2-9]{6}$/;
const STUDENT_CODE_RE=/^[\p{L}\p{N}._-]{1,24}$/u;
const SCENARIO_ID_RE=/^[a-z0-9_-]{1,48}$/i,ASSIGNMENT_ID_RE=/^[a-z0-9_-]{1,64}$/i;
const ORIGIN_DEFAULT="https://clashroalartemon-max.github.io";
function json(data,status=200,headers={}){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}})}
function fail(message,status=400,headers={}){return json({error:message},status,headers)}
function exactKeys(v,keys){return !!v&&typeof v==="object"&&!Array.isArray(v)&&Object.keys(v).every(k=>keys.includes(k))}
function validStudentCode(v){return typeof v==="string"&&STUDENT_CODE_RE.test(v)}
function validAssignment(d){
 const keys=["kind","version","assignmentId","title","briefing","scenarioIds","mode","createdAt"];
 if(!exactKeys(d,keys)||d.kind!=="pp-learner-assignment"||d.version!==1||typeof d.assignmentId!=="string"||!ASSIGNMENT_ID_RE.test(d.assignmentId)||typeof d.title!=="string"||!d.title.trim()||d.title.length>120||typeof d.briefing!=="string"||d.briefing.length>600||!Array.isArray(d.scenarioIds)||d.scenarioIds.length<2||d.scenarioIds.length>5||d.scenarioIds.some(id=>typeof id!=="string"||!SCENARIO_ID_RE.test(id))||new Set(d.scenarioIds).size!==d.scenarioIds.length||(d.mode!=="practice"&&d.mode!=="exam")||!Number.isSafeInteger(d.createdAt)||d.createdAt<1)return null;
 return {kind:d.kind,version:1,assignmentId:d.assignmentId,title:d.title.trim(),briefing:d.briefing,scenarioIds:d.scenarioIds.slice(),mode:d.mode,createdAt:d.createdAt};
}
const TEAM_ROLES=new Set(["unassigned","commander","safety","call","first_aid","observer","participant"]);
function validTeamAssignments(d,participants){
 if(!exactKeys(d,["version","members"])||d.version!==1||!Array.isArray(d.members)||d.members.length!==participants.length||d.members.length>MAX_ROOM_PARTICIPANTS)return null;
 const seen=new Set(),members=[];
 for(const item of d.members){
  if(!exactKeys(item,["studentCode","team","role"])||!validStudentCode(item.studentCode)||!participants.includes(item.studentCode)||seen.has(item.studentCode)||!Number.isInteger(item.team)||item.team<0||item.team>6||!TEAM_ROLES.has(item.role)||(item.team===0&&item.role!=="unassigned"))return null;
  seen.add(item.studentCode);members.push({studentCode:item.studentCode,team:item.team,role:item.role});
 }
 if(seen.size!==participants.length)return null;
 return {version:1,members};
}
function teamFor(room,code){return room.teams&&room.teams.members.find(item=>item.studentCode===code)||null;}
function validTaskAssignments(d,participants){
 if(!exactKeys(d,["version","teamTasks","individualTasks"])||d.version!==1||!Array.isArray(d.teamTasks)||d.teamTasks.length>6||!Array.isArray(d.individualTasks)||d.individualTasks.length>MAX_ROOM_PARTICIPANTS)return null;
 const teamSeen=new Set(),teamTasks=[],studentSeen=new Set(),individualTasks=[];
 for(const item of d.teamTasks){
  if(!exactKeys(item,["team","text"])||!Number.isInteger(item.team)||item.team<1||item.team>6||teamSeen.has(item.team)||typeof item.text!=="string"||!item.text.trim()||item.text.length>240)return null;
  teamSeen.add(item.team);teamTasks.push({team:item.team,text:item.text.trim()});
 }
 for(const item of d.individualTasks){
  if(!exactKeys(item,["studentCode","text"])||!validStudentCode(item.studentCode)||!participants.includes(item.studentCode)||studentSeen.has(item.studentCode)||typeof item.text!=="string"||!item.text.trim()||item.text.length>240)return null;
  studentSeen.add(item.studentCode);individualTasks.push({studentCode:item.studentCode,text:item.text.trim()});
 }
 return {version:1,teamTasks,individualTasks};
}
function tasksFor(room,code){
 const team=teamFor(room,code),teamTask=team&&team.team>0&&room.tasks&&room.tasks.teamTasks.find(item=>item.team===team.team)||null;
 const individual=room.tasks&&room.tasks.individualTasks.find(item=>item.studentCode===code)||null;
 return {teamTask:teamTask?{team:teamTask.team,text:teamTask.text}:null,individualTask:individual?individual.text:null};
}

function validMissionResult(d,a,code){
 const keys=["kind","version","assignmentId","assignmentTitle","studentCode","startedAt","completedAt","elapsedSeconds","results"];
 if(!exactKeys(d,keys)||d.kind!=="pp-scenario-mission-result"||d.version!==1||d.assignmentId!==a.assignmentId||typeof d.assignmentTitle!=="string"||!d.assignmentTitle.trim()||d.assignmentTitle.length>120||d.studentCode!==code||!validStudentCode(d.studentCode)||!Number.isSafeInteger(d.startedAt)||d.startedAt<1||!Number.isSafeInteger(d.completedAt)||d.completedAt<d.startedAt||!Number.isInteger(d.elapsedSeconds)||d.elapsedSeconds<0||d.elapsedSeconds>86400||!Array.isArray(d.results)||d.results.length!==a.scenarioIds.length)return null;
 const seen=new Set(),results=[];
 for(const item of d.results){
  const ik=["scenarioId","title","level","chain","correct","total","timed","elapsedSeconds","completedAt","decisions"];
  if(!exactKeys(item,ik)||typeof item.scenarioId!=="string"||!a.scenarioIds.includes(item.scenarioId)||seen.has(item.scenarioId)||typeof item.title!=="string"||!item.title.trim()||item.title.length>180||!Number.isInteger(item.level)||item.level<1||item.level>3||typeof item.chain!=="boolean"||typeof item.timed!=="boolean"||!Number.isInteger(item.total)||item.total<1||item.total>20||!Number.isInteger(item.correct)||item.correct<0||item.correct>item.total||!Number.isInteger(item.elapsedSeconds)||item.elapsedSeconds<0||item.elapsedSeconds>86400||!Number.isSafeInteger(item.completedAt)||item.completedAt<d.startedAt||!Array.isArray(item.decisions)||item.decisions.length!==item.total)return null;
  let correct=0;const decisions=[];
  for(const x of item.decisions){if(!exactKeys(x,["text","correct","comment","source"])||typeof x.text!=="string"||!x.text.trim()||x.text.length>500||typeof x.correct!=="boolean"||typeof x.comment!=="string"||x.comment.length>1200||typeof x.source!=="string"||x.source.length>300)return null;if(x.correct)correct++;decisions.push({text:x.text.trim(),correct:x.correct,comment:x.comment,source:x.source})}
  if(correct!==item.correct)return null;seen.add(item.scenarioId);
  results.push({scenarioId:item.scenarioId,title:item.title.trim(),level:item.level,chain:item.chain,correct:item.correct,total:item.total,timed:item.timed,elapsedSeconds:item.elapsedSeconds,completedAt:item.completedAt,decisions});
 }
 if(seen.size!==a.scenarioIds.length)return null;
 return {kind:d.kind,version:1,assignmentId:d.assignmentId,assignmentTitle:d.assignmentTitle.trim(),studentCode:d.studentCode,startedAt:d.startedAt,completedAt:d.completedAt,elapsedSeconds:d.elapsedSeconds,results};
}
function randomHex(bytes=24){const a=new Uint8Array(bytes);crypto.getRandomValues(a);return Array.from(a,x=>x.toString(16).padStart(2,"0")).join("")}
function randomRoomCode(){const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789",a=new Uint8Array(6);crypto.getRandomValues(a);return Array.from(a,x=>alphabet[x%alphabet.length]).join("")}
function originAllowed(request,env){const origin=request.headers.get("Origin")||"",list=(env.ALLOWED_ORIGIN||ORIGIN_DEFAULT).split(",").map(x=>x.trim()).filter(Boolean);return !origin||list.includes(origin)}
function cors(request,env){const origin=request.headers.get("Origin")||"",list=(env.ALLOWED_ORIGIN||ORIGIN_DEFAULT).split(",").map(x=>x.trim());return {"access-control-allow-origin":list.includes(origin)?origin:list[0],"access-control-allow-methods":"GET,POST,OPTIONS","access-control-allow-headers":"content-type","access-control-max-age":"86400","vary":"Origin"}}
async function readJson(request,limit=12000){if(Number(request.headers.get("content-length")||0)>limit)throw Error("Слишком большой запрос.");const raw=await request.text();if(raw.length>limit)throw Error("Слишком большой запрос.");try{return JSON.parse(raw)}catch{throw Error("Некорректный JSON.")}}
export default {async fetch(request,env){
 const url=new URL(request.url),headers=cors(request,env);if(!originAllowed(request,env))return fail("Origin не разрешён.",403);
 if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(url.pathname==="/api/health"&&request.method==="GET")return json({ok:true,service:"first-aid-classroom",protocol:1},200,headers);
 if(url.pathname==="/api/rooms"&&request.method==="POST"){
  let body;try{body=await readJson(request,30000)}catch(e){return fail(e.message,413)}
  if(!exactKeys(body,["title","participants","assignment","teams","tasks"])||typeof body.title!=="string"||!body.title.trim()||body.title.length>120||!Array.isArray(body.participants)||body.participants.length<1||body.participants.length>MAX_ROOM_PARTICIPANTS||body.participants.some(x=>!validStudentCode(x))||new Set(body.participants).size!==body.participants.length)return fail("Укажите название и 1–60 уникальных условных кодов участников.");
  const assignment=body.assignment==null?null:validAssignment(body.assignment);if(body.assignment!=null&&!assignment)return fail("Формат учебного задания не прошёл проверку.");
  const teams=body.teams==null?null:validTeamAssignments(body.teams,body.participants);if(body.teams!=null&&!teams)return fail("Распределение по командам не прошло проверку.");
  const tasks=body.tasks==null?null:validTaskAssignments(body.tasks,body.participants);if(body.tasks!=null&&!tasks)return fail("Командные или индивидуальные задания не прошли проверку.");
  const code=randomRoomCode(),hostToken=randomHex(),createdAt=Date.now(),stub=env.CLASSROOM_ROOMS.get(env.CLASSROOM_ROOMS.idFromName(code));
  const init=await stub.fetch("https://room.internal/_initialize",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({code,hostToken,title:body.title.trim(),participants:body.participants,assignment,teams,tasks,createdAt,expiresAt:createdAt+ROOM_TTL_MS})});
  if(!init.ok)return fail("Не удалось создать комнату.",503);
  const ws=new URL("/api/rooms/"+code+"/connect",url.origin);ws.protocol=ws.protocol==="https:"?"wss:":"ws:";
  return json({roomCode:code,hostToken,websocketUrl:ws.toString(),expiresAt:createdAt+ROOM_TTL_MS},201,headers);
 }
 const match=url.pathname.match(/^\/api\/rooms\/([A-HJ-NP-Z2-9]{6})\/connect$/);
 if(match&&request.headers.get("Upgrade")==="websocket"){const stub=env.CLASSROOM_ROOMS.get(env.CLASSROOM_ROOMS.idFromName(match[1]));return stub.fetch(new Request("https://room.internal/connect", request))}
 return fail("Маршрут не найден.",404,headers);
}};
export class ClassroomRoom {
 constructor(state,env){this.state=state;this.env=env}
 async fetch(request){
  const url=new URL(request.url);
  if(url.pathname==="/_initialize"&&request.method==="POST"){if(await this.state.storage.get("room"))return fail("Комната уже существует.",409);const body=await request.json();await this.state.storage.put("room",body);await this.state.storage.setAlarm(body.expiresAt);return json({ok:true})}
  if(url.pathname!=="/connect"||request.headers.get("Upgrade")!=="websocket")return fail("Маршрут не найден.",404);
  const origin=request.headers.get("Origin")||"",allowed=(this.env.ALLOWED_ORIGIN||ORIGIN_DEFAULT).split(",").map(x=>x.trim());if(origin&&!allowed.includes(origin))return fail("Origin не разрешён.",403);
  const room=await this.state.storage.get("room");if(!room||room.expiresAt<=Date.now())return fail("Комната не найдена или истекла.",410);
  const pair=new WebSocketPair(),client=pair[0],server=pair[1],rateKey=await this.authRateKey(request.headers.get("CF-Connecting-IP")||"unknown");this.state.acceptWebSocket(server);server.serializeAttachment({authenticated:false,role:"",code:"",rateKey});server.send(JSON.stringify({type:"hello",protocol:1}));return new Response(null,{status:101,webSocket:client});
 }
 async authRateKey(ip){
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(ip)));
  return "auth-rate:"+Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,"0")).join("");
 }
 async authAttemptsBlocked(key){
  const record=await this.state.storage.get(key),now=Date.now();
  if(!record)return false;
  if(Number.isSafeInteger(record.blockedUntil)&&record.blockedUntil>now)return true;
  if(!Number.isSafeInteger(record.windowStart)||now-record.windowStart>=AUTH_WINDOW_MS)await this.state.storage.delete(key);
  return false;
 }
 async recordAuthFailure(key){
  const now=Date.now();
  let record=await this.state.storage.get(key);
  if(!record||!Number.isSafeInteger(record.windowStart)||now-record.windowStart>=AUTH_WINDOW_MS)record={windowStart:now,count:0,blockedUntil:0};
  record.count=Math.min(AUTH_MAX_FAILURES,record.count+1);
  if(record.count>=AUTH_MAX_FAILURES)record.blockedUntil=now+AUTH_BLOCK_MS;
  await this.state.storage.put(key,record);
  return record.blockedUntil>now;
 }
 async webSocketMessage(socket,message){
  const raw=typeof message==="string"?message:"";if(!raw||raw.length>MAX_RESULT_BYTES){socket.close(1009,"Payload too large");return}
  let data;try{data=JSON.parse(raw)}catch{socket.close(1003,"Invalid JSON");return}
  const attachment=socket.deserializeAttachment()||{authenticated:false},room=await this.state.storage.get("room");if(!room||room.expiresAt<=Date.now()){socket.close(1008,"Room expired");return}
  if(!attachment.authenticated){
   const rateKey=attachment.rateKey||await this.authRateKey("unknown");
   if(await this.authAttemptsBlocked(rateKey)){socket.close(4003,"Too many authentication attempts");return}
   if(!exactKeys(data,["type","role","token","code"])||data.type!=="auth"||(data.role!=="host"&&data.role!=="learner")){
    const blocked=await this.recordAuthFailure(rateKey);socket.close(blocked?4003:1008,blocked?"Too many authentication attempts":"Authentication required");return
   }
   if(data.role==="host"&&data.token===room.hostToken){attachment.authenticated=true;attachment.role="host";attachment.code=""}
   else if(data.role==="learner"&&validStudentCode(data.code)&&room.participants.includes(data.code)){attachment.authenticated=true;attachment.role="learner";attachment.code=data.code}
   else{const blocked=await this.recordAuthFailure(rateKey);socket.close(blocked?4003:1008,blocked?"Too many authentication attempts":"Invalid room credentials");return}
   await this.state.storage.delete(rateKey);
   if(attachment.role==="learner"){
    // A participant code represents one active browser session. Replacing an old
    // socket prevents duplicate submissions and misleading online indicators.
    for(const existing of this.state.getWebSockets()){
     const current=existing.deserializeAttachment()||{};
     if(existing!==socket&&current.authenticated&&current.role==="learner"&&current.code===attachment.code){
      try{existing.close(4001,"Session replaced")}catch{}
     }
    }
   }
   socket.serializeAttachment(attachment);
   const authenticatedMessage={type:"authenticated",role:attachment.role,roomCode:room.code,title:room.title,assignment:room.assignment,expiresAt:room.expiresAt};
   if(attachment.role==="learner"){authenticatedMessage.team=teamFor(room,attachment.code);authenticatedMessage.tasks=tasksFor(room,attachment.code)}
   socket.send(JSON.stringify(authenticatedMessage));
   if(attachment.role==="learner")this.broadcast({type:"participant",code:attachment.code,online:true},"host");
   if(attachment.role==="host"){socket.send(JSON.stringify({type:"participants",participants:this.onlineParticipants()}));socket.send(JSON.stringify({type:"results",results:room.results||[]}))}
   return;
  }
  if(attachment.role==="host"&&exactKeys(data,["type","teams"])&&data.type==="team-assignments"){
   const teams=validTeamAssignments(data.teams,room.participants);
   if(!teams){socket.send(JSON.stringify({type:"error",message:"Распределение по командам не прошло проверку."}));return}
   room.teams=teams;await this.state.storage.put("room",room);this.broadcastTeamAssignments(room);this.broadcastTaskAssignments(room);
   socket.send(JSON.stringify({type:"team-assignments-saved",version:1}));return;
  }
  if(attachment.role==="host"&&exactKeys(data,["type","tasks"])&&data.type==="task-assignments"){
   const tasks=validTaskAssignments(data.tasks,room.participants);
   if(!tasks){socket.send(JSON.stringify({type:"error",message:"Командные или индивидуальные задания не прошли проверку."}));return}
   room.tasks=tasks;await this.state.storage.put("room",room);this.broadcastTaskAssignments(room);
   socket.send(JSON.stringify({type:"task-assignments-saved",version:1}));return;
  }
  if(attachment.role==="host"&&exactKeys(data,["type","assignment"])&&data.type==="assignment"){
   const assignment=validAssignment(data.assignment);if(!assignment){socket.send(JSON.stringify({type:"error",message:"Задание не прошло проверку."}));return}
   room.assignment=assignment;await this.state.storage.put("room",room);this.broadcast({type:"assignment",assignment},"learner");socket.send(JSON.stringify({type:"assignment-saved",assignmentId:assignment.assignmentId}));return;
  }
  if(attachment.role==="learner"&&exactKeys(data,["type","result"])&&data.type==="result"){
   if(!room.assignment){socket.send(JSON.stringify({type:"error",message:"Преподаватель ещё не выдал задание."}));return}
   const result=validMissionResult(data.result,room.assignment,attachment.code);if(!result){socket.send(JSON.stringify({type:"error",message:"Отчёт не прошёл проверку или не соответствует заданию и коду участника."}));return}
   const results=(room.results||[]).filter(x=>x.studentCode!==attachment.code);results.push({studentCode:attachment.code,receivedAt:Date.now(),result});room.results=results.slice(-MAX_ROOM_PARTICIPANTS);await this.state.storage.put("room",room);
   this.broadcast({type:"result",studentCode:attachment.code,receivedAt:Date.now(),result},"host");socket.send(JSON.stringify({type:"result-received",assignmentId:result.assignmentId}));return;
  }
  if(attachment.role==="host"&&exactKeys(data,["type"])&&data.type==="close"){this.broadcast({type:"room-closed"});for(const client of this.state.getWebSockets()){try{client.close(1008,"Room closed")}catch{}}await this.state.storage.deleteAll();return}
  if(attachment.role==="host"&&exactKeys(data,["type"])&&data.type==="refresh"){socket.send(JSON.stringify({type:"participants",participants:this.onlineParticipants()}));const current=await this.state.storage.get("room");socket.send(JSON.stringify({type:"results",results:current.results||[]}));return}
  socket.send(JSON.stringify({type:"error",message:"Команда не поддерживается."}));
 }
 webSocketClose(socket){const a=socket.deserializeAttachment()||{};if(a.role==="learner"&&a.code&&!this.onlineParticipants().includes(a.code))this.broadcast({type:"participant",code:a.code,online:false},"host")}
 webSocketError(socket){try{socket.close(1011,"Connection error")}catch{}}
 broadcast(message,role){const payload=JSON.stringify(message);for(const socket of this.state.getWebSockets()){const a=socket.deserializeAttachment()||{};if(a.authenticated&&(!role||a.role===role)){try{socket.send(payload)}catch{}}}}
 onlineParticipants(){const online=new Set();for(const socket of this.state.getWebSockets()){const a=socket.deserializeAttachment()||{};if(a.authenticated&&a.role==="learner")online.add(a.code)}return Array.from(online)}
 broadcastTeamAssignments(room){for(const socket of this.state.getWebSockets()){const a=socket.deserializeAttachment()||{};if(a.authenticated&&a.role==="learner"){try{socket.send(JSON.stringify({type:"team-assignment",team:teamFor(room,a.code)}))}catch{}}}}
 broadcastTaskAssignments(room){for(const socket of this.state.getWebSockets()){const a=socket.deserializeAttachment()||{};if(a.authenticated&&a.role==="learner"){try{socket.send(JSON.stringify({type:"learner-tasks",tasks:tasksFor(room,a.code)}))}catch{}}}}
 async alarm(){const room=await this.state.storage.get("room");if(!room)return;for(const socket of this.state.getWebSockets()){try{socket.close(1008,"Room expired")}catch{}}await this.state.storage.deleteAll()}
}
export {validAssignment,validTeamAssignments,validTaskAssignments,validMissionResult,validStudentCode,randomRoomCode,ROOM_CODE_RE};
