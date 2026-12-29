"""Aggregate contest pilot forms locally. No row identifiers in output."""
import csv
import re
import argparse
import json
import math
from io import StringIO
from statistics import median
from pathlib import Path

RECORD_KINDS = ('SYNTHETIC', 'REAL')
FIELDS = {
    '2': 'code,pre_correct,pre_total,post_correct,post_total,repeat_correct,repeat_total'.split(','),
    '5': 'code,pre_found,pre_seconds,post_found,post_seconds'.split(','),
}
MAX_BYTES = 1024 * 1024
MAX_ROWS = 10000
MAX_CELL_CHARS = 4096
CELL_EDGE_SPACE = " \t\r\n\u00a0\u2007\u2009\u202f"


def summary(track, stream):
    """Numeric API for the original schema; it does not assert provenance."""
    return _summary(track, stream)


def _round2(value):
    # Same symmetric half-away rounding rule as the offline browser calculator.
    # Tiny tolerance avoids a platform-dependent last bit at a decimal midpoint.
    v = math.floor(abs(value) * 100 + 0.5 + 1e-9) / 100
    return -v if value < 0 and v else v


def _mean(values):
    return _round2(sum(values) / len(values)) if values else None


def _check_cell_lengths(content, delimiter):
    """Bound even malformed/padded cells before csv.reader allocates them.

    Keep csv.reader as syntax authority; this scanner only measures decoded
    field length (doubled quotes count once; quoted line breaks count).
    """
    i = count = 0
    quoted = False
    at_start = True
    while i < len(content):
        c = content[i]
        if quoted:
            if c == '"':
                if i + 1 < len(content) and content[i + 1] == '"':
                    count += 1
                    i += 1
                else:
                    quoted = False
            else:
                count += 1
        elif c == delimiter or c in '\r\n':
            count = 0
            at_start = True
        elif c == '"' and at_start:
            quoted = True
            at_start = False
        else:
            at_start = False
            count += 1
        if count > MAX_CELL_CHARS:
            raise ValueError('Слишком длинное поле CSV: максимум 4096 символов')
        i += 1


def _summary(track, stream, record_kind=None):
    if track not in FIELDS:
        raise ValueError('Ожидается номер 2 или 5')
    if record_kind not in (None, *RECORD_KINDS):
        raise ValueError('record_kind должен быть REAL или SYNTHETIC')
    header = FIELDS[track]
    expected_header = header + ['record_kind'] if record_kind is not None else header
    content = stream.read(MAX_BYTES + 1)
    if len(content.encode('utf-8')) > MAX_BYTES:
        raise ValueError('Файл превышает 1 МиБ')
    # We intentionally accept one optional leading UTF-8 BOM, never embedded
    # or repeated BOMs. The caller must decode without silently stripping it.
    if content.startswith('\ufeff'):
        content = content[1:]
    if '\x00' in content or '\ufeff' in content:
        raise ValueError('CSV содержит недопустимый символ')
    # Excel locale may export semicolon-separated CSV. Only an exact known
    # header (or an explicit Excel sep directive followed by that header)
    # selects the delimiter; no heuristic recovery of arbitrary columns.
    directive = re.match(r'\Asep=([,;])(?:\r\n|\n|\r)', content)
    line_offset = 1 if directive else 0
    delimiters = (directive.group(1),) if directive else (',', ';')
    if directive:
        content = content[directive.end():]
    rows = None
    for delimiter in delimiters:
        candidate = csv.reader(StringIO(content, newline=''), strict=True, delimiter=delimiter)
        try:
            header_row = next(candidate, None)
        except csv.Error:
            continue
        if header_row == expected_header:
            rows = candidate
            break
    if rows is None:
        raise ValueError('Неверные столбцы; для CLI используйте шаблон с record_kind')
    _check_cell_lengths(content, delimiter)
    seen, pairs, repeat, times = set(), [], [], []
    pre_values, post_values, pre_only_values, post_only_values = [], [], [], []
    pre_count = post_count = pre_only = post_only = neither = 0
    improved = unchanged = worsened = unequal_totals = 0
    pre_found = post_found = paired_repeat = 0
    while True:
        i = rows.line_num + 1 + line_offset
        row = next(rows, None)
        if row is None:
            break
        if not row:  # A genuinely blank physical record, not a row of empty fields.
            continue

        def require(condition, reason):
            if not condition:
                # Every reason is a fixed schema label, never a supplied value.
                raise ValueError(f'Проверьте строку {i}: {reason}')
        if len(seen) >= MAX_ROWS:
            raise ValueError('Допустимо не более 10000 строк наблюдений')
        require(len(row) == len(expected_header), f'ожидается {len(expected_header)} столбцов')
        if record_kind is not None and row[-1] != record_kind:
            raise ValueError(f'Строка {i}: record_kind не совпадает с --record-kind')
        raw_code = row[0].strip(CELL_EDGE_SPACE)
        # Restrict before case normalization (e.g. Unicode ß must not become SS).
        require(re.fullmatch(r'[a-zA-Z0-9_-]{2,16}', raw_code), 'недопустимый формат условного кода')
        code = raw_code.upper()
        require(code not in seen, 'повтор условного кода без учёта регистра')
        seen.add(code)
        values = []
        for field, raw in zip(header[1:], row[1:len(header)]):
            raw = raw.strip(CELL_EDGE_SPACE)
            require(not raw or re.fullmatch('[0-9]{1,6}', raw), f'поле {field} должно быть целым неотрицательным числом или пустым')
            values.append(int(raw) if raw else None)
        scores = []
        for stage, (a, b) in enumerate(zip(values[::2], values[1::2])):
            stage_label = ('вход', 'итог', 'повтор')[stage]
            if a is None and b is None:
                scores.append(None)
                continue
            require(a is not None and b is not None, f'частично заполнена пара полей ({stage_label})')
            require(b > 0, f'знаменатель или время должно быть положительным ({stage_label})')
            require(a <= (b if track == '2' else 1), f'результат превышает допустимое значение ({stage_label})')
            if track == '5':
                require(b <= 90, f'время превышает 90 секунд ({stage_label})')
                require(a == 1 or b == 90, f'при неуспехе укажите 90 секунд ({stage_label})')
            scores.append(100 * a / b if track == '2' else 100 * a)
        has_pre, has_post = scores[0] is not None, scores[1] is not None
        pre_count += has_pre
        post_count += has_post
        pre_only += has_pre and not has_post
        post_only += has_post and not has_pre
        neither += not has_pre and not has_post
        if has_pre:
            pre_values.append(scores[0])
            if not has_post:
                pre_only_values.append(scores[0])
        if has_post:
            post_values.append(scores[1])
            if not has_pre:
                post_only_values.append(scores[1])
        if track == '2' and scores[2] is not None:
            repeat.append(scores[2])
        if track == '5':
            pre_found += values[0] == 1
            post_found += values[2] == 1
        if not (has_pre and has_post):
            continue
        pairs.append(scores[:2])
        # Compare exact fractions instead of rounded percentages.
        relation = values[2] * values[1] - values[0] * values[3] if track == '2' else values[2] - values[0]
        improved += relation > 0
        unchanged += relation == 0
        worsened += relation < 0
        if track == '2':
            unequal_totals += values[1] != values[3]
            paired_repeat += scores[2] is not None
        elif scores[:2] == [100, 100]:
            times.append(values[1] - values[3])
    out = dict(enrolled=len(seen), paired=len(pairs), incomplete=len(seen)-len(pairs),
               pre_observed=pre_count, post_observed=post_count,
               pre_only=pre_only, post_only=post_only, neither=neither,
               pre_pct=_mean([a for a, b in pairs]),
               post_pct=_mean([b for a, b in pairs]),
               delta_pp=_mean([b - a for a, b in pairs]),
               improved=improved, unchanged=unchanged, worsened=worsened)
    if track == '2':
        out.update(repeated=len(repeat), repeat_pct=_mean(repeat), paired_repeated=paired_repeat,
                   unequal_pair_totals=unequal_totals)
    else:
        out.update(pre_found_all=pre_found, post_found_all=post_found,
                   pre_not_found_all=pre_count-pre_found, post_not_found_all=post_count-post_found,
                   both_found=len(times), median_seconds_saved=median(times) if times else None)
    # These descriptive means identify missingness patterns; they are not a
    # comparable group change and must never be subtracted as an effect.
    out['coverage'] = {
        'pre_observed_pct_of_rows': _round2(100 * pre_count / len(seen)) if seen else None,
        'post_observed_pct_of_rows': _round2(100 * post_count / len(seen)) if seen else None,
        'paired_pct_of_rows': _round2(100 * len(pairs) / len(seen)) if seen else None,
        'all_pre_pct': _mean(pre_values), 'all_post_pct': _mean(post_values),
        'pre_only_pct': _mean(pre_only_values), 'post_only_pct': _mean(post_only_values),
    }
    measured = pre_count or post_count or (len(repeat) if track == '2' else 0)
    out['data_state'] = ('NO_RECORDS' if not seen else 'NO_MEASUREMENTS' if not measured
                         else 'PAIRED_AVAILABLE' if pairs else 'NO_COMPLETE_PAIRS')
    return out


def report(track, stream, kind):
    result = _summary(track, stream, kind)
    if kind == 'REAL' and not result['enrolled']:
        raise ValueError('Пустой шаблон нельзя представить как реальную апробацию')
    # A large overall cohort can still contain a revealing small subgroup.
    # Zero is not a small observed cell; it remains explicitly visible as zero.
    counts = ('enrolled', 'pre_observed', 'post_observed', 'paired', 'incomplete',
              'pre_only', 'post_only', 'neither', 'improved', 'unchanged', 'worsened')
    counts += (('repeated', 'paired_repeated', 'unequal_pair_totals') if track == '2'
               else ('pre_found_all', 'post_found_all', 'pre_not_found_all',
                     'post_not_found_all', 'both_found'))
    small_cells = sorted(field for field in counts if 0 < result[field] < 5)
    return dict(schema='pp-pilot-aggregate-2', nomination=track, record_kind=kind, provenance_verified=False,
                report_scope='LOCAL_DESCRIPTIVE_AGGREGATES', external_approval_required=True,
                small_sample_warning=(result['paired'] < 5 or bool(small_cells)),
                small_cell_fields=small_cells, **result)


def main():
    parser = argparse.ArgumentParser(description='Локальный расчёт. Маркировка не подтверждает происхождение данных.')
    parser.add_argument('track', choices=tuple(FIELDS))
    parser.add_argument('csv_path', type=Path)
    parser.add_argument('--record-kind', choices=RECORD_KINDS, required=True)
    args = parser.parse_args()
    try:
        if args.csv_path.stat().st_size > MAX_BYTES:
            raise ValueError('Файл превышает 1 МиБ')
        with args.csv_path.open(encoding='utf-8', newline='') as stream:
            result = report(args.track, stream, args.record_kind)
    except (OSError, UnicodeError, csv.Error):
        parser.error('Не удалось прочитать CSV')
    except ValueError as error:
        parser.error(str(error))
    print(json.dumps(result, ensure_ascii=False))


if __name__ == '__main__':
    main()
