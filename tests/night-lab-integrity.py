"""Read-only signed nested laboratory HTML, CSP and local reference audit.
Usage: python tests/night-lab-integrity.py [checkout]
The trusted release pin must be verified independently by tools/release.cjs.
"""
from base64 import b64encode
from collections import Counter
from hashlib import sha256, sha384
from html.parser import HTMLParser
import json
from pathlib import Path
import sys
from urllib.parse import unquote, urljoin, urlsplit

ROOT=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parent.parent
BASE="https://clashroalartemon-max.github.io/first-aid-multitool/"
manifest=json.loads((ROOT/"release.json").read_text())["payload"]
signed={**manifest["files"],**manifest.get("images",{}),**manifest.get("speech",{})}
counts=Counter()
policies=Counter()
referenced=set()

def signed_path(raw,page):
    if raw.startswith("#"):
        return None
    absolute=urlsplit(urljoin(BASE+page,raw))
    site=urlsplit(BASE)
    assert absolute.scheme==site.scheme and absolute.netloc==site.netloc and absolute.path.startswith(site.path), (page,"nonlocal/outside scope",raw)
    assert not absolute.username and not absolute.password, (page,raw,"credentials")
    relative=unquote(absolute.path[len(site.path):])
    if relative.endswith("/") or relative=="":
        relative+="index.html"
    assert relative in signed, (page,"resource absent from signed manifest",raw,relative)
    target=(ROOT/relative).resolve()
    assert target.is_relative_to(ROOT), (page,raw,"outside local checkout")
    data=target.read_bytes()
    assert b64encode(sha256(data).digest()).decode()==signed[relative], (page,relative,"manifest mismatch")
    referenced.add(relative)
    counts["local_reference"]+=1
    return data

class Scan(HTMLParser):
    def __init__(self,page):
        super().__init__(convert_charrefs=True)
        self.page=page
        self.csp=None
        self.scripts=0
        self.map_hash=None
        self.map_body=None
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        assert len(a)==len(attrs), (self.page,"duplicate attribute",tag)
        assert tag not in {"base","iframe","frame","object","embed"}, (self.page,"unexpected embedding/base",tag)
        assert not any(k.startswith("on") for k in a), (self.page,"inline event",tag)
        if tag=="meta" and a.get("http-equiv","").lower()=="content-security-policy":
            assert self.csp is None, (self.page,"duplicate CSP")
            self.csp={}
            for directive in a["content"].split(";"):
                fields=directive.split()
                if not fields:continue
                assert fields[0] not in self.csp, (self.page,"duplicate CSP directive",fields[0])
                self.csp[fields[0]]=set(fields[1:])
            assert self.csp.get("default-src") in [{"'none'"},{"'self'"}], (self.page,"unexpected default-src")
            for key in ["object-src","base-uri","form-action"]:
                assert self.csp.get(key)=={"'none'"}, (self.page,key)
            assert self.csp.get("frame-src",self.csp["default-src"])=={"'none'"},(self.page,"frame-src")
            assert self.csp.get("script-src-attr",self.csp.get("script-src",self.csp["default-src"])) in [{"'none'"},{"'self'"}],(self.page,"inline script attrs")
            connect=self.csp.get("connect-src",self.csp["default-src"])
            assert connect in [{"'none'"},{"'self'"},{"'self'","blob:"}], (self.page,"network policy",connect)
            assert "blob:" not in connect or self.page=="lab/speech/index.html", (self.page,"unexpected blob connect")
            style=self.csp.get("style-src",self.csp["default-src"])
            assert style in [{"'self'"},{"'self'","'unsafe-inline'"}],(self.page,"style CSP")
            assert "'unsafe-inline'" not in style or self.page.startswith("lab/relay/"),(self.page,"non-relay inline CSS")
            # No external origins or wildcard, unsafe-eval or arbitrary schemes.
            # Non-executable data/blob resources are explicitly local.
            allowed={"'none'","'self'","'unsafe-inline'","data:","blob:"}
            for key,values in self.csp.items():
                extra=values-allowed
                if key=="script-src" and self.page=="lab/room/index.html" and extra:
                    assert len(extra)==1 and next(iter(extra)).startswith("'sha256-") and next(iter(extra)).endswith("'"),(self.page,"unexpected import-map CSP hash")
                    self.map_hash=next(iter(extra)).strip("'")
                    extra=set()
                assert not extra,(self.page,"unexpected CSP source",key,extra)
                assert "'unsafe-inline'" not in values or key=="style-src",(self.page,"inline executable directive")
            policies[f"connect={','.join(sorted(connect))}"]+=1
        if tag=="script" and a.get("type")=="importmap":
            assert self.page=="lab/room/index.html" and a=={"type":"importmap"} and self.map_hash and self.map_body is None and not getattr(self,"map_verified",False),(self.page,"unexpected inline import-map")
            self.map_body=""
            return
        is_sri=tag=="script" or tag=="link" and bool({"stylesheet","modulepreload"}&set(a.get("rel","").split()))
        if is_sri:
            assert self.csp is not None,(self.page,"CSP after executable reference")
            if tag=="script":
                assert self.csp.get("script-src")==({"'self'",f"'{self.map_hash}'"} if self.map_hash else {"'self'"}),(self.page,"script CSP")
                self.scripts+=1
            raw=a.get("src") if tag=="script" else a.get("href")
            assert raw,(self.page,"inline script or missing local asset")
            data=signed_path(raw,self.page)
            assert a.get("integrity")=="sha384-"+b64encode(sha384(data).digest()).decode(),(self.page,"missing/wrong SRI",raw)
            counts["sri"]+=1
        for key in ("src","href","poster","action","data"):
            raw=a.get(key)
            if raw and not (is_sri and key in {"src","href"}):
                assert key!="action",(self.page,"unexpected form action")
                assert not raw.startswith(("data:","blob:","javascript:")),(self.page,"embedded URL",raw[:60])
                signed_path(raw,self.page)
        assert "srcset" not in a,(self.page,"srcset requires explicit URL parser")

    def handle_data(self,data):
        if self.map_body is not None and self.map_hash:
            self.map_body+=data
    def handle_endtag(self,tag):
        if tag=="script" and self.map_body is not None and self.map_hash:
            raw=self.map_body
            expected={"integrity":{f"./{x}":"sha384-"+b64encode(sha384(signed_path(x,self.page)).digest()).decode() for x in ("three.module.js","three.core.js")}}
            assert json.loads(raw)==expected and raw==json.dumps(expected,separators=(",",":")),(self.page,"unexpected map data")
            assert self.map_hash=="sha256-"+b64encode(sha256(raw.encode()).digest()).decode(),(self.page,"map CSP mismatch")
            counts["importmap"]+=1
            self.map_body=None
            # Preserve policy hash for subsequent module validation; exact map
            # cardinality counted below per document.
            self.map_verified=True

pages=sorted(ROOT.glob("lab/**/*.html"))
assert pages
for file in pages:
    rel=file.relative_to(ROOT).as_posix()
    assert rel in signed,(rel,"page absent from manifest")
    signed_path(rel,"index.html")
    p=Scan(rel)
    p.feed(file.read_text())
    assert p.csp is not None,(rel,"missing CSP")
    if p.map_hash:
        assert getattr(p,"map_verified",False) and p.map_body is None,(rel,"missing verified import-map")
    counts["pages"]+=1
print(manifest["version"],dict(counts),len(referenced),"unique signed HTML targets",dict(policies))
