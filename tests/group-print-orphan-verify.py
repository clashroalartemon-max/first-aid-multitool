import sys,pathlib,fitz
fail=[];n=0
for p in sorted(pathlib.Path(sys.argv[1]).glob('*.pdf')):
 d=fitz.open(p);n+=1;ts=[' '.join(pg.get_text().split()) for pg in d];all_text=' '.join(ts)
 assert all(abs(pg.rect.width-595.3)<1 and abs(pg.rect.height-841.9)<2 for pg in d)
 assert all(-.1<=b[0]<=b[2]<=pg.rect.width+.1 and -.1<=b[1]<=b[3]<=pg.rect.height+.1 for pg in d for b in pg.get_text('blocks'))
 assert all(x in all_text for x in ['Принято попыток: 2 (всего в сеансе)','Попыток в выбранных условиях: 1.','Сохранено фактов','4 → 4; Δ 0'])
 assert 'Самостоятельно · AB' not in all_text
 assert all_text.count('Парное описательное сравнение')==1
 if not any('Парное описательное сравнение' in t and '4 → 4; Δ 0' in t for t in ts):fail.append(p.name)
 print(p.name,len(d),'pages', 'ORPHAN' if p.name in fail else 'PASS')
assert n==26
print('ORPHANS',len(fail),fail)
if len(sys.argv)>2 and sys.argv[2]=='baseline':assert fail
else:assert not fail
