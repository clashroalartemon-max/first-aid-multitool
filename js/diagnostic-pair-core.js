/* Structural matching only; no clinical or psychometric judgement. */
(function(root){
  "use strict";
  var FILES=new Set(["test-01-obiazannosti.json","test-02-algoritm.json","test-03-slr-and.json","test-04-krovotecheniya.json","test-05-situacii.json"]);
  for(var n=1;n<=16;n++)FILES.add("topic-"+String(n).padStart(2,"0")+".json");
  var TYPES=new Set(["single","multiple","input"]), MAX_ROWS=5000;
  function int(v,min,max){return Number.isSafeInteger(v)&&v>=min&&v<=max;}
  function cmp(a,b){return a<b?-1:a>b?1:0;}
  function hash(seed,text){
    var value=(2166136261^seed)>>>0;
    for(var i=0;i<text.length;i++)value=Math.imul(value^text.charCodeAt(i),16777619)>>>0;
    return value;
  }
  function normalize(rows){
    if(!Array.isArray(rows)||rows.length>MAX_ROWS)throw Error("Invalid question catalogue");
    var seen=new Set();
    return rows.map(function(q){
      if(!q||typeof q!=="object"||!FILES.has(q.file)||typeof q.id!=="string"||!/^[a-zA-Z0-9_-]{1,48}$/.test(q.id)||
        !int(q.topic,1,16)||!int(q.level,1,3)||!TYPES.has(q.type))throw Error("Invalid question identity or metadata");
      // Question IDs such as q1 repeat between source files. Their composite
      // identity is canonical; never use bare IDs to compare forms.
      var key=q.file+"::"+q.id;
      if(seen.has(key))throw Error("Duplicate question identity");seen.add(key);
      return {key:key,file:q.file,id:q.id,topic:q.topic,level:q.level,type:q.type};
    });
  }
  function selection(values,min,max){
    if(!Array.isArray(values)||!values.length||values.some(function(v){return !int(v,min,max);})||new Set(values).size!==values.length)throw Error("Invalid explicit selection");
    return values.slice().sort(function(a,b){return a-b;});
  }
  function build(rows,options){
    if(!options||!int(options.count,8,12))throw Error("Diagnostic length must be 8–12");
    var topics=selection(options.topics,1,16),levels=options.levels===undefined?[1,2,3]:selection(options.levels,1,3);
    var seed=options.seed===undefined?0:options.seed;if(!int(seed,0,4294967295))throw Error("Invalid reproducibility seed");
    var count=options.count,eligible=normalize(rows).filter(function(q){return topics.includes(q.topic)&&levels.includes(q.level);});
    var byTopic=new Map(topics.map(function(t){return [t,new Map()];}));
    eligible.forEach(function(q){
      var key=q.level+"|"+q.type,groups=byTopic.get(q.topic);
      if(!groups.has(key))groups.set(key,[]);groups.get(key).push(q);
    });
    var capacity=[],queues=new Map();
    topics.forEach(function(topic){
      var queuesForTopic=Array.from(byTopic.get(topic).entries()).map(function(entry){
        var stratum=entry[0],members=entry[1].slice().sort(function(a,b){return hash(seed,a.key)-hash(seed,b.key)||cmp(a.key,b.key);});
        var pairs=[];
        for(var i=0;i+1<members.length;i+=2)pairs.push([members[i],members[i+1]]);
        return {stratum:stratum,pairs:pairs,used:0,tie:hash(seed,topic+"|"+stratum)};
      }).filter(function(q){return q.pairs.length>0;});
      var available=queuesForTopic.reduce(function(sum,q){return sum+q.pairs.length;},0);
      capacity.push({topic:topic,pairs:available});queues.set(topic,queuesForTopic);
    });
    var availablePairs=capacity.reduce(function(sum,x){return sum+x.pairs;},0);
    var common={count:count,topics:topics,levels:levels,seed:seed,availablePairs:availablePairs,topicCapacity:capacity};
    function fail(reason){return Object.assign({ok:false,reason:reason},common);}
    if(topics.length>count)return fail("too-many-topics");
    if(capacity.some(function(x){return x.pairs===0;}))return fail("unpaired-topic");
    if(availablePairs<count)return fail("insufficient-pairs");
    var a=[],b=[],mix=new Map();
    // Round-robin across explicitly selected topics. Every selected topic
    // occurs before a second item is drawn for any topic; exhaust a stratum
    // only when alternatives are unavailable. No silent relaxation/recycling.
    while(a.length<count){
      var added=false;
      for(var j=0;j<topics.length&&a.length<count;j++){
        var group=queues.get(topics[j]).filter(function(q){return q.used<q.pairs.length;}).sort(function(x,y){return x.used-y.used||x.tie-y.tie||cmp(x.stratum,y.stratum);})[0];
        if(!group)continue;
        var pair=group.pairs[group.used++],left=pair[0],right=pair[1];
        // Deterministic alternating allocation avoids always assigning the
        // lower hash to form A; reproducible, not randomized trial assignment.
        if((a.length+(seed&1))%2){left=pair[1];right=pair[0];}
        a.push(left);b.push(right);added=true;
        var key=left.topic+"|"+left.level+"|"+left.type;
        if(!mix.has(key))mix.set(key,{topic:left.topic,level:left.level,type:left.type,count:0});
        mix.get(key).count++;
      }
      if(!added)throw Error("Capacity calculation inconsistent");
    }
    return Object.assign({ok:true,identity:"source-file::question-id",matching:"topic-level-response-type",formA:a,formB:b,
      strata:Array.from(mix.values()).sort(function(x,y){return x.topic-y.topic||x.level-y.level||cmp(x.type,y.type);})},common);
  }
  // Base single-situation identities only. Chains and generated routes are
  // deliberately not interchangeable with base cases. This compares only
  // the catalog's declared topic/level, not clinical or psychometric load.
  var SCENARIO_TOPICS=new Set(["pravo","safety","call","bleed","cpr","choke","trauma","burn","poison","water"]);
  function scenarioCatalogue(raw){
    if(!raw||!Array.isArray(raw.topics)||!Array.isArray(raw.items)||raw.items.length>200)throw Error("Invalid scenario catalogue");
    var seenTopics=new Set(),seenIds=new Set();
    var topics=raw.topics.map(function(t){
      if(!t||!SCENARIO_TOPICS.has(t.id)||seenTopics.has(t.id)||typeof t.title!=="string"||!t.title.trim()||t.title.length>160)throw Error("Invalid scenario topic");
      seenTopics.add(t.id);return {id:t.id,title:t.title};
    });
    var cases=[];
    raw.items.forEach(function(q){
      if(!q||typeof q.id!=="string"||seenIds.has(q.id)||!seenTopics.has(q.topic)||!int(q.level,1,3)||
         typeof q.title!=="string"||!q.title.trim()||q.title.length>180||
         !/^(?:s(?:00[1-9]|0[1-9]\d|100)|k0[1-8])$/.test(q.id))throw Error("Invalid scenario identity or metadata");
      seenIds.add(q.id);
      if(q.id.charAt(0)==="s")cases.push({id:q.id,topic:q.topic,level:q.level,title:q.title});
    });
    return {topics:topics,cases:cases.sort(function(a,b){return cmp(a.id,b.id);})};
  }
  function scenarioPair(raw,topic,level,ids){
    var catalogue=scenarioCatalogue(raw);
    if(!SCENARIO_TOPICS.has(topic)||!catalogue.topics.some(function(t){return t.id===topic;})||!int(level,1,3))throw Error("Invalid scenario selection");
    var choices=catalogue.cases.filter(function(q){return q.topic===topic&&q.level===level;}),result={topic:topic,level:level,choices:choices,available:choices.length};
    if(choices.length<2)return Object.assign({ok:false,reason:"insufficient-cases"},result);
    if(!Array.isArray(ids)||ids.length!==2||ids.some(function(id){return typeof id!=="string"||!id;}))return Object.assign({ok:false,reason:"choose-two"},result);
    if(ids[0]===ids[1])return Object.assign({ok:false,reason:"duplicate-case"},result);
    var pair=ids.map(function(id){return choices.find(function(q){return q.id===id;});});
    if(pair.some(function(q){return !q;}))return Object.assign({ok:false,reason:"outside-group"},result);
    return Object.assign({ok:true,pair:pair},result);
  }
  var api={build:build,scenarioCatalogue:scenarioCatalogue,scenarioPair:scenarioPair};
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.PP_DIAGNOSTIC_PAIR=api;
})(typeof window!=="undefined"?window:globalThis);
