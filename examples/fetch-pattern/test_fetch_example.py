"""Tests for fetch_example.py. Standard library only:

    python3 -m unittest discover -s examples/fetch-pattern -p 'test_*.py'
"""

import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from fetch_example import DAYS, REPEAT_THRESHOLD, shape_heatmap  # noqa: E402


def record(employee, day, kind="missed_clock_in", job="Riverside Office Park"):
    return {"employee": employee, "date": day, "type": kind, "job": job}


class ShapeHeatmap(unittest.TestCase):
    def setUp(self):
        self.sample = json.loads((HERE / "sample-response.json").read_text(encoding="utf-8"))

    def test_counts_every_missed_record_once(self):
        shaped = shape_heatmap(self.sample)
        missed = [r for r in self.sample["records"] if r["type"].startswith("missed_clock")]
        self.assertEqual(sum(count for _, _, count in shaped["matrix"]), len(missed))

    def test_matrix_points_at_real_employees_and_days(self):
        shaped = shape_heatmap(self.sample)
        for employee, day, count in shaped["matrix"]:
            self.assertIn(employee, range(len(shaped["employees"])))
            self.assertIn(day, range(len(shaped["days"])))
            self.assertGreater(count, 0)
        self.assertEqual(shaped["days"], DAYS)

    def test_weekday_comes_from_the_date(self):
        # 2026-11-16 is a Monday, 2026-11-22 a Sunday.
        shaped = shape_heatmap({"records": [record("A", "2026-11-16"), record("A", "2026-11-22")]})
        self.assertEqual(shaped["matrix"], [[0, 0, 1], [0, 6, 1]])

    def test_clock_in_and_clock_out_count_together_and_other_types_are_ignored(self):
        shaped = shape_heatmap({"records": [
            record("A", "2026-11-16", "missed_clock_in"),
            record("A", "2026-11-16", "missed_clock_out"),
            record("A", "2026-11-16", "late_clock_in"),
        ]})
        self.assertEqual(shaped["matrix"], [[0, 0, 2]])

    def test_ranked_list_is_ordered_and_uses_the_threshold(self):
        shaped = shape_heatmap(self.sample)
        ranked = shaped["repeatOffenders"]
        self.assertEqual([entry["employee"] for entry in ranked], ["Tom Becker", "Maya Torres"])
        self.assertEqual([entry["misses"] for entry in ranked], [5, 3])
        self.assertTrue(all(entry["misses"] >= REPEAT_THRESHOLD for entry in ranked))
        self.assertEqual(shaped["repeatThreshold"], REPEAT_THRESHOLD)

    def test_last_miss_is_the_latest_date_with_weekday_and_job(self):
        shaped = shape_heatmap(self.sample)
        last = {entry["employee"]: entry["lastMiss"] for entry in shaped["repeatOffenders"]}
        self.assertEqual(last["Tom Becker"], "Mon 2026-11-23, Elm Street School")
        self.assertEqual(last["Maya Torres"], "Wed 2026-11-25, Northgate Medical Center")

    def test_carries_the_labels_the_dashboard_shows(self):
        shaped = shape_heatmap(self.sample, company="Acme Cleaning")
        self.assertEqual(shaped["company"], "Acme Cleaning")
        self.assertEqual(shaped["period"], "2026-11-16 to 2026-11-30")
        self.assertIs(shaped["sample"], True)
        self.assertNotIn("sample", shape_heatmap({"records": [record("A", "2026-11-16")]}))

    def test_no_missed_records_gives_an_empty_grid(self):
        shaped = shape_heatmap({"records": [record("A", "2026-11-16", "late_clock_in")]})
        self.assertEqual((shaped["employees"], shaped["matrix"], shaped["repeatOffenders"]), ([], [], []))

    def test_problems_name_the_record(self):
        with self.assertRaisesRegex(ValueError, r"records\[1\] is missing: date"):
            shape_heatmap({"records": [record("A", "2026-11-16"), {"employee": "B", "type": "missed_clock_in"}]})
        with self.assertRaisesRegex(ValueError, r"records\[0\] has date '11/16/2026'"):
            shape_heatmap({"records": [record("A", "11/16/2026")]})
        with self.assertRaisesRegex(ValueError, "records"):
            shape_heatmap({})


class CommandLine(unittest.TestCase):
    def run_script(self, *args, cwd):
        return subprocess.run([sys.executable, str(HERE / "fetch_example.py"), *args],
                              cwd=cwd, capture_output=True, text=True)

    def test_runs_from_any_folder_and_writes_the_file(self):
        with tempfile.TemporaryDirectory() as elsewhere:
            result = self.run_script("out.json", cwd=elsewhere)
            self.assertEqual(result.returncode, 0, result.stderr)
            written = json.loads(Path(elsewhere, "out.json").read_text(encoding="utf-8"))
            self.assertEqual(written, json.loads(result.stdout))
            self.assertEqual(written["company"], "BrightPath Cleaning")

    def test_bad_input_exits_with_a_plain_message(self):
        with tempfile.TemporaryDirectory() as elsewhere:
            bad = os.path.join(elsewhere, "bad.json")
            Path(bad).write_text('{"records": [{"employee": "A"}]}', encoding="utf-8")
            result = self.run_script("-i", bad, cwd=elsewhere)
            self.assertEqual(result.returncode, 2)
            self.assertIn("records[0] is missing: date, type", result.stderr)


if __name__ == "__main__":
    unittest.main()
