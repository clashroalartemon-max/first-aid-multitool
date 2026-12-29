"""Package only the verified release. Never modify an HTML file after signing."""
from pathlib import Path
import base64,hashlib,shutil,subprocess,sys,json,re
repo,project=(Path(arg).resolve() for arg in sys.argv[1:3])
assert (repo/'index.html').is_file() and (project/'app/src/main/AndroidManifest.xml').is_file()
subprocess.run(['node','tools/release.cjs','--verify'],cwd=repo,check=True)
meta=json.loads((repo/'release.json').read_text(encoding='utf-8'))['payload']
assets=project/'app/src/main/assets/www'
files={}
for kind in ['files','images','speech']:
 for name,digest in meta[kind].items():
  if not re.fullmatch('[a-zA-Z0-9._/-]+',name) or '..' in name or name.startswith('/') or name in files:raise ValueError(name)
  src=repo/name
  if src.resolve()!=src or base64.b64encode(hashlib.sha256(src.read_bytes()).digest()).decode()!=digest:raise ValueError(name)
  files[name]=digest
files['release.json']=None
if assets.exists():shutil.rmtree(assets)
for name in files:
 out=assets/name
 out.parent.mkdir(exist_ok=True,parents=True)
 shutil.copyfile(repo/name,out)
print(meta['version'],len(files),'verified Android assets')
