"""Synthetic fixture tests, no participant data."""
import sys
from io import StringIO
from pathlib import Path
import unittest

root = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root / 'tools'))
from pilot_summary import summary


def calculate(track, text):
    return summary(track, StringIO((root / 'docs/contest' / ('pilot-'+track+'.csv')).read_text()+text))


class Pilot(unittest.TestCase):
    def test_paired(self):
        r = calculate('2','X1,0,4,1,2,1,4\nX2,1,1,1,2,,\nX3,1,1,,,,\n')
        self.assertEqual((r['paired'], r['delta_pp'], r['repeat_pct']), (2,0,25))
        self.assertNotIn('X1',str(r))

    def test_search(self):
        r = calculate('5','X1,1,40,1,29\nX2,0,90,1,48\n')
        self.assertEqual((r['delta_pp'],r['median_seconds_saved']), (50,11))

    def test_reject(self):
        for text in ['X1,1,2,1,2\nx1,0,10,1,2','X1,2,20,1,9','X1,1,,1,5','X1,1,5,0,0','X1,1,0,1,5','X1,1,5,1,0','X1,0,40,1,5','X1,1,91,1,5']:
            with self.assertRaises(ValueError):
                calculate('5',text)

    def test_empty(self):
        self.assertNotIn('delta_pp',calculate('2',''))


if __name__ == '__main__':
    unittest.main()
