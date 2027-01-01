#!/usr/bin/env python3
"""Two independent source archives, two unsigned builds, two fresh signatures."""
from pathlib import Path
import hashlib, json, subprocess, sys, tarfile, tempfile
ROOT = Path(__file__).resolve().parent.parent

def run(*args, cwd=None):
    return subprocess.check_output(args, cwd=cwd or ROOT, text=True)

def sha(path):
    with path.open('rb') as stream: return hashlib.file_digest(stream, 'sha256').hexdigest()

with tempfile.TemporaryDirectory(prefix='first-aid-materials-') as temp:
    base=Path(temp)
    commit=run('git','rev-parse','HEAD').strip()
    releases=[]; packages=[]; records=[]
    for label in ('a','b'):
        out=base/label
        run(sys.executable,'tools/prepare-web-materials.py','--commit',commit,'--out',str(out))
        meta=json.loads((out/'web-materials.json').read_text())
        pack=out/'web-materials.tar'
        assert meta['sourceCommit']==commit and meta['archiveSha256']==sha(pack)
        assert len(meta['files'])==meta['counts']['total'] and 'release.json' not in {m['path'] for m in meta['files']}
        records.append((out/'web-materials.json').read_bytes()); packages.append(sha(pack))
        target=out/'sign-check'; target.mkdir()
        with tarfile.open(pack) as t:
            # All expected file paths are enumerated by the preparation tool;
            # no prior generated release or symlink is allowed.
            assert all(m.isfile() and not m.name.startswith('/') and '..' not in Path(m.name).parts for m in t.getmembers())
            assert [m.name for m in t.getmembers()]==[m['path'] for m in meta['files']]
            t.extractall(target,filter='data')
        for m in meta['files']:
            assert sha(target/m['path'])==m['sha256'],m['path']
        assert not (target/'release.json').exists()
        output=run('node','tools/release.cjs','--sign','2099.01.01.1',cwd=target)
        assert 'External pin matches.' in output
        release=json.loads((target/'release.json').read_text()); releases.append(release)
        pin=hashlib.sha256(__import__('base64').b64decode(release['key'])).hexdigest()
        assert 'External pin matches.' in run('node','tools/release.cjs','--verify',pin,cwd=target)
    assert records[0]==records[1] and packages[0]==packages[1]
    a,b=releases; assert a['key']!=b['key'] and a['signature']!=b['signature']
    x,y=a['payload'],b['payload']; assert x['images']==y['images'] and x['speech']==y['speech'] and x['files'].keys()==y['files'].keys()
    delta={k for k in x['files'] if x['files'][k]!=y['files'][k]}
    assert {'js/site-trust.js','sw.js'}<=delta
    assert all(k in ('js/site-trust.js','sw.js') or ('/' not in k and k.endswith('.html')) for k in delta)
    print('PASS two independent unsigned archives exact:',packages[0],'; fresh verified signatures differ only in key/SRI-bound web assets:',len(delta))

# Small independent Git fixture tests the *preparation* failure boundary.
# Every file below is synthetic, not an actual secret or public release.
with tempfile.TemporaryDirectory(prefix='first-aid-pre-sign-negative-') as temp:
    base=Path(temp); repo=base/'source'; repo.mkdir()
    def fixture_file(rel, text='synthetic'):
        p=repo/rel; p.parent.mkdir(parents=True,exist_ok=True);p.write_text(text)
    def fixture_commit(label):
        run('git','add','-A',cwd=repo)
        run('git','-c','user.name=QA','-c','user.email=qa@example.invalid','commit','-m',label,cwd=repo)
        return run('git','rev-parse','HEAD',cwd=repo).strip()
    run('git','init','-q',cwd=repo)
    fixture_file('tools/prepare-web-materials.py',(ROOT/'tools/prepare-web-materials.py').read_text())
    fixture_file('tools/release.cjs','// synthetic fixture, not signing')
    fixture_file('tools/refresh_bank_review.cjs','// synthetic fixture, not refreshing')
    fixture_file('tools/lesson_topics.cjs','// synthetic fixture, not generating')
    fixture_file('index.html','<p>tracked input</p>')
    fixture_file('sw.js','var CORE = ["./","./index.html","./js/a.js"];')
    fixture_file('js/a.js')
    for rel in ('.nojekyll','robots.txt','sitemap.xml','tools/update_entry.cjs','update/index.html','update/run.js','update/style.css'):fixture_file(rel)
    for n in range(12):fixture_file(f'lab/speech/ru022-{n:02d}.bin')
    fixture_file('lab/speech/worker.js')
    good=fixture_commit('valid tracked fixture')
    fixture_file('index.html','uncommitted change must not enter output')
    def prepare_fixture(sha, out):
        return subprocess.run([sys.executable,str(repo/'tools/prepare-web-materials.py'),'--commit',sha,'--out',str(out)],capture_output=True,text=True)
    out=base/'good'; assert prepare_fixture(good,out).returncode==0
    with tarfile.open(out/'web-materials.tar') as t:assert t.extractfile('index.html').read()==b'<p>tracked input</p>'
    # Existing destination never replaced.
    before=sha(out/'web-materials.tar');assert prepare_fixture(good,out).returncode!=0 and sha(out/'web-materials.tar')==before
    alias=base/'dangling-output'; alias.symlink_to(base/'must-not-be-created', target_is_directory=True)
    assert prepare_fixture(good,alias).returncode!=0 and not (base/'must-not-be-created').exists()
    run('git','restore','index.html',cwd=repo)
    cases=[('missing-speech',lambda:(repo/'lab/speech/ru022-00.bin').rename(repo/'lab/speech/ru022-99.bin')),
           ('missing-host',lambda:(repo/'.nojekyll').unlink()),
           ('missing-map-provenance',lambda:(repo/'tools/refresh_bank_review.cjs').unlink()),
           ('missing-lesson-topics-generator',lambda:(repo/'tools/lesson_topics.cjs').unlink()),
           ('missing-core',lambda:fixture_file('sw.js','var CORE = ["./","./index.html","./js/a.js","./js/zz-missing.js"];')),
           ('unsafe-path',lambda:(fixture_file('js/Fake..js'),fixture_file('sw.js','var CORE = ["./","./index.html","./js/Fake..js"];'))),
           ('unreviewed-key-type',lambda:(fixture_file('js/fixture.key','not a key'),fixture_file('sw.js','var CORE = ["./","./index.html","./js/fixture.key"];')))]
    for name,mutate in cases:
        run('git','reset','--hard',good,cwd=repo) # fixture only, never user worktree
        mutate(); bad=fixture_commit(name); dest=base/name
        result=prepare_fixture(bad,dest)
        assert result.returncode!=0 and not dest.exists(), (name,result.stdout,result.stderr)
    assert not list(base.glob('.web-materials-*')),"failed preparation must leave no staged or final artifact"
    print('PASS exact tracked fixture isolation, existing destination preserved, seven incomplete/unsafe package cases rejected without partial output')
