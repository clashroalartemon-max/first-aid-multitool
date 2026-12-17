"""Cross-language checks for teaching routes. Does not confer expert approval."""
from pathlib import Path
from collections import Counter
import json

ROOT = Path(__file__).resolve().parents[1]


def audit(base):
    def read(path):
        return json.loads((base / path).read_bytes())

    bank = read('scenarios/bank.json')['items']
    depths, flags, counts = Counter(), [], Counter()
    for case in bank:
        scenes = case['scenes']
        seen = set()

        def walk(key, ancestors, depth):
            assert key not in ancestors, (case['id'], key, 'cycle')
            seen.add(key)
            scene = scenes[key]
            if scene.get('end'):
                if scene.get('continues'):
                    return walk(scene['continues'], ancestors | {key}, depth)
                return {depth}
            paths = set()
            for choice in scene['choices']:
                target = scenes[choice['next']]
                assert target['verdict'] == choice['correct'], (case['id'], key)
                paths.update(walk(choice['next'], ancestors | {key}, depth + 1))
            return paths

        depths[tuple(sorted(walk(case['start'], set(), 0)))] += 1
        assert seen == scenes.keys(), (case['id'], scenes.keys() - seen)
        for key, scene in scenes.items():
            if scene.get('continues'):
                counts['intermediate'] += 1
            elif scene.get('end'):
                counts['terminal'] += 1
            else:
                counts['decisions'] += 1
                counts['options'] += len(scene['choices'])
                if case.get('steps'):
                    assert all('220' in c['source'] for c in scene['choices'])
        if case['id'] in ('s075', 's077', 'k03'):
            answer = next(c for c in scenes[case['start']]['choices'] if c['correct'])
            assert '20' in answer['text'] and '2025' in answer['source'], case['id']
        if case['id'] in ('s085', 'k05'):
            answer = next(c for c in scenes[case['start']]['choices'] if c['correct'])
            assert '112' in answer['text'], case['id']

    alg = read('data/algorithm.json')
    nodes = {n['id'] for n in alg['nodes']}
    flow = {s['node']: [a.get('next') for a in s['answers']] for s in alg['steps']}
    assert all(not v or v in flow for row in flow.values() for v in row)
    # The CPR reassessment loop is intentional. Check entry and exit reachability.
    reachable, exits = {'1'}, {None}
    for _ in flow:
        reachable.update(v for k, row in flow.items() if k in reachable for v in row if v)
        exits.update(k for k, row in flow.items() if any(v in exits for v in row))
    assert reachable == flow.keys() and set(flow) <= exits
    docs = {d['id']: {a['id'] for a in d['articles']} for d in
            (read(it['file']) for it in read('data/npa-list.json')['items'])}
    methods = {}
    for entry in read('data/method-index.json')['articles']:
        page = read(entry['file'])
        assert entry['id'] == page['id']
        methods[page['id']] = len(page['sections'])
        for source in page.get('sources', []):
            url = source.get('href', '')
            if url.startswith('alg.html#node-'):
                assert url.split('node-')[1] in nodes, url
            elif url.startswith('npa.html#'):
                doc, _, article = url.split('#')[1].partition('/')
                if doc not in docs or article and article not in docs[doc]:
                    flags.append(url)
    tests = {}
    for item in read('tests/index.json')['tests']:
        quiz = read('tests/' + item['file'])
        for q in quiz['questions']:
            key = quiz['id'], q['id']
            assert key not in tests
            tests[key] = (q['type'], len(q.get('options', [])), len(q['correct']))
            if not q.get('explanation') or not q.get('source'):
                flags.append(key)
    print(base.name, dict(depths), dict(counts), 'methods', len(methods),
          'nodes', len(nodes), 'steps', len(flow), 'questions', len(tests), 'flags', flags)
    if flags:
        raise ValueError(f'Unresolved references: {flags}')
    return depths, counts, nodes, flow, methods, tests, docs


if __name__ == '__main__':
    ru = audit(ROOT)
    for lang in ('en', 'zh'):
        other = audit(ROOT / lang)
        for label, a, b in zip(('depth','counts','nodes','flow','sections','tests','law'), ru, other):
            if a != b:
                raise ValueError(lang, label, 'differs', [k for k in a if a[k] != b.get(k)] if isinstance(a,dict) else b)
