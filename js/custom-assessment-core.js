(function (root) {
  "use strict";
  const A = "pp-custom-assessment", K = A + "-key", R = A + "-report";
  function check(ok) { if (!ok) throw new Error("Invalid assessment data"); }
  function object(v) {
    check(v && typeof v === "object" && (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null));
    const keys = Reflect.ownKeys(v);
    check(keys.length <= 50 && keys.every(k => typeof k === "string" && Object.getOwnPropertyDescriptor(v,k).enumerable && Object.hasOwn(Object.getOwnPropertyDescriptor(v,k),"value")));
    return keys;
  }
  function fields(v, expected) {
    const keys = object(v);
    check(keys.length === expected.length && expected.every(k => keys.includes(k)));
  }
  function id(v) {
    check(typeof v === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(v) && !Object.hasOwn(Object.prototype,v));
    return v;
  }
  function str(v,n) {
    check(typeof v === "string" && v.length <= n && v.trim() && !/[\u0000-\u001f\u007f]/.test(v));
    return v.trim();
  }
  function int(v,a,b) { check(Number.isSafeInteger(v) && v >= a && v <= b); return v; }
  function list(v,a,b,f) {
    check(Array.isArray(v) && v.length >= a && v.length <= b && Reflect.ownKeys(v).length === v.length + 1);
    return Array.from({length:v.length}, (_,i) => {
      const d = Object.getOwnPropertyDescriptor(v,String(i));
      check(d && d.enumerable && Object.hasOwn(d,"value")); return f(d.value,i);
    });
  }
  function unique(v) { check(new Set(v.map(o => o.id)).size === v.length); return v; }
  function thresholds(v) {
    fields(v,["pass","good","excellent"]);
    const pass=int(v.pass,1,100), good=int(v.good,pass+1,100), excellent=int(v.excellent,good+1,100);
    return {pass,good,excellent};
  }
  function parseAssignment(v) {
    fields(v,["kind","version","id","title","minutes","questions"]);
    check(v.kind === A && v.version === 1);
    const questions=unique(list(v.questions,1,50,q=>{
      fields(q,["id","text","options"]);
      return {id:id(q.id),text:str(q.text,600),options:unique(list(q.options,2,6,o=>{
        fields(o,["id","text"]); return {id:id(o.id),text:str(o.text,160)};
      }))};
    }));
    return {kind:A,version:1,id:id(v.id),title:str(v.title,120),minutes:int(v.minutes,1,240),questions};
  }
  function choices(v,assignment,all) {
    const keys=object(v), out={};
    if (all) check(keys.length === assignment.questions.length);
    for(const k of keys) {
      id(k); const option=id(v[k]);
      if(assignment) {
        const q=assignment.questions.find(q=>q.id===k);
        check(q && q.options.some(o=>o.id===option));
      }
      out[k]=option;
    }
    return out;
  }
  function parseKey(v) {
    fields(v,["kind","version","assignment","thresholds","correct"]);
    check(v.kind === K && v.version === 1);
    const assignment=parseAssignment(v.assignment);
    return {kind:K,version:1,assignment,thresholds:thresholds(v.thresholds),correct:choices(v.correct,assignment,true)};
  }
  function create(v) {
    fields(v,["id","title","minutes","thresholds","questions"]);
    const correct={};
    const questions=list(v.questions,1,50,(q,i)=>{
      fields(q,["text","options","correct"]);
      const qid="q"+(i+1), right=int(q.correct,0,5);
      const opts=list(q.options,2,6,(s,j)=>({text:str(s,160),right:j===right}));
      check(right<opts.length && new Set(opts.map(o=>o.text.toLowerCase())).size===opts.length);
      for(let j=opts.length-1;j>0;j--) {
        const k=Math.floor(Math.random()*(j+1)); [opts[j],opts[k]]=[opts[k],opts[j]];
      }
      const options=opts.map((o,j)=>{
        const id="o"+(j+1);
        if(o.right) correct[qid]=id;
        return {id,text:o.text};
      });
      return {id:qid,text:str(q.text,600),options};
    });
    const key=parseKey({kind:K,version:1,assignment:{kind:A,version:1,id:v.id,title:v.title,minutes:v.minutes,questions},thresholds:v.thresholds,correct});
    return {assignment:parseAssignment(key.assignment),key};
  }
  function learnerCode(value) {
    check(typeof value === "string" && /^[\p{L}\p{N}._-]{1,24}$/u.test(value));
    return value;
  }
  function parseReport(v) {
    fields(v,["kind","version","assignmentId","code","startedAt","finishedAt","status","answers"]);
    check(v.kind===R && v.version===1 && (v.status==="completed" || v.status==="expired"));
    const startedAt=int(v.startedAt,0,8640000000000000), finishedAt=int(v.finishedAt,startedAt,8640000000000000);
    learnerCode(v.code);
    return {kind:R,version:1,assignmentId:id(v.assignmentId),code:v.code,startedAt,finishedAt,status:v.status,answers:choices(v.answers)};
  }
  // These checks enforce consistency only. A local file cannot establish identity or a trusted clock.
  function validateReport(a,r) {
    check(a.id===r.assignmentId);
    const elapsed=r.finishedAt-r.startedAt, limit=a.minutes*60000;
    check(r.status==="expired" ? elapsed>=limit : elapsed<=limit);
    choices(r.answers,a,false);
  }
  function makeReport(assignment,v) {
    const a=parseAssignment(assignment);
    fields(v,["code","startedAt","finishedAt","status","answers"]);
    const r=parseReport({kind:R,version:1,assignmentId:a.id,...v});
    validateReport(a,r); return r;
  }
  function grade(key,report) {
    const k=parseKey(key), r=parseReport(report);
    validateReport(k.assignment,r);
    const total=k.assignment.questions.length;
    const score=k.assignment.questions.reduce((n,q)=>n+Number(Object.hasOwn(r.answers,q.id) && r.answers[q.id]===k.correct[q.id]),0);
    const points=score*100, t=k.thresholds;
    return {score,total,percent:Math.round(points/total),grade:points>=t.excellent*total?5:points>=t.good*total?4:points>=t.pass*total?3:2};
  }
  const journalLimit = 250;
  function rowId(row) {
    return row.assignmentId + ":" + row.code.toLowerCase();
  }
  function parseJournal(value) {
    fields(value, ["kind","version","entries"]);
    check(value.kind === A + "-journal" && value.version === 1);
    const seen = new Set();
    return list(value.entries, 0, journalLimit, row => {
      fields(row, ["assignmentId","title","code","status","score","total","percent","grade"]);
      const total = int(row.total, 1, 50), score = int(row.score, 0, total);
      check(row.percent === Math.round(score * 100 / total));
      check(row.status === "completed" || row.status === "expired");
      const entry = {
        assignmentId:id(row.assignmentId), title:str(row.title,120), code:learnerCode(row.code),
        status:row.status, score, total, percent:row.percent, grade:int(row.grade,2,5)
      };
      const key = rowId(entry);
      check(!seen.has(key));
      seen.add(key);
      return entry;
    });
  }
  // A v1 backup contains grades only. Never infer answers or replace a conflicting grade.
  function mergeJournal(entries, value) {
    const current = new Map(entries.map(row => [rowId(row), row]));
    const additions = parseJournal(value).filter(row => {
      const match = current.get(rowId(row));
      if (!match) return true;
      check(Object.keys(row).every(key => match[key] === row[key]));
      return false;
    });
    check(entries.length + additions.length <= journalLimit);
    return additions.concat(entries);
  }
  const api=Object.freeze({create,parseAssignment,parseKey,parseReport,makeReport,grade,
    journalLimit,parseJournal,mergeJournal});
  if(typeof module==="object" && module.exports) module.exports=api;
  else root.PP_CUSTOM_ASSESSMENT=api;
})(typeof globalThis === "object" ? globalThis : this);
