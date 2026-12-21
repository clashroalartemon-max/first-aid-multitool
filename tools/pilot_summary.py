"""Aggregate contest pilot forms locally. No row identifiers in output."""
import csv
import re
import argparse
import json
from statistics import mean, median
from pathlib import Path

RECORD_KINDS = ('SYNTHETIC', 'REAL')
FIELDS = {
    '2': 'code,pre_correct,pre_total,post_correct,post_total,repeat_correct,repeat_total'.split(','),
    '5': 'code,pre_found,pre_seconds,post_found,post_seconds'.split(','),
}


def summary(track, stream):
    """Numeric API for the original schema; it does not assert provenance."""
    return _summary(track, stream)


def _summary(track, stream, record_kind=None):
    if track not in FIELDS:
        raise ValueError('Ожидается номер 2 или 5')
    header = FIELDS[track]
    expected_header = header + ['record_kind'] if record_kind is not None else header
    rows = csv.DictReader(stream)
    if rows.fieldnames != expected_header:
        raise ValueError('Неверные столбцы; для CLI используйте шаблон с record_kind')
    seen, pairs, repeat, times = set(), [], [], []
    for i, row in enumerate(rows, 2):
        def require(condition):
            if not condition:
                raise ValueError(f'Проверьте строку {i}')
        require(None not in row and None not in row.values())
        if record_kind is not None and row['record_kind'] != record_kind:
            raise ValueError(f'Строка {i}: record_kind не совпадает с --record-kind')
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
                require(b <= 90 and (a == 1 or b == 90))
            scores.append(100*a/b if track == '2' else 100*a)
        if track == '2' and scores[2] is not None:
            repeat.append(scores[2])
        if None in scores[:2]:
            continue
        pairs.append(scores[:2])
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


def main():
    parser = argparse.ArgumentParser(description='Локальный расчёт. Маркировка не подтверждает происхождение данных.')
    parser.add_argument('track', choices=tuple(FIELDS))
    parser.add_argument('csv_path', type=Path)
    parser.add_argument('--record-kind', choices=RECORD_KINDS, required=True)
    args = parser.parse_args()
    try:
        with args.csv_path.open(encoding='utf-8-sig', newline='') as stream:
            result = _summary(args.track, stream, args.record_kind)
    except (OSError, UnicodeError, csv.Error):
        parser.error('Не удалось прочитать CSV')
    except ValueError as error:
        parser.error(str(error))
    if args.record_kind == 'REAL' and not result['enrolled']:
        parser.error('Пустой шаблон нельзя представить как реальную апробацию')
    report = dict(nomination=args.track, record_kind=args.record_kind, provenance_verified=False)
    report.update(result)
    print(json.dumps(report, ensure_ascii=False))


if __name__ == '__main__':
    main()
