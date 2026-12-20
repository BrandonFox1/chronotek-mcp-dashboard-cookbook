#!/usr/bin/env python3
"""
Fetch-and-shape pattern for the Chronotek MCP Dashboard Cookbook.

The pattern every example in this repo is built on:

    1. FETCH  - an AI assistant with the Chronotek connector (or any MCP
                client) calls a read-only tool and gets JSON back.
    2. SHAPE  - plain code turns that JSON into the small, exact JSON
                object a dashboard reads.
    3. RENDER - the dashboard (a single HTML file) loads that JSON and draws.

This script demonstrates step 2 only, against a bundled sample response
(sample-response.json) shaped like the result of the connector's infraction
detail report. It makes no network connection and calls no live system: in
real use, step 1 happens inside your AI assistant, and the result it saves is
what you feed here.

The output is exactly what ../missed-clock-in-heatmap reads. Write it to a
file, open that dashboard, choose "Load your JSON", and pick the file.

The connector used this way is READ-ONLY. Nothing in this pattern writes,
approves, or changes Chronotek data.

Usage (from any folder):
    python3 fetch_example.py                      # shapes sample-response.json, prints the result
    python3 fetch_example.py out.json             # also writes the dashboard JSON to out.json
    python3 fetch_example.py -i page1.json -i page2.json out.json --company "My Company"
"""

import argparse
import json
import sys
from collections import Counter
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
REPEAT_THRESHOLD = 3  # misses in the period that put someone on the dashboard's ranked list

# The infraction types that count as a missed clock event. The first two are the
# connector's own type keys: a No-Show Alert is a scheduled shift with no clock-in.
# The last two are the plain names used by hand-made files.
MISSED_TYPES = {"noshow", "missedclockout", "missed_clock_in", "missed_clock_out"}

# Where each value lives. The connector's field name comes first; the plain name
# used by hand-made files comes second. A real result has many more fields than
# these; the script ignores the rest.
FIELDS = {
    "employee": ("employee_name", "employee"),
    "date": ("day_local", "shift_date_local", "date"),
    "type": ("type_key", "type"),
    "job": ("jobsite_name", "job"),
}
REQUIRED_FIELDS = ("employee", "date", "type")


def read_records(response):
    """Return (list name, records) from a saved result.

    Two shapes are understood:
      - the connector's infraction detail result: {"rows": [{"employee_name",
        "day_local", "type_key", "jobsite_name", ...}], "meta": {...}}
      - a plain hand-made file: {"records": [{"employee", "date", "type", "job"}]}
    """
    for name in ("rows", "records"):
        if isinstance(response.get(name), list):
            return name, response[name]
    raise ValueError('The response has no "rows" or "records" list.')


def pick(record, field):
    """The first of the field's known names that holds a value."""
    for key in FIELDS[field]:
        if record.get(key):
            return record[key]
    return None


def shape_heatmap(response, company=None):
    """Turn infraction records into the heatmap dashboard's JSON shape.

    Output: {"company", "period", "note", "days", "employees",
             "matrix": [[employeeIdx, dayIdx, count]],
             "repeatThreshold",
             "repeatOffenders": [{"employee", "misses", "lastMiss"}]}

    Raises ValueError, naming the record, when one is missing a field or
    carries a date that does not start with YYYY-MM-DD.
    """
    list_name, all_records = read_records(response)

    records = []
    for number, raw in enumerate(all_records):
        record = {field: pick(raw, field) for field in FIELDS}
        missing = [field for field in REQUIRED_FIELDS if not record[field]]
        if missing:
            raise ValueError(f"{list_name}[{number}] is missing: {', '.join(missing)}")
        if record["type"] not in MISSED_TYPES:
            continue
        try:
            day = date.fromisoformat(str(record["date"])[:10])  # "2026-11-27T00:00:00" is fine
        except ValueError:
            raise ValueError(f"{list_name}[{number}] has date {record['date']!r}; expected YYYY-MM-DD") from None
        records.append({**record, "day": day})

    employees = sorted({r["employee"] for r in records})
    emp_idx = {name: i for i, name in enumerate(employees)}

    # Count misses per (employee, weekday). date.weekday(): Mon=0 .. Sun=6.
    counts = Counter((r["employee"], r["day"].weekday()) for r in records)
    matrix = [[emp_idx[emp], day, n] for (emp, day), n in sorted(counts.items())]

    # Ranked list: most misses first (names break ties), each with its most recent miss.
    totals = Counter(r["employee"] for r in records)
    latest = {}
    for r in records:
        if r["employee"] not in latest or r["day"] > latest[r["employee"]]["day"]:
            latest[r["employee"]] = r

    def last_miss(employee):
        r = latest[employee]
        when = f"{DAYS[r['day'].weekday()]} {r['day'].isoformat()}"
        return f"{when}, {r['job']}" if r.get("job") else when

    repeat_offenders = [
        {"employee": emp, "misses": n, "lastMiss": last_miss(emp)}
        for emp, n in sorted(totals.items(), key=lambda item: (-item[1], item[0]))
        if n >= REPEAT_THRESHOLD
    ]

    shaped = {}
    if response.get("sample") is True:
        shaped["sample"] = True  # the dashboard then labels it "Sample data"
    if company or response.get("company"):
        shaped["company"] = company or response["company"]
    # The connector says which dates it covered; a hand-made file is dated by its records.
    resolved = (response.get("meta") or {}).get("resolvedRange") or {}
    if resolved.get("start") and resolved.get("end"):
        shaped["period"] = f"{resolved['start']} to {resolved['end']}"
    elif records:
        first, last = min(r["day"] for r in records), max(r["day"] for r in records)
        shaped["period"] = f"{first.isoformat()} to {last.isoformat()}"
    shaped["note"] = "Counts are missed clock-ins (No-Show Alerts) and missed clock-outs combined, by the day of the shift."
    shaped.update({
        "days": DAYS,
        "employees": employees,
        "matrix": matrix,
        "repeatThreshold": REPEAT_THRESHOLD,
        "repeatOffenders": repeat_offenders,
    })
    return shaped


def unwrap(result):
    """Accept a result as an MCP client stores it: the JSON itself, or the JSON
    as text inside the tool result's content blocks."""
    blocks = result.get("content") if isinstance(result, dict) else result
    if isinstance(blocks, list) and not (isinstance(result, dict) and ("rows" in result or "records" in result)):
        for block in blocks:
            if isinstance(block, dict) and isinstance(block.get("text"), str):
                return json.loads(block["text"])
    if not isinstance(result, dict):
        raise ValueError("The file does not hold a JSON object.")
    return result


def merge_pages(pages):
    """Join several saved pages of one result into a single response.

    A long result arrives a page at a time. Each page repeats the same "meta";
    its row_count is the size of the whole result, so a missing page shows up
    as a shortfall. Returns (response, warning or None).
    """
    list_name, _ = read_records(pages[0])
    merged = {**pages[0], list_name: []}
    for page in pages:
        merged[list_name].extend(read_records(page)[1])
    expected = (pages[0].get("meta") or {}).get("row_count")
    have = len(merged[list_name])
    warning = None
    if isinstance(expected, int) and expected != have:
        warning = (f"The connector reported {expected} rows, and the file{'s' if len(pages) > 1 else ''} "
                   f"given here hold{'' if len(pages) > 1 else 's'} {have}. "
                   "Save every page of the result and pass each one with -i, or the counts will be short.")
    return merged, warning


def main(argv=None):
    parser = argparse.ArgumentParser(description="Shape saved Chronotek infraction results into the heatmap dashboard's JSON.")
    parser.add_argument("output", nargs="?", help="also write the dashboard JSON to this file")
    parser.add_argument("-i", "--input", action="append",
                        help="a saved tool result to shape; repeat -i for each page of a long result "
                             "(default: the bundled sample-response.json)")
    parser.add_argument("--company", help="company name to show above the dashboard")
    args = parser.parse_args(argv)
    inputs = args.input or [str(HERE / "sample-response.json")]

    # Step 1 (fetch) is replaced here by reading files. In real use each file
    # is the JSON your assistant got back from a read-only connector call; the
    # rest of the script is identical.
    try:
        pages = []
        for path in inputs:
            with open(path, encoding="utf-8") as f:
                pages.append(unwrap(json.load(f)))
        response, warning = merge_pages(pages)
        dashboard_json = shape_heatmap(response, company=args.company)
    except (OSError, ValueError) as error:
        print(f"Could not shape {', '.join(inputs)}: {error}", file=sys.stderr)
        return 2

    print(json.dumps(dashboard_json, indent=2))
    if warning:
        print(f"\nWarning: {warning}", file=sys.stderr)
    if args.output:
        with open(args.output, "w", encoding="utf-8") as f:
            json.dump(dashboard_json, f, indent=2)
            f.write("\n")
        print(f"\nWrote dashboard JSON to {args.output}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
