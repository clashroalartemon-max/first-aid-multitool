#!/usr/bin/env python3
"""Read-only closure/provenance checks for the public working contest pack.

Checks local links, internal destinations and signed runtime bytes. External
links, educational efficacy, expert decisions and physical-device acceptance
are deliberately outside its scope. The blank templates must stay blank in
this public checkout; real participant data belongs in the approved workflow.
"""
from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import json
from pathlib import Path
import re
import subprocess
from html.parser import HTMLParser
from urllib.parse import parse_qs, unquote, urlsplit

LINK = re.compile(r'(?<!!)\[[^\]\n]+\]\(([^\s)]+)\)')
HEADING = re.compile(r'^#{1,6}\s+(.+?)\s*#*\s*$', re.M)
EXPLICIT_ANCHOR = re.compile(r'\b(?:id|name)=["\']([^"\']+)["\']')


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def slug(text: str) -> str:
    text = re.sub(r'\[([^]]+)\]\([^)]*\)', r'\1', text)
    text = re.sub(r'[^\w\- ]', '', text.lower(), flags=re.U)
    return text.replace(' ', '-')


class Ids(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        self.ids.update(v for k, v in attrs if k in ('id', 'name') and v)


def npa_fragment(root: Path, fragment: str) -> bool:
    parts = fragment.split('/')
    if len(parts) not in (1, 2):
        return False
    entries = json.loads((root / 'data/npa-list.json').read_text())['items']
    for entry in entries:
        data = json.loads((root / entry['file']).read_text())
        if data.get('id') != parts[0]:
            continue
        if len(parts) == 1:
            return True
        # All section IDs are materialized by the existing NPA renderer.
        def contains(value):
            if isinstance(value, dict):
                return value.get('id') == parts[1] or any(contains(v) for v in value.values())
            if isinstance(value, list):
                return any(contains(v) for v in value)
            return False
        return contains(data)
    return False


def has_fragment(root: Path, target: Path, fragment: str) -> bool:
    fragment = unquote(fragment)
    rel = target.relative_to(root).as_posix()
    suffix = target.suffix.lower()
    text = target.read_text(encoding='utf-8-sig')
    if suffix == '.md':
        seen = {}
        anchors = set(EXPLICIT_ANCHOR.findall(text))
        for heading in HEADING.findall(text):
            name = slug(heading)
            nth = seen.get(name, 0)
            seen[name] = nth + 1
            anchors.add(name if nth == 0 else f'{name}-{nth}')
        return fragment in anchors
    if suffix == '.html':
        parser = Ids()
        parser.feed(text)
        return fragment in parser.ids or (rel == 'npa.html' and npa_fragment(root, fragment))
    line = re.fullmatch(r'L([1-9]\d*)(?:-L([1-9]\d*))?', fragment)
    if line:
        first = int(line[1]); last = int(line[2] or first)
        return first <= last <= len(text.splitlines())
    return False


def verified_checkout(root: Path, expected_pin: str | None = None):
    manifest_path = root / 'release.json'
    manifest = json.loads(manifest_path.read_bytes())
    pin = hashlib.sha256(base64.b64decode(manifest['key'], validate=True)).hexdigest()
    if expected_pin and pin != expected_pin.lower():
        raise ValueError('Expected key pin differs from checkout manifest')
    # The explicit pin proves correspondence to the chosen checkout; this is
    # not an independent production trust anchor unless supplied by the caller.
    subprocess.run(['node', 'tools/release.cjs', '--verify', pin], cwd=root, check=True,
                   stdout=subprocess.DEVNULL)
    commit = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=root, check=True,
                            capture_output=True, text=True).stdout.strip()
    return manifest, {'commit':commit, 'pin':pin, 'pin_source':'checkout_manifest_key_sha256',
                      'caller_pin_matched':expected_pin is not None, 'signature_and_local_material_verified':True}


def audit(root: Path, manifest):
    root = root.resolve()
    signed = {k:v for kind in ('files','images','speech') for k,v in manifest['payload'].get(kind,{}).items()}
    docs = [root/'CONTEST_READINESS.md', root/'FINAL_ACCEPTANCE.md', *sorted((root/'docs/contest').rglob('*.md'))]
    local = external = fragments = 0
    errors = []
    runtime = {}
    route_queries = set()
    for file in docs:
        footer = file.relative_to(root).as_posix()
        for href in LINK.findall(file.read_text(encoding='utf-8-sig')):
            parsed = urlsplit(href)
            if parsed.scheme or parsed.netloc:
                external += 1
                continue
            local += 1
            target = (file.parent / unquote(parsed.path)).resolve() if parsed.path else file
            if not target.is_relative_to(root):
                errors.append(f'{footer}: link escapes repository: {href}')
                continue
            if not target.exists():
                errors.append(f'{footer}: missing local target: {href}')
                continue
            rel = target.relative_to(root).as_posix()
            if parsed.fragment:
                fragments += 1
                if not target.is_file() or not has_fragment(root,target,parsed.fragment):
                    errors.append(f'{footer}: missing fragment: {href}')
            if rel in signed and rel not in runtime:
                actual = base64.b64encode(hashlib.sha256(target.read_bytes()).digest()).decode()
                runtime[rel] = actual
                if actual != signed[rel]:
                    errors.append(f'{footer}: signed runtime bytes differ: {rel}')
            if rel in ('scenarios.html','search.html') and parsed.query:
                q = parse_qs(parsed.query)
                route_queries.add((rel,parsed.query))
                if 'case' in q:
                    ids = {x['id'] for x in json.loads((root/'scenarios/bank.json').read_text())['items']}
                    if len(q['case']) != 1 or q['case'][0] not in ids:
                        errors.append(f'{footer}: unknown scenario ID: {href}')
                if 'track' in q and q['track'] != ['chains']:
                    errors.append(f'{footer}: unexpected contest scenario track: {href}')
                if rel == 'search.html' and (not q.get('q') or not q['q'][0].strip()):
                    errors.append(f'{footer}: empty contest search query: {href}')
    pilot_records = {}
    for nom in (2,5):
        with (root/f'docs/contest/pilot-{nom}.csv').open(encoding='utf-8-sig',newline='') as fp:
            rows = [r for r in csv.reader(fp) if any(v.strip() for v in r)]
        pilot_records[str(nom)] = max(0,len(rows)-1)
        if len(rows) != 1:
            errors.append(f'Public pilot template {nom} must contain header only')
    freeze = (root/'docs/contest/pilot-freeze-manifest.md').read_text()
    unchecked = len(re.findall(r'^- \[ \]',freeze,re.M)); checked = len(re.findall(r'^- \[x\]',freeze,re.M|re.I))
    if unchecked != 3 or checked:
        errors.append('Public freeze template must retain three unchecked external approval gates')
    return {'version':manifest['payload']['version'], 'documents':len(docs), 'local_links':local,
            'external_links_not_checked':external,'fragment_links':fragments,'signed_runtime_targets':runtime,
            'contest_route_queries':sorted(route_queries),'pilot_template_rows':pilot_records,
            'freeze_unchecked':unchecked,'freeze_checked':checked,'errors':errors,
            'scope':'exact local technical material only; no external URL, clinical, legal, pilot or physical acceptance claim'}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root',type=Path,default=Path('.'))
    p.add_argument('--expected-pin')
    a = p.parse_args(); root=a.root.resolve()
    manifest, identity=verified_checkout(root,a.expected_pin)
    report=audit(root,manifest);report['identity']=identity
    print(json.dumps(report,indent=2,ensure_ascii=False))
    return bool(report['errors'])


if __name__ == '__main__':
    raise SystemExit(main())
