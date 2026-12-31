#!/usr/bin/env node
/* Run in a trusted checkout. --sign creates a fresh, one-use key in memory.
   Verification never writes files. Obtain the expected pin independently. */
"use strict";
const fs=require("node:fs");
const crypto=require("node:crypto");
const path=require("node:path");
const assert=require("node:assert/strict");
const bankReview=require("./refresh_bank_review.cjs");
const lessonTopics=require("./lesson_topics.cjs");
process.chdir(path.join(__dirname,".."));
const read=f=>fs.readFileSync(f,"utf8");
const write=(f,data)=>fs.writeFileSync(f,data);
const hash=(file,alg="sha256")=>crypto.createHash(alg).update(fs.readFileSync(file)).digest("base64");
const pin=key=>crypto.createHash("sha256").update(Buffer.from(key,"base64")).digest("hex");
const site="https://clashroalartemon-max.github.io/first-aid-multitool/";
const trust="js/site-trust.js";
const core=JSON.parse(read("sw.js").match(/var CORE = (\[[\s\S]*?\]);/)[1]);
const names=core.filter(x=>x!=="./").map(x=>x.slice(2)).concat("sw.js").sort();
assert.equal(new Set(names).size,names.length);
for(const name of names) {
  assert.ok(/^[a-z0-9._/-]+$/.test(name) && !name.includes("..") && !name.startsWith("/") && fs.statSync(name).isFile(),name);
}
const optional=["media/method","scenarios/media","en/scenarios/media","zh/scenarios/media"]
  .flatMap(dir=>fs.readdirSync(dir).map(name=>dir+"/"+name))
  .filter(name=>name.endsWith(".svg") && !names.includes(name)).sort();
for(const name of optional) assert.match(name,/^[a-z0-9_/-]+\.svg$/);
const speech=fs.readdirSync("lab/speech").filter(n=>/^(?:ru022-\d\d\.bin|worker\.js)$/.test(n)).sort().map(n=>"lab/speech/"+n);
assert.equal(speech.length,13);
const pages=fs.readdirSync(".").filter(f=>f.endsWith(".html")).sort();
assert.deepEqual(pages,names.filter(f=>!f.includes("/")&&f.endsWith(".html")));
const dynamic=names.filter(x=>x.endsWith(".json") || ["js/i18n.js","js/i18n-zh.js"].includes(x));
const hashes=()=>Object.fromEntries(dynamic.map(file=>[file,"sha256-"+hash(file)]));
function pageWithIntegrity(page){
  const html=read(page);
  assert.ok(html.includes('id="site-trust"') && html.includes('src="js/site-trust.js'),page);
  const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/i)[1];
  for(const policy of ["connect-src 'self'","object-src 'none'","frame-src 'none'","form-action 'none'","base-uri 'none'","script-src 'self'","script-src-attr 'none'"]) {
    assert.ok(csp.split(";").some(p=>p.trim()===policy),page+" missing "+policy);
  }
  return html.replace(/<(script|link)\b[^>]*>/gi,(tag,type)=>{
    if(type==="link" && !tag.includes('rel="stylesheet"')) return tag;
    const asset=tag.match(/\b(?:src|href)="([^"?]+)/)?.[1];
    assert.ok(names.includes(asset),page+" unknown resource "+asset);
    if(["intro/motion.js","intro/motion.css","lab/controls.css","css/controls.css","css/side-rails.css","css/atlas.css","css/mobile.css","js/ui.js","js/site-trust.js","css/site-trust.css","js/pwa.js","js/settings.js","js/common.js","js/scenario-lab.js","js/scenario-keys.js",
        "js/lesson-builder.js","js/incident-builder.js","js/learner.js"].includes(asset)){
      const rev=hash(asset).replace(/[^a-zA-Z0-9]/g,"").slice(0,14);
      tag=tag.replace(/((?:src|href)=")[^"]+"/,'$1'+asset+'?v='+rev+'"');
    }
    return tag.replace(/ integrity="[^"]*"/g,"").replace(/\s*\/?>$/,' integrity="sha384-'+hash(asset,"sha384")+'">');
  });
}
function apply(key,sign,version) {
  const gallery="intro/index.html";
  const revision=read(gallery).replace(/<(?:script|link)\b[^>]*>/gi,tag=>{
    const file=tag.match(/(?:src|href)="([a-z]+\.(?:js|css))(?:\?[^"]*)?"/)[1];
    const asset="intro/"+file;
    assert.ok(names.includes(asset),asset);
    const rev=hash(asset).replace(/[^a-zA-Z0-9]/g,"").slice(0,14);
    return tag.replace(/ integrity="[^"]*"/g,"").replace(/((?:href|src)=")[^"]+"/,"$1"+file+"?v="+rev+'"')
      .replace(/>$/, ' integrity="sha384-'+hash(asset,"sha384")+'">');
  });
  if(sign)write(gallery,revision);
  else assert.equal(read(gallery),revision,"Update scene gallery integrity hashes");
  const dataHashes=hashes();
  for(const file of [trust,"sw.js"]){
    let source=read(file).replace(/const publicKey = "[^"]*";/,'const publicKey = "'+key+'";');
    if(file===trust){
      source=source.replace(/const hashes = \{[^\n]*\};/,"const hashes = "+JSON.stringify(dataHashes)+";");
      assert.equal((source.match(/const declaredVersion = "[^"]*";/g)||[]).length,1,"Expected exactly one declared version marker");
      source=source.replace(/const declaredVersion = "[^"]*";/,'const declaredVersion = "'+version+'";');
    }
    assert.ok(source.includes('const publicKey = "'+key+'";'));
    if(sign) write(file,source);
    else assert.equal(source===read(file),true,"Incorrect release pin or data hashes in "+file);
  }
  for(const page of pages) {
    const source=pageWithIntegrity(page).replace(/(<(?:a|strong)[^>]*\bdata-web-release>)[^<]+(<\/(?:a|strong)>)/g,(_match,open,close)=>open+version+close);
    if(sign) write(page,source);
    else assert.equal(read(page)===source,true,"Update integrity hashes in "+page);
  }
}
function verify(expected){
  lessonTopics.verify(process.cwd());
  const {key,payload,signature}=JSON.parse(read("release.json"));
  const fingerprint=pin(key);
  if(expected) assert.equal(fingerprint,expected.toLowerCase(),"Different release key");
  const publicKey=crypto.createPublicKey({key:Buffer.from(key,"base64"),format:"der",type:"spki"});
  assert.equal(publicKey.asymmetricKeyDetails.namedCurve,"prime256v1");
  assert.ok(crypto.verify("sha256",Buffer.from(JSON.stringify(payload)),{key:publicKey,dsaEncoding:"ieee-p1363"},Buffer.from(signature,"base64")),"Invalid release signature");
  assert.equal(payload.site,site);
  assert.equal(payload.format,"first-aid-release-1");
  assert.deepEqual(Object.keys(payload.files),names);
  for(const file of names) assert.equal(hash(file),payload.files[file],"File mismatch in "+file);
  assert.deepEqual(Object.keys(payload.images),optional);
  for(const image of optional) assert.equal(hash(image),payload.images[image],"Image mismatch in "+image);
  assert.deepEqual(Object.keys(payload.speech),speech);
  for(const part of speech)assert.equal(hash(part),payload.speech[part],part);
  bankReview.verify(process.cwd(),names,payload.version);
  apply(key,false,payload.version);
  require("./update_entry.cjs")();
  console.log("Release",payload.version,"verified",names.length,"core files and",optional.length,"on-demand images.",expected?"External pin matches.":"No external pin provided.");
  console.log("SHA-256",fingerprint);
}
if(require.main===module){
  const [action,value]=process.argv.slice(2);
  if(action==="--sign") {
    assert.match(value||"",/^\d{4}\.\d{2}\.\d{2}\.\d{1,4}$/);
    lessonTopics.verify(process.cwd());
    bankReview.refresh(process.cwd(),names,value);
    const pair=crypto.generateKeyPairSync("ec",{namedCurve:"prime256v1"});
    const key=pair.publicKey.export({type:"spki",format:"der"}).toString("base64");
    apply(key,true,value);
    const payload={format:"first-aid-release-1",site,version:value,files:Object.fromEntries(names.map(file=>[file,hash(file)])),
      speech:Object.fromEntries(speech.map(file=>[file,hash(file)])),images:Object.fromEntries(optional.map(file=>[file,hash(file)]))};
    const signature=crypto.sign("sha256",Buffer.from(JSON.stringify(payload)),{key:pair.privateKey,dsaEncoding:"ieee-p1363"}).toString("base64");
    write("release.json",JSON.stringify({key,payload,signature},null,2)+"\n");
    require("./update_entry.cjs")(true);
    verify(pin(key));
  } else {
    assert.equal(action,"--verify","Use --verify [SHA256] or --sign YYYY.MM.DD.N");
    if(value!==undefined)assert.match(value,/^[a-f0-9]{64}$/i);
    verify(value);
  }
}
module.exports={verify};
