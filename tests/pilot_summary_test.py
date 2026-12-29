"""Synthetic fixture tests, no participant data."""
import json
import subprocess
import sys
import tempfile
from io import StringIO
from pathlib import Path
import unittest

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root / 'tools'))
from pilot_summary import FIELDS, summary, report


def calculate(track, text):
    return summary(track, StringIO(','.join(FIELDS[track])+'\n'+text))


def run_cli(track, lines, *args, legacy=False):
    header = (root / f'docs/contest/pilot-{track}.csv').read_text(encoding='utf-8')
    if legacy:
        header = header.replace(',record_kind', '')
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / 'local-dataset.csv'
        path.write_text(header + lines, encoding='utf-8')
        return subprocess.run(
            [sys.executable, '-B', str(root / 'tools/pilot_summary.py'), track, str(path), *args],
            capture_output=True, text=True, check=False,
        )


class Pilot(unittest.TestCase):
    def test_csv_field_limits_and_multiline(self):
        header = ','.join(FIELDS['5']) + ',record_kind\r'
        row = 'A1,1,"' + (' ' * 4095) + '1",1,20,SYNTHETIC\r'
        self.assertEqual(report('5', StringIO(header + row), 'SYNTHETIC')['enrolled'], 1)
        for size in (4096, 150000):
            bad = 'SECRET1,1,"' + (' ' * size) + '1",1,20,SYNTHETIC\r'
            with self.assertRaisesRegex(ValueError, 'Слишком длинное поле CSV') as e:
                report('5', StringIO(header + bad), 'SYNTHETIC')
            self.assertNotIn('SECRET1', str(e.exception))
        row = 'A1,1,"\r\n10",1,20,SYNTHETIC\r'
        self.assertEqual(report('5', StringIO(header + row), 'SYNTHETIC')['enrolled'], 1)
        with self.assertRaisesRegex(ValueError, 'строку 4: повтор условного кода'):
            report('5', StringIO(header+row+'a1,1,10,1,20,SYNTHETIC\r'), 'SYNTHETIC')

    def test_paired(self):
        r = calculate('2','X1,0,4,1,2,1,4\nX2,1,1,1,2,,\nX3,1,1,,,,\n')
        self.assertEqual((r['paired'], r['delta_pp'], r['repeat_pct']), (2,0,25))
        self.assertNotIn('X1',str(r))

    def test_coverage_separates_unpaired_from_paired_means(self):
        r = calculate('2', 'X1,1,3,2,3,,\nX2,0,4,,,,\nX3,,,1,2,,\n')
        self.assertEqual(r['delta_pp'], 33.33)
        self.assertEqual(r['coverage'], {
            'pre_observed_pct_of_rows': 66.67, 'post_observed_pct_of_rows': 66.67,
            'paired_pct_of_rows': 33.33, 'all_pre_pct': 16.67, 'all_post_pct': 58.33,
            'pre_only_pct': 0, 'post_only_pct': 50,
        })

    def test_repeat_without_complete_pair(self):
        r = calculate('2', 'X1,0,4,1,2,1,4\nX2,1,1,,,3,4\nX3,,,1,2,,\n')
        self.assertEqual((r['enrolled'], r['paired'], r['incomplete']), (3,1,2))
        self.assertEqual((r['repeated'], r['repeat_pct']), (2,50))

    def test_search(self):
        r = calculate('5','X1,1,40,1,29\nX2,0,90,1,48\n')
        self.assertEqual((r['delta_pp'],r['median_seconds_saved']), (50,11))

    def test_search_failure_uses_full_limit(self):
        for row in ('X1,0,17,1,1', 'X1,1,90,0,89', 'X1,0,1,,'):
            with self.subTest(row=row), self.assertRaisesRegex(ValueError, 'Проверьте строку 2'):
                calculate('5', row + '\n')

    def test_search_time_boundaries_preserve_pair_statistics(self):
        r = calculate('5', 'X1,1,1,1,90\nX2,0,90,0,90\nX3,0,90,1,1\nX4,1,90,1,1\nX5,0,90,,\n')
        self.assertEqual((r['enrolled'], r['paired'], r['incomplete']), (5, 4, 1))
        self.assertEqual((r['pre_pct'], r['post_pct'], r['delta_pp']), (50, 75, 25))
        self.assertEqual((r['both_found'], r['median_seconds_saved']), (2, 0))

    def test_excel_semicolon_bom_crlf_and_edge_whitespace(self):
        header = ';'.join(f'"{name}"' for name in FIELDS['5']+['record_kind'])
        text = '\ufeffsep=;\r\n' + header + '\r\n" A1\u00a0";"1";"\u202f10\u2009";"1";"20";"SYNTHETIC"\r\n'
        result = report('5', StringIO(text), 'SYNTHETIC')
        self.assertEqual(result['enrolled'],1)
        self.assertEqual(result['median_seconds_saved'],-10)
        for bad in ('\ufeff'+text, text.replace('A1','A\ufeff1'), text.replace('\u202f10\u2009','\u008510'), text.replace('\u202f10\u2009','1\u00a0000')):
            with self.assertRaises(ValueError):
                report('5',StringIO(bad),'SYNTHETIC')
        duplicate = text + 'a1;1;30;1;20;SYNTHETIC\r\n'
        with self.assertRaisesRegex(ValueError, 'строку 4: повтор условного кода'):
            report('5',StringIO(duplicate),'SYNTHETIC')

    def test_cli_bom_is_not_silently_double_stripped(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)/'excel-fixture.csv'
            header=';'.join(FIELDS['5']+['record_kind'])
            cmd=[sys.executable,'-B',str(root/'tools/pilot_summary.py'),'5',str(path),'--record-kind','SYNTHETIC']
            text='\ufeffsep=;\r\n'+header+'\r\nA1;1;10;1;20;SYNTHETIC\r\n'
            path.write_bytes(text.encode('utf-8'))
            ok=subprocess.run(cmd,capture_output=True,text=True)
            self.assertEqual(ok.returncode,0,ok.stderr);self.assertEqual(json.loads(ok.stdout)['enrolled'],1)
            path.write_bytes(('\ufeff'+text).encode('utf-8'))
            bad=subprocess.run(cmd,capture_output=True,text=True)
            self.assertEqual(bad.returncode,2);self.assertIn('недопустимый символ',bad.stderr);self.assertEqual(bad.stdout,'')

    def test_privacy_safe_specific_diagnostics(self):
        cases = (
            ('5', 'SECRET1,1,5,1,6\nsecret1,1,5,1,6\n', 'повтор условного кода'),
            ('5', 'SECRET1,1,5,1\n', 'ожидается 5 столбцов'),
            ('5', 'SECRET1,PRIVATE,5,1,6\n', 'поле pre_found'),
            ('5', 'SECRET1,1,,1,6\n', 'частично заполнена пара'),
            ('5', 'SECRET1,0,20,1,6\n', 'при неуспехе укажите 90 секунд'),
            ('5', 'SECRET1,1,0,1,6\n', 'знаменатель или время должно быть положительным'),
            ('2', 'SECRET1,3,2,1,2,,\n', 'результат превышает допустимое значение'),
        )
        for track, text, message in cases:
            with self.subTest(message=message), self.assertRaises(ValueError) as ctx:
                calculate(track,text)
            detail = str(ctx.exception)
            self.assertIn(message,detail)
            self.assertNotIn('SECRET',detail.upper())
            self.assertNotIn('PRIVATE',detail.upper())

    def test_reject(self):
        for text in ['X1,1,2,1,2\nx1,0,10,1,2','X1,2,20,1,9','X1,1,,1,5','X1,1,5,0,0','X1,1,91,1,5']:
            with self.assertRaises(ValueError):
                calculate('5',text)

    def test_empty(self):
        r = calculate('2','')
        self.assertIsNone(r['delta_pp'])
        self.assertEqual(r['data_state'], 'NO_RECORDS')


class PilotProvenanceCLI(unittest.TestCase):
    def assert_rejected(self, run, error):
        self.assertEqual(run.returncode, 2, run.stderr)
        self.assertEqual(run.stdout, '')
        self.assertIn(error, run.stderr)
        self.assertNotIn('X1', run.stderr)

    def test_synthetic_and_real_labels_are_not_verification(self):
        for track, row in [('2', 'X1,0,4,1,2,1,4'), ('5', 'X1,1,40,1,29')]:
            for kind in ('SYNTHETIC', 'REAL'):
                with self.subTest(track=track, kind=kind):
                    run = run_cli(track, f'{row},{kind}\n', '--record-kind', kind)
                    self.assertEqual(run.returncode, 0, run.stderr)
                    result = json.loads(run.stdout)
                    expected = calculate(track, row+'\n')
                    small_cells = sorted(k for k, v in expected.items()
                                         if k in ('enrolled','pre_observed','post_observed','paired','incomplete',
                                                  'pre_only','post_only','neither','improved','unchanged','worsened',
                                                  'repeated','paired_repeated','unequal_pair_totals','pre_found_all',
                                                  'post_found_all','pre_not_found_all','post_not_found_all','both_found')
                                         and 0 < v < 5)
                    self.assertEqual(result, dict(expected, schema="pp-pilot-aggregate-2", nomination=track, record_kind=kind, provenance_verified=False, report_scope='LOCAL_DESCRIPTIVE_AGGREGATES', external_approval_required=True, small_sample_warning=True, small_cell_fields=small_cells))
                    self.assertNotIn('X1', run.stdout)
                    self.assertNotIn('local-dataset', run.stdout)

    def test_small_subgroup_with_large_pair_count(self):
        lines = ''.join(f'Q{i},1,4,1,4,{("0,4" if i == 0 else ",")},SYNTHETIC\n'
                        for i in range(10))
        run = run_cli('2', lines, '--record-kind', 'SYNTHETIC')
        self.assertEqual(run.returncode, 0, run.stderr)
        result = json.loads(run.stdout)
        self.assertEqual(result['paired'], 10)
        self.assertTrue(result['small_sample_warning'])
        self.assertEqual(result['small_cell_fields'], ['paired_repeated', 'repeated'])
        self.assertNotIn('Q0', run.stdout)

    def test_cli_rejects_noncanonical_failed_search_time(self):
        self.assert_rejected(
            run_cli('5', 'X1,1,1,0,17,SYNTHETIC\n', '--record-kind', 'SYNTHETIC'),
            'Проверьте строку 2',
        )

    def test_reject_omitted_or_unknown_cli_classification(self):
        self.assert_rejected(run_cli('5', 'X1,1,40,1,29,SYNTHETIC\n'), '--record-kind')
        self.assert_rejected(run_cli('5', 'X1,1,40,1,29,SYNTHETIC\n', '--record-kind', 'UNKNOWN'), 'invalid choice')

    def test_reject_wrong_missing_or_mixed_row_classification(self):
        for rows in (
            'X1,1,40,1,29,SYNTHETIC\n',
            'X1,1,40,1,29,\n',
            'X1,1,40,1,29,UNKNOWN\n',
            'X1,1,40,1,29,REAL\nX2,1,30,1,25,SYNTHETIC\n',
        ):
            with self.subTest(rows=rows):
                self.assert_rejected(run_cli('5', rows, '--record-kind', 'REAL'), 'record_kind')
        self.assert_rejected(run_cli('5', 'X1,1,40,1,29\n', '--record-kind', 'REAL', legacy=True), 'Неверные столбцы')

    def test_empty_template_is_not_a_real_pilot(self):
        synthetic = run_cli('2', '', '--record-kind', 'SYNTHETIC')
        self.assertEqual(synthetic.returncode, 0, synthetic.stderr)
        self.assertEqual(json.loads(synthetic.stdout)['enrolled'], 0)
        self.assert_rejected(run_cli('2', '', '--record-kind', 'REAL'), 'Пустой шаблон')


if __name__ == '__main__':
    unittest.main()
