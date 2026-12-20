#!/usr/bin/env python3
"""
Fetch-and-shape pattern for the Chronotek MCP Dashboard Cookbook.

The pattern every example in this repo is built on:

    1. FETCH  — an AI assistant with the Chronotek connector (or any MCP
                client) calls a read-only tool and gets JSON records back.
    2. SHAPE  — plain code turns those records into the small, exact JSON
                object a dashboard consumes.
    3. RENDER — the dashboard (a single HTML file) loads that JSON and draws.

This script demonstrates step 2 only, against a bundled sample response
(sample-response.json) shaped like a parsed MCP tool result. It makes no
network connection and calls no live system: in real use, step 1 happens
inside your AI assistant, and the records it returns are what you feed here.

The connector used this way is READ-ONLY. Nothing in this pattern writes,
approves, or changes Chronotek data.

Usage:
    python3 fetch_example.py            # shapes sample-response.json
    python3 fetch_example.py out.json   # also writes the dashboard JSON
"""

import json
import sys
from collections import Counter
from datetime import date

DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
MISSED_TYPES = {"missed_clock_in", "missed_clock_out"}


def shape_heatmap(response):
    """Turn flat infraction records into the heatmap dashboard's JSON shape.

    Input : {"records": [{"employee", "job", "type", "date"}, ...]}
    Output: {"days", "employees", "matrix": [[employeeIdx, dayIdx, count]],
             "repeatOffenders": [{"employee", "misses", "lastMiss"}]}
    """
    records = [r for r in response["records"] if r["type"] in MISSED_TYPES]

    employees = sorted({r["employee"] for r in records})
    emp_idx = {name: i for i, name in enumerate(employees)}

    # Count misses per (employee, weekday). date.weekday(): Mon=0 .. Sun=6.
    counts = Counter(
        (r["employee"], date.fromisoformat(r["date"]).weekday()) for r in records
    )
    matrix = [
        [emp_idx[emp], day, n] for (emp, day), n in sorted(counts.items())
    ]

    # Repeat-offender ranking: total misses, most recent miss last.
    totals = Counter(r["employee"] for r in records)
    last_miss = {}
    for r in records:
        if r["date"] > last_miss.get(r["employee"], ""):
            last_miss[r["employee"]] = r["date"]
    repeat_offenders = [
        {"employee": emp, "misses": n, "lastMiss": last_miss[emp]}
        for emp, n in totals.most_common()
        if n >= 2
    ]

    return {
        "days": DAYS,
        "employees": employees,
        "matrix": matrix,
        "repeatOffenders": repeat_offenders,
    }


def main():
    # Step 1 (fetch) is replaced here by reading the bundled sample file.
    # In real use this dict is the parsed JSON your assistant got back from
    # a read-only connector call — the rest of the script is identical.
    with open("sample-response.json", encoding="utf-8") as f:
        response = json.load(f)

    dashboard_json = shape_heatmap(response)

    print(json.dumps(dashboard_json, indent=2))
    if len(sys.argv) > 1:
        with open(sys.argv[1], "w", encoding="utf-8") as f:
            json.dump(dashboard_json, f, indent=2)
        print(f"\nWrote dashboard JSON to {sys.argv[1]}", file=sys.stderr)


if __name__ == "__main__":
    main()
