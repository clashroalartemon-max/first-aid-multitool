"""Aggregate contest pilot forms locally. No row identifiers in output."""
import csv
import re
import sys
import json
from statistics import mean, median
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def summary(track, stream):
    if track not in ('2','5'):
        raise ValueError('Ожидается номер 2 или 5')
    template = ROOT / 'docs' / 'contest' / ('pilot-' + track + '.csv')
    header = template.read_text().strip().split(',')
    rows = csv.DictReader(stream)
    if rows.fieldnames != header:
        raise ValueError('Неверные столбцы')
    seen, pairs, repeat, times = set(), [], [], []
    for i, row in enumerate(rows, 2):
        def require(condition):
            if not condition:
                raise ValueError(f'Проверьте строку {i}')
        require(None not in row and None not in row.values())
        code = row['code'].strip().upper()
        require(re.fullmatch(r'[A-Z0-9_-]{2,16}',code) and code not in seen)
        seen.add(code)
        values = []
        for field in header[1:]:
            raw = row[field].strip()
            require(not raw or re.fullmatch('[0-9]{1,6}',raw))
            values.append(int(raw) if raw else None)
        scores = []
        for a,b in zip(values[::2],values[1::2]):
            if a is None and b is None:
                scores.append(None)
                continue
            require(a is not None and b is not None and b > 0)
            require(a <= (b if track == '2' else 1))
            if track == '5':
                # Search duration is a measured value, never zero or above the
                # pre-registered 90-second task limit (including timeouts).
                require(1 <= b <= 90)
                require(a == 1 or b == 90)
            scores.append(100*a/b if track == '2' else 100*a)
        if None in scores[:2]:
            continue
        pairs.append(scores[:2])
        if track == '2' and scores[2] is not None:
            repeat.append(scores[2])
        if track == '5' and scores[:2] == [100,100]:
            times.append(values[1]-values[3])
    out = dict(enrolled=len(seen), paired=len(pairs), incomplete=len(seen)-len(pairs))
    if pairs:
        out.update(pre_pct=round(mean(a for a,b in pairs),2),
                   post_pct=round(mean(b for a,b in pairs),2),
                   delta_pp=round(mean(b-a for a,b in pairs),2))
    if track == '2':
        out.update(repeated=len(repeat), repeat_pct=round(mean(repeat),2) if repeat else None)
    else:
        out.update(both_found=len(times), median_seconds_saved=median(times) if times else None)
    return out


if __name__ == '__main__':
    if len(sys.argv) != 3:
        sys.exit('python tools/pilot_summary.py 2|5 path.csv')
    with open(sys.argv[2], encoding='utf-8-sig', newline='') as stream:
        print(json.dumps(summary(sys.argv[1], stream), ensure_ascii=False))
