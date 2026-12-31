from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts' / 'ci'))
from workflow_policy import compare


def sample(row=0, path='a.yml', feature='sample'):
    return {'ident': 'rule', 'locations': [{
        'symbolic': {'kind': 'Primary', 'key': {'Local': {'verbatim_path': path}}},
        'concrete': {'feature': feature, 'location': {'start_point': {'row': row}}},
    }]}


class PolicyTests(unittest.TestCase):
    def test_existing_line_shift(self):
        self.assertEqual(list(compare([sample()], [sample(15)])), [])

    def test_removed(self):
        self.assertEqual(list(compare([sample()], [])), [])

    def test_extra_occurrence(self):
        self.assertEqual(list(compare([sample()], [sample(), sample(5)])), [('rule', 'a.yml', 6)])

    def test_different_file(self):
        self.assertEqual(list(compare([sample()], [sample(path='b.yml')])), [('rule', 'b.yml', 1)])

    def test_changed_feature(self):
        self.assertEqual(list(compare([sample()], [sample(feature='changed')])), [('rule', 'a.yml', 1)])

    def test_unexpected_report_shape_fails(self):
        with self.assertRaisesRegex(ValueError, "Unexpected zizmor JSON"):
            list(compare([], [{}]))
        with self.assertRaisesRegex(ValueError, "Unexpected zizmor JSON"):
            list(compare([], [{'locations': []}]))


if __name__ == '__main__':
    unittest.main()
