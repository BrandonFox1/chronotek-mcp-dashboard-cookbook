#!/usr/bin/env python3
"""
Fetch-and-shape pattern for the Chronotek MCP Dashboard Cookbook.

The pattern every example in this repo is built on:

    1. FETCH  - an AI assistant with the Chronotek connector (or any MCP
                client) calls a read-only tool and gets JSON records back.
    2. SHAPE  - plain code turns those records into the small, exact JSON
                object a dashboard reads.
    3. RENDER - the dashboard (a single HTML file) loads that JSON and draws.

This script demonstrates step 2 only, against a bundled sample response
(sample-response.json) shaped like a parsed MCP tool result. It makes no
network connection and calls no live system: in real use, step 1 happens
inside your AI assistant, and the records it returns are what you feed here.

The output is exactly what ../missed-clock-in-heatmap reads. Write it to a
file, open that dashboard, choose "Load your JSON", and pick the file.

The connector used this way is READ-ONLY. Nothing in this pattern writes,
approves, or changes Chronotek data.

Usage (from any folder):
    python3 fetch_example.py                      # shapes sample-response.json, prints the result
    python3 fetch_example.py out.json             # also writes the dashboard JSON to out.json
    python3 fetch_example.py -i mine.json out.json --company "My Company"
"""

import argparse
import json
import sys
from collections import Counter
from datetime import date
from pathlib import Path

HERE = Path(__file__).resolve().parent
DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
MISSED_TYPES = {"missed_clock_in", "missed_clock_out"}
REPEAT_THRESHOLD = 3  # misses in the period that put someone on the dashboard's ranked list
REQUIRED_FIELDS = ("employee", "date", "type")


def shape_heatmap(response, company=None):
    """Turn flat infraction records into the heatmap dashboard's JSON shape.

    Input : {"records": [{"employee", "job", "type", "date"}, ...]}
    Output: {"company", "period", "note", "days", "employees",
             "matrix": [[employeeIdx, dayIdx, count]],
             "repeatThreshold",
             "repeatOffenders": [{"employee", "misses", "lastMiss"}]}

    Raises ValueError, naming the record, when one is missing a field or
    carries a date that is not YYYY-MM-DD.
    """
    all_records = response.get("records")
    if not isinstance(all_records, list):
        raise ValueError('The response has no "records" list.')

    records = []
    for number, record in enumerate(all_records):
        missing = [field for field in REQUIRED_FIELDS if not record.get(field)]
        if missing:
            raise ValueError(f"records[{number}] is missing: {', '.join(missing)}")
        if record["type"] not in MISSED_TYPES:
            continue
        try:
            day = date.fromisoformat(record["date"])
        except ValueError:
            raise ValueError(f"records[{number}] has date {record['date']!r}; expected YYYY-MM-DD") from None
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
    if records:
        first, last = min(r["day"] for r in records), max(r["day"] for r in records)
        shaped["period"] = f"{first.isoformat()} to {last.isoformat()}"
    shaped["note"] = "Counts are missed clock-ins and missed clock-outs combined."
    shaped.update({
        "days": DAYS,
        "employees": employees,
        "matrix": matrix,
        "repeatThreshold": REPEAT_THRESHOLD,
        "repeatOffenders": repeat_offenders,
    })
    return shaped


def main(argv=None):
    parser = argparse.ArgumentParser(description="Shape MCP-style infraction records into the heatmap dashboard's JSON.")
    parser.add_argument("output", nargs="?", help="also write the dashboard JSON to this file")
    parser.add_argument("-i", "--input", default=str(HERE / "sample-response.json"),
                        help="parsed tool response to shape (default: the bundled sample-response.json)")
    parser.add_argument("--company", help="company name to show above the dashboard")
    args = parser.parse_args(argv)

    # Step 1 (fetch) is replaced here by reading a file. In real use this dict
    # is the parsed JSON your assistant got back from a read-only connector
    # call; the rest of the script is identical.
    try:
        with open(args.input, encoding="utf-8") as f:
            response = json.load(f)
        dashboard_json = shape_heatmap(response, company=args.company)
    except (OSError, ValueError) as error:
        print(f"Could not shape {args.input}: {error}", file=sys.stderr)
        return 2

    print(json.dumps(dashboard_json, indent=2))
    if args.output:
        with open(args.output, "w", encoding="utf-8") as f:
            json.dump(dashboard_json, f, indent=2)
            f.write("\n")
        print(f"\nWrote dashboard JSON to {args.output}", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
