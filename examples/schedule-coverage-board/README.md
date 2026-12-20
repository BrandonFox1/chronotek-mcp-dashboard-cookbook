# Schedule Coverage Board

![Schedule Coverage Board dashboard](../../assets/screenshots/schedule-coverage-board.png)

**What it shows:** the coming week as one grid — jobs down the side, days across the top, the assigned employee in every cell — with the three things a supervisor hunts for marked: **open shifts** nobody holds yet, **stand-in slots** (*Any Employee) that cover a shift without a named person, and **overlaps** where two people hold the same slot. Tiles count each one and give the share of shifts held by a named person; the bottom row says what needs attention each day; a checkbox narrows the board to the jobs that need it.

**Chronotek data domains used:** **Schedules & Coverage** — schedules by job for the week, coverage gaps, and stand-in coverage assignments.

**Run it:** serve this folder (`python3 -m http.server`) and open `http://localhost:8000`. It renders from `sample-data.json`, which is fictional BrightPath Cleaning data, so no account is needed. If you open `index.html` straight from the folder instead, the browser blocks the page from reading the sample file; choose **Load your JSON** and pick `sample-data.json`.

## Use your own data

1. Copy the prompt below into ChatGPT or Claude, with Chronotek Analytics on and the Chronotek connector added.
2. Save the JSON it replies with as a file.
3. Open the dashboard, choose **Load your JSON**, and pick the file. It is read in your browser and sent nowhere.

The same prompt sits on the dashboard itself, under "Use your own data", with a copy button. If the file does not fit, the dashboard says which field is wrong in plain words and keeps showing the last data that loaded.

Prefer to wire it up in code? Replace `sample-data.json` with a file of the same shape, or return the object from `loadData()` at the top of the script in `index.html`.

### The prompt

<!-- prompt:start -->
```text
Using the Chronotek connector, get next week's schedule for every job, including open shifts, stand-in (*Any Employee) slots, and any slot two people hold.

Reply with only a JSON object in exactly this shape, with one entry in "rows" for each job and shift:

{
  "company": "My company name",
  "period": "Week of Dec 14 to Dec 20, 2026",
  "days": ["Mon 14", "Tue 15", "Wed 16", "Thu 17", "Fri 18", "Sat 19", "Sun 20"],
  "rows": [
    {
      "job": "Job name",
      "shift": "6:00 PM to 10:00 PM",
      "cells": [
        { "type": "assigned", "employee": "Employee name" },
        { "type": "open" },
        { "type": "any", "employee": "*Any Employee" },
        { "type": "overlap", "employee": "First name / Second name" },
        { "type": "closed" },
        { "type": "closed" },
        { "type": "closed" }
      ]
    }
  ]
}

Every row needs exactly one cell per day, in the same order as "days". "type" must be one of: "assigned" (a named person holds the shift), "open" (nobody assigned), "any" (a stand-in slot with no named person), "overlap" (two people hold the same slot), "closed" (no shift that day).

If you cannot get a field, tell me instead of guessing.
```
<!-- prompt:end -->

### The data shape

| Field | Required | What it is |
|---|---|---|
| `days` | yes | Column labels, one per day |
| `rows[].job` | yes | Job or location name |
| `rows[].shift` | no | Shift time, shown under the job name |
| `rows[].cells` | yes | Exactly one cell per day, in the same order as `days` |
| `rows[].cells[].type` | yes | `assigned`, `open`, `any` (stand-in slot), `overlap`, or `closed` (no shift that day) |
| `rows[].cells[].employee` | for `assigned` and `overlap` | The name to show. For an overlap, both names |
| `company`, `period`, `note` | no | Shown above the dashboard |

**Worked out for you:** every count, the named-coverage share, and the per-day "needs attention" row.

The board only displays coverage. Assigning a stand-in or settling an overlap happens in Chronotek, by a person.
