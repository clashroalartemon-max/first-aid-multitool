"""Write a local trilingual review workbook source as CSV on stdout."""
import csv
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def records(base):
    def read(path):
        return json.loads((base / path).read_bytes())

    for entry in read('data/method-index.json')['articles']:
        page = read(entry['file'])
        for i, section in enumerate(page['sections'], 1):
            yield f"{page['id']}/{i}", entry['file'], [section, page.get('sources', [])]
    for group in ('steps', 'nodes'):
        for item in read('data/algorithm.json')[group]:
            yield group + '/' + item.get('node',item.get('id')), 'data/algorithm.json', item
    for case in read('scenarios/bank.json')['items']:
        for name, scene in case['scenes'].items():
            for i, answer in enumerate(scene.get('choices', []), 1):
                key = f"{case['id']}/{name}/{i}"
                yield key, 'scenarios/bank.json', [scene['caption'], scene.get('note'), answer,
                                                  case['scenes'][answer['next']]]
    for test in read('tests/index.json')['tests']:
        path = 'tests/' + test['file']
        quiz = read(path)
        for q in quiz['questions']:
            yield quiz['id'] + '/' + q['id'], path, q
    for slug in ('faq','glossary'):
        path = 'data/' + slug + '.json'
        for item in read(path)['items']:
            yield slug + '/' + item['id'], path, item


def export(stream):
    writer = csv.writer(stream)
    writer.writerow(['ID','path','RU','EN','ZH','Приоритет','Источник и страница',
                     'Решение','Обоснование','Эксперт','Дата','Повторная проверка'])
    tables = []
    for path in (ROOT,ROOT/'en',ROOT/'zh'):
        table = {}
        for key, file, value in records(path):
            if key in table:
                raise ValueError(f'Duplicate {key}')
            table[key] = file, json.dumps(value,ensure_ascii=False)
        tables.append(table)
    for other in tables[1:]:
        if tables[0].keys() != other.keys():
            raise ValueError(str(tables[0].keys() ^ other.keys()))
    for key, (file, _) in tables[0].items():
        priority = 'P0' if key.split('/')[0] in {
            'm04','m08','m10','m11','s043','s051','s068','s075','s077','s078','s085','s086',
            's087','s088','s089','k01','k02','k03','k04','k05','k06','k07','k08','steps','nodes'
        } or key in {
            'test-02/q2','test-02/q4','test-02/q6','test-02/q7','test-03/q1','test-03/q6',
            'test-03/q8','test-04/q7','test-04/q10','test-04/q13','test-05/q4',
            'topic-11/s068','topic-11/g35','glossary/okklyuzionnaya-povyazka',
            'glossary/priznaki-zhizni','glossary/slr','glossary/otravlenie'
        } else 'Проверить'
        writer.writerow([key,file,*(t[key][1] for t in tables),priority,*(['']*6)])


if __name__ == '__main__':
    export(sys.stdout)
