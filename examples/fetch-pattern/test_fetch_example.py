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

from fetch_example import DAYS, REPEAT_THRESHOLD, merge_pages, shape_heatmap, unwrap  # noqa: E402


def record(employee, day, kind="missed_clock_in", job="Riverside Office Park"):
    """A record in the plain hand-made shape."""
    return {"employee": employee, "date": day, "type": kind, "job": job}


def row(employee, day, kind="noshow", job="Riverside Office Park"):
    """A row as the connector's infraction detail report returns it (the fields the script reads)."""
    return {"employee_name": employee, "shift_date_local": f"{day}T00:00:00", "type_key": kind, "jobsite_name": job}


class ShapeHeatmap(unittest.TestCase):
    def setUp(self):
        self.sample = json.loads((HERE / "sample-response.json").read_text(encoding="utf-8"))

    def test_counts_every_missed_record_once(self):
        shaped = shape_heatmap(self.sample)
        self.assertEqual(sum(count for _, _, count in shaped["matrix"]), len(self.sample["rows"]))
        self.assertEqual(len(self.sample["rows"]), self.sample["meta"]["row_count"])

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
        # The connector says which dates it covered; that beats the first and last record.
        self.assertEqual(shaped["period"], "2026-11-16 to 2026-12-06")
        self.assertIs(shaped["sample"], True)
        plain = shape_heatmap({"records": [record("A", "2026-11-16"), record("A", "2026-11-30")]})
        self.assertNotIn("sample", plain)
        self.assertEqual(plain["period"], "2026-11-16 to 2026-11-30")

    def test_reads_rows_as_the_connector_returns_them(self):
        shaped = shape_heatmap({"rows": [
            row("A", "2026-11-16", "noshow"),            # a scheduled shift with no clock-in
            row("A", "2026-11-16", "missedclockout"),
            row("A", "2026-11-16", "lateforschedule"),   # not a missed clock event
            row("B", "2026-11-22", "noshow", job=None),  # some infractions have no job
        ]})
        self.assertEqual(shaped["employees"], ["A", "B"])
        self.assertEqual(shaped["matrix"], [[0, 0, 2], [1, 6, 1]])

    def test_connector_and_plain_shapes_give_the_same_answer(self):
        days = ["2026-11-16", "2026-11-18", "2026-11-18", "2026-11-20"]
        from_rows = shape_heatmap({"rows": [row("A", day) for day in days]})
        from_records = shape_heatmap({"records": [record("A", day) for day in days]})
        self.assertEqual(from_rows, from_records)
        self.assertEqual(from_rows["repeatOffenders"],
                         [{"employee": "A", "misses": 4, "lastMiss": "Fri 2026-11-20, Riverside Office Park"}])

    def test_no_missed_records_gives_an_empty_grid(self):
        shaped = shape_heatmap({"records": [record("A", "2026-11-16", "late_clock_in")]})
        self.assertEqual((shaped["employees"], shaped["matrix"], shaped["repeatOffenders"]), ([], [], []))

    def test_problems_name_the_record(self):
        with self.assertRaisesRegex(ValueError, r"records\[1\] is missing: date"):
            shape_heatmap({"records": [record("A", "2026-11-16"), {"employee": "B", "type": "missed_clock_in"}]})
        with self.assertRaisesRegex(ValueError, r"records\[0\] has date '11/16/2026'"):
            shape_heatmap({"records": [record("A", "11/16/2026")]})
        with self.assertRaisesRegex(ValueError, r"rows\[0\] is missing: employee"):
            shape_heatmap({"rows": [{"day_local": "2026-11-16", "type_key": "noshow"}]})
        with self.assertRaisesRegex(ValueError, "records"):
            shape_heatmap({})


class Pages(unittest.TestCase):
    """A long result arrives a page at a time; every page has to be given."""

    def page(self, rows, total):
        return {"rows": rows, "meta": {"row_count": total, "resolvedRange": {"start": "2026-11-16", "end": "2026-11-22"}}}

    def test_pages_are_joined_in_order(self):
        first = self.page([row("A", "2026-11-16"), row("B", "2026-11-17")], total=3)
        second = self.page([row("A", "2026-11-18")], total=3)
        merged, warning = merge_pages([first, second])
        self.assertIsNone(warning)
        self.assertEqual(len(merged["rows"]), 3)
        self.assertEqual(len(first["rows"]), 2, "the pages themselves are left alone")
        self.assertEqual(sum(count for _, _, count in shape_heatmap(merged)["matrix"]), 3)

    def test_a_missing_page_is_called_out(self):
        _, warning = merge_pages([self.page([row("A", "2026-11-16")], total=600)])
        self.assertIn("reported 600 rows", warning)
        self.assertIn("holds 1", warning)

    def test_a_result_saved_as_mcp_content_blocks_is_unwrapped(self):
        inner = self.page([row("A", "2026-11-16")], total=1)
        for saved in ([{"type": "text", "text": json.dumps(inner)}], {"content": [{"type": "text", "text": json.dumps(inner)}]}, inner):
            self.assertEqual(unwrap(saved), inner)
        with self.assertRaisesRegex(ValueError, "JSON object"):
            unwrap(["not", "a", "result"])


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

    def test_two_pages_on_the_command_line(self):
        with tempfile.TemporaryDirectory() as elsewhere:
            def save(name, rows, total):
                Path(elsewhere, name).write_text(json.dumps({"rows": rows, "meta": {"row_count": total}}), encoding="utf-8")
            save("page1.json", [row("A", "2026-11-16"), row("A", "2026-11-17")], 3)
            save("page2.json", [row("A", "2026-11-18")], 3)
            both = self.run_script("-i", "page1.json", "-i", "page2.json", cwd=elsewhere)
            self.assertEqual(both.returncode, 0, both.stderr)
            self.assertEqual(json.loads(both.stdout)["repeatOffenders"][0]["misses"], 3)
            self.assertNotIn("Warning", both.stderr)
            one = self.run_script("-i", "page1.json", cwd=elsewhere)
            self.assertEqual(one.returncode, 0)
            self.assertIn("Warning: The connector reported 3 rows", one.stderr)


if __name__ == "__main__":
    unittest.main()
