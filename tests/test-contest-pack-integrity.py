#!/usr/bin/env python3
"""Verify closure with six negative mutations in a disposable fixture only."""
import argparse
import importlib.util
import json
from pathlib import Path
import shutil
import tempfile

p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--root',type=Path,default=Path('.'))
p.add_argument('--expected-pin')
a=p.parse_args(); source=a.root.resolve()
spec=importlib.util.spec_from_file_location('contest_guard', source/'tools/contest_pack_integrity.py')
guard=importlib.util.module_from_spec(spec);spec.loader.exec_module(guard)
manifest,identity=guard.verified_checkout(source,a.expected_pin)
base=guard.audit(source,manifest);assert not base['errors'],base['errors']
print(json.dumps({'baseline':base['version'],'documents':base['documents'],'links':base['local_links'],'fragments':base['fragment_links'],'signed_runtime':len(base['signed_runtime_targets']),'identity':identity},ensure_ascii=False))
with tempfile.TemporaryDirectory(prefix='firstaid-contest-guard-') as temp:
    root=Path(temp)/'fixture';shutil.copytree(source,root,ignore=shutil.ignore_patterns('.git','node_modules','__pycache__'))
    def mutate(name,path,change,expected):
        target=root/path;before=target.read_bytes()
        try:
            changed=change(before.decode('utf-8'));assert changed.encode()!=before,name
            target.write_bytes(changed.encode());errors=guard.audit(root,manifest)['errors']
            assert any(expected in e for e in errors),(name,errors)
            print('PASS reject',name,':',next(e for e in errors if expected in e))
        finally: target.write_bytes(before)
    mutate('missing local target','CONTEST_READINESS.md',lambda s:s+'\n[fixture missing](missing-contest-resource.md)\n','missing local target')
    mutate('missing fragment','CONTEST_READINESS.md',lambda s:s+'\n[fixture missing](docs/contest/README.md#nonexistent-fixture-anchor)\n','missing fragment')
    mutate('unknown scenario ID','docs/contest/README.md',lambda s:s.replace('case=k06','case=missing-fixture-id',1),'unknown scenario ID')
    mutate('tampered signed target','scenarios.html',lambda s:s+'\n<!-- synthetic mutation -->\n','signed runtime bytes differ')
    mutate('nonempty public pilot template','docs/contest/pilot-2.csv',lambda s:s+'\nSYNTHETIC-FIXTURE-ONLY\n','header only')
    mutate('public template marked approval','docs/contest/pilot-freeze-manifest.md',lambda s:s.replace('- [ ] Медицинское','- [x] Медицинское',1),'unchecked external approval gates')
    assert not guard.audit(root,manifest)['errors'],'fixture restored exactly'
print('Contest integrity: six isolated negative mutations rejected; restored baseline PASS.')
