"""Verify real Chromium PDF page geometry and exact synthetic spreadsheet/clipboard cells.
Run with the directory produced by group-export-print-browser.cjs. Requires PyMuPDF.
No Excel application or physical QR camera is asserted.
"""
import csv,json,sys,pathlib,fitz
p=pathlib.Path(sys.argv[1])
for name in ['groups-filtered','groups-empty-conditions','observer-compare','observer-blank','station-qr']:
 d=fitz.open(p/(name+'.pdf'))
 assert len(d)>0
 for pg in d:
  assert abs(pg.rect.width-595.3)<1 and abs(pg.rect.height-841.9)<2
  assert all(-.1<=b[0]<=b[2]<=pg.rect.width+.1 and -.1<=b[1]<=b[3]<=pg.rect.height+.1 for b in pg.get_text('blocks'))
 texts=[' '.join(pg.get_text().split()) for pg in d];all_text=' '.join(texts)
 if name.startswith('groups'):
  assert 'Принято попыток: 2 (всего в сеансе)' in all_text
  assert 'не гарантия анонимности' in all_text and 'Не публикуйте отчёт' in all_text and 'разности нескольких выгрузок' in all_text
  assert 'Попыток в выбранных условиях: 1.' in all_text
  assert 'Сохранено фактов' in all_text and '4 → 4; Δ 0' in all_text
  assert any('Парное описательное сравнение' in t and '4 → 4; Δ 0' in t for t in texts)
  assert 'Самостоятельно · AB' not in all_text # selected trio only
 elif name=='observer-compare':
  assert 'Листов: 2' in all_text and 'Сопоставимых критериев: 2; совпадения: 1 / 2' in all_text
  assert 'не гарантия анонимности' in all_text and 'Не публикуйте результаты' in all_text
  assert 'нет листа: 16' in all_text and 'Файлы условного наблюдения JSON' not in all_text
 elif name=='observer-blank':
  assert len(d)==1 and 'D01 · наблюдатель A · первая запись' in all_text
  assert all(x in all_text for x in ['Указал источник сообщения','Различил время наблюдения','Не добавил неподтверждённых сведений','Отделил уточнение от первой записи'])
  assert 'Листов: 2' not in all_text
 else:
  assert len(d)==1 and 'ST-K7' in all_text and 'Готовность обеих комнат' not in all_text
  # SVG QR is rendered as vectors; verify the square 42mm block exists, not a camera decode.
  assert any(abs(x['rect'].width-119)<2 and abs(x['rect'].height-119)<2 for x in d[0].get_drawings())
 print('PASS PDF',name,len(d),'A4 pages')
a=list(csv.reader((p/'relay-original.csv').read_text().splitlines(),delimiter=','))
b=list(csv.reader((p/'relay-spreadsheet.csv').read_text(encoding='utf-8-sig').splitlines(),delimiter=';'))
assert (p/'relay-spreadsheet.csv').read_bytes()[:3]==b'\xef\xbb\xbf'
assert a[0]==b[0] and len(a)==len(b) and len(a[0])==13
assert all(x[1:]==y[1:] and 'ID '+x[0]==y[0] for x,y in zip(a[1:],b[1:]))
assert all(not c.lstrip().startswith(('=','+','-','@')) and not any(ch in c for ch in '\r\n\t') for r in b for c in r)
assert any(r[3]=='0' and int(r[4])>0 for r in a[1:]) and any(r[3]=='' and r[4]=='0' for r in a[1:])
copy=(p/'relay-copy.txt').read_text().splitlines()
assert len(copy)==len(a)+1
for shown,row in zip(copy[2:],a[1:]):
 assert shown.split('\t')==[row[2],row[3] or '—',row[4],row[5]]
summary=json.loads((p/'relay-summary.json').read_text())
for row in a[1:]:
 m=summary['exercises'][row[0]]['metrics'][row[1]]
 assert row[2:6]==[m['label'],str(m['numerator']) if m['denominator'] else '',str(m['denominator']),str(m['missing'])]
print('PASS exact canonical and spreadsheet CSV 13 columns, observed zero vs missing, no formula-leading cells, clipboard TSV same display values.')
