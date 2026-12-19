/* Offline scenario assignments. The teacher keeps a password-protected
   private key and the scoring rules. Each invitation has a separate ticket.
   Public course material is not a trusted client or proof of identity. */
(function (root) {
  "use strict";
  const enc = new TextEncoder(), dec = new TextDecoder("utf-8", {fatal:true});
  const rsa = {name:"RSA-OAEP",hash:"SHA-256"};
  const random = n => crypto.getRandomValues(new Uint8Array(n));
  const hex = data => Array.from(data,x=>x.toString(16).padStart(2,"0")).join("");
  const uid = () => hex(random(16));
  const text = (s,max) => typeof s === "string" && s.trim() && s.length <= max;
  const integer = (v,lo,hi) => Number.isInteger(v) && v >= lo && v <= hi;
  const id = s => typeof s === "string" && /^[0-9a-f]{32}$/.test(s);
  function check(condition, message) {
    if (!condition) throw new Error(message || "Неверный формат файла.");
  }
  function exact(obj,keys) {
    check(obj && typeof obj === "object" && !Array.isArray(obj) &&
      Object.keys(obj).length===keys.split(" ").length && keys.split(" ").every(k=>Object.prototype.hasOwnProperty.call(obj,k)));
  }
  function base64(bytes) {
    let binary = "";
    bytes = new Uint8Array(bytes);
    for (let i=0;i<bytes.length;i+=16384) binary += String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(binary);
  }
  function bytes(s) {
    check(typeof s === "string");
    const a = Uint8Array.from(atob(s),x=>x.charCodeAt(0));
    check(base64(a) === s);
    return a;
  }
  function key(raw) {
    return crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"]);
  }
  async function seal(k,context,value) {
    const iv = random(12);
    const data = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(context)},k,enc.encode(JSON.stringify(value)));
    return {iv:base64(iv),data:base64(data)};
  }
  async function open(k,context,box) {
    exact(box,"iv data");
    check(text(box.iv,16) && text(box.data,1000000));
    const iv = bytes(box.iv);
    check(iv.length === 12);
    const data = await crypto.subtle.decrypt({name:"AES-GCM",iv,additionalData:enc.encode(context)},k,bytes(box.data));
    return JSON.parse(dec.decode(data));
  }
  async function passwordKey(password,salt) {
    const raw = await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);
    return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",iterations:600000,salt},raw,
      {name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
  }
  function validate(work,privateView) {
    exact(work,privateView?"title minutes ids rules":"title minutes ids publicKey");
    check(work && text(work.title,100) && integer(work.minutes,1,240));
    check(Array.isArray(work.ids) && integer(work.ids.length,1,50) &&
      new Set(work.ids).size===work.ids.length && work.ids.every(x=>typeof x==="string" && /^[skr]\d{2,3}$/.test(x)));
    if (privateView) check(Array.isArray(work.rules) && work.rules.length === work.ids.length && work.rules.every(steps=>
      Array.isArray(steps) && integer(steps.length,1,5) && steps.every(pair=>Array.isArray(pair) && pair.length===2 && integer(pair[0],2,10) && integer(pair[1],0,pair[0]-1))));
  }
  function assess(work,answers,status) {
    validate(work,true);
    const rules = work.rules.flat();
    check(Array.isArray(answers) && answers.length<=rules.length);
    check(status!=="submitted" || answers.length===rules.length);
    answers.forEach((v,i)=>check(integer(v,0,rules[i][0]-1)));
    const earned = rules.map(([,correct],i)=>Number(answers[i]===correct));
    return {max:rules.length,points:earned.reduce((a,b)=>a+b,0),earned};
  }
  function roster(codes) {
    check(Array.isArray(codes) && integer(codes.length,1,100) && new Set(codes).size===codes.length &&
      codes.every(c=>typeof c==="string" && /^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,39}$/u.test(c)),
      "Укажите от 1 до 100 разных кодов участников. Допустимы буквы, цифры, точка, дефис и подчёркивание.");
  }
  // The slot identifier is public. The 128-bit access key is delivered privately.
  function accessKey(token) {
    check(id(token));
    return key(Uint8Array.from(token.match(/../g),s=>parseInt(s,16)));
  }
  async function fingerprint(body) {
    return hex(new Uint8Array(await crypto.subtle.digest("SHA-256",enc.encode(JSON.stringify(body)))));
  }
  async function create(work,codes,password) {
    validate(work,true);
    roster(codes);
    check(text(password,200) && password.length>=12,"Задайте пароль длиной от 12 до 200 символов.");
    const exam = uid(), raw = random(32), salt = random(16);
    const pair = await crypto.subtle.generateKey({...rsa,modulusLength:3072,publicExponent:new Uint8Array([1,0,1])},
      true,["encrypt","decrypt"]);
    const publicKey = base64(await crypto.subtle.exportKey("spki",pair.publicKey));
    const privateKey = base64(await crypto.subtle.exportKey("pkcs8",pair.privateKey));
    const body = await seal(await key(raw),"paper:"+exam,{title:work.title,minutes:work.minutes,ids:work.ids,publicKey});
    const digest = await fingerprint(body);
    const members = codes.map((code,i)=>({code,slot:i+1,token:uid(),ticket:uid()}));
    const slots = await Promise.all(members.map(async m=>seal(await accessKey(m.token),"slot:"+exam+":"+m.slot,
      {digest,code:m.code,ticket:m.ticket,raw:base64(raw)})));
    const paper = {kind:"pp-scenario-paper-v1",exam,body,slots};
    const data = {work,privateKey,members,paper};
    const box = await seal(await passwordKey(password,salt),"vault:"+exam,data);
    return {kind:"pp-scenario-vault-v1",exam,salt:base64(salt),box};
  }
  async function unlock(vault,password) {
    try {
      exact(vault,"kind exam salt box");
      check(vault.kind==="pp-scenario-vault-v1" && id(vault.exam));
      check(text(password,200) && password.length>=12 && text(vault.salt,24) && bytes(vault.salt).length===16);
      const data = await open(await passwordKey(password,bytes(vault.salt)),"vault:"+vault.exam,vault.box);
      exact(data,"work privateKey members paper");
      validate(data.work,true);
      check(Array.isArray(data.members) && text(data.privateKey,8192));
      validatePaper(data.paper);
      check(data.paper.slots.length===data.members.length);
      roster(data.members.map(m=>m.code));
      check(data.paper.exam===vault.exam && data.members.every((m,i)=>m.slot===i+1 && id(m.token) && id(m.ticket)));
      const secret = await crypto.subtle.importKey("pkcs8",bytes(data.privateKey),rsa,false,["decrypt"]);
      return {work:data.work,secret,members:data.members,paper:data.paper};
    } catch (_) { throw new Error("Проверьте пароль и файл преподавателя."); }
  }
  function validatePaper(paper){
    exact(paper,"kind exam body slots");
    check(paper.kind==="pp-scenario-paper-v1" && id(paper.exam) && Array.isArray(paper.slots) && integer(paper.slots.length,1,100));
    paper.slots.forEach(slot=>exact(slot,"iv data"));
    exact(paper.body,"iv data");
  }
  async function join(paper,code) {
    try {
      validatePaper(paper);
      check(text(code,40));
      const parts = /^(\d{1,3})-([a-f0-9]{32})$/.exec(code.trim().toLowerCase());
      const slot = Number(parts[1]), exam = paper.exam;
      check(integer(slot,1,paper.slots.length));
      const invite = await open(await accessKey(parts[2]),"slot:"+exam+":"+slot,paper.slots[slot-1]);
      exact(invite,"digest code ticket raw");
      check(text(invite.raw,44) && bytes(invite.raw).length===32);
      roster([invite.code]);
      check(id(invite.ticket) && invite.digest===await fingerprint(paper.body));
      const work = await open(await key(bytes(invite.raw)),"paper:"+exam,paper.body);
      validate(work,false);
      check(text(work.publicKey,1024));
      const publicKey = await crypto.subtle.importKey("spki",bytes(work.publicKey),rsa,false,["encrypt"]);
      check(publicKey.algorithm.modulusLength===3072);
      return {exam,slot,code:invite.code,ticket:invite.ticket,work,publicKey};
    } catch (_) { throw new Error("Личный ключ не подходит или файл задания повреждён."); }
  }
  // The random ticket is inside the authenticated ciphertext. Neither the
  // public RSA key nor a different participant's ticket authorises a result.
  async function finish(session,answers,status,seconds) {
    const raw = random(32), exam = session.exam;
    const wrapped = base64(await crypto.subtle.encrypt({name:"RSA-OAEP"},session.publicKey,raw));
    const box = await seal(await key(raw),"receipt:"+exam+":"+wrapped,
      {code:session.code,ticket:session.ticket,answers,status,seconds});
    return {kind:"pp-scenario-sealed-v1",exam,wrapped,box};
  }
  async function verify(teacher,receipt,expected) {
    let data;
    try {
      exact(receipt,"kind exam wrapped box");
      check(receipt.kind==="pp-scenario-sealed-v1" && receipt.exam===teacher.paper.exam);
      check(text(receipt.wrapped,512) && bytes(receipt.wrapped).length===384 && text(receipt.box.data,8192));
      const raw = await crypto.subtle.decrypt({name:"RSA-OAEP"},teacher.secret,bytes(receipt.wrapped));
      check(raw.byteLength===32);
      data = await open(await key(raw),"receipt:"+receipt.exam+":"+receipt.wrapped,receipt.box);
      exact(data,"code ticket answers status seconds");
      check(teacher.members.some(m=>m.code===data.code && m.ticket===data.ticket));
      check(["submitted","timeout","void"].includes(data.status) && integer(data.seconds,0,teacher.work.minutes*60));
      if (data.status==="timeout") check(data.seconds===teacher.work.minutes*60);
      if (data.status==="submitted") check(data.seconds<teacher.work.minutes*60);
      if (data.status==="void") check(data.answers===null);
    } catch (_) { throw new Error("Не удалось подтвердить результат. Проверьте целостность файла и выбранную работу."); }
    check(data.code===expected,"Этот результат принадлежит другому участнику. Файл отклонён.");
    const score = data.status==="void" ? {} : assess(teacher.work,data.answers,data.status);
    return {...score,status:data.status,seconds:data.seconds,code:data.code,answers:data.answers};
  }
  root.PP_SCENARIO_KEYS = {create,unlock,join,finish,verify};
})(globalThis);
