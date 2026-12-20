# Missed-Clock-In Heatmap

![Missed-Clock-In Heatmap dashboard](../../assets/screenshots/missed-clock-in-heatmap.png)

**What it shows:** missed clock-ins and clock-outs for the period as a heatmap — employees down the side, days of the week across the top, color deepening with frequency, people ordered by total. The grid totals every row and every weekday, so a supervisor sees in five seconds whether misses are one person's habit, one weekday's scheduling problem, or noise. A large company gets the 25 people with the most misses first, with a **Show all** button; the weekday totals always cover everyone. Underneath, a ranked list of repeat misses gives each person's share of the total, most recent miss, and the pattern their misses follow.

**Chronotek data domains used:** **Infractions** — No-Show Alerts (how Chronotek records a scheduled shift with no clock-in) and Missed Clock Outs, approved or not, with the date of each shift.

**Run it:** serve this folder (`python3 -m http.server`) and open `http://localhost:8000`. It renders from `sample-data.json`, which is fictional BrightPath Cleaning data, so no account is needed. If you open `index.html` straight from the folder instead, the browser blocks the page from reading the sample file; choose **Load your JSON** and pick `sample-data.json`.

## Use your own data

1. Copy the prompt below into ChatGPT or Claude, with Chronotek Analytics on and the Chronotek connector added.
2. Save the JSON it replies with as a file.
3. Open the dashboard, choose **Load your JSON**, and pick the file. It is read in your browser and sent nowhere.

The same prompt sits on the dashboard itself, under "Use your own data", with a copy button. If the file does not fit, the dashboard says which field is wrong in plain words and keeps showing the last data that loaded. The [Fetch Pattern](../fetch-pattern/) script builds this exact object from the connector's infraction rows, saved as files.

Prefer to wire it up in code? Replace `sample-data.json` with a file of the same shape, or return the object from `loadData()` at the top of the script in `index.html`.

**Checked on a live account (December 2026):** the connector returned several hundred missed clock events over four weeks, and the file loaded as it came. The connector can group infractions by employee, week, job and type, but not by weekday, so this dashboard needs the detail rows, and those come a page at a time with a ceiling of 1,000 rows. That is why the prompt falls back to a shorter period for a large company. If you would rather not have your assistant count rows, save each page it fetched and let the [Fetch Pattern](../fetch-pattern/) script do the counting.

### The prompt

<!-- prompt:start -->
```text
Using the Chronotek connector, get every missed clock-in and missed clock-out from the last four complete work weeks. Leave out the week in progress. Chronotek records a scheduled shift with no clock-in as a No-Show Alert infraction, and a missed clock-out as a Missed Clock Out infraction. Count both kinds, approved or not. I need the employee and the date of the shift for each one, so use the infraction detail rows.

If that is more rows than the connector will return, use the last two complete work weeks instead, or the last one, and say so in "period".

Reply with only a JSON object in exactly this shape:

{
  "company": "My company name",
  "period": "Four weeks ending 2026-12-13",
  "days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  "employees": ["First employee", "Second employee"],
  "matrix": [[0, 0, 2], [0, 4, 1], [1, 2, 3]],
  "repeatOffenders": [
    { "employee": "First employee", "lastMiss": "Fri 2026-12-11, Job name" }
  ]
}

Each "matrix" entry is [position of the employee in "employees", position of the weekday in "days", number of missed clock events], counting positions from 0. So [0, 4, 1] means the first employee missed one clock event on a Friday. The weekday is the day of the shift. Leave out combinations with no misses. Count missed clock-ins and missed clock-outs together.

"repeatOffenders" is optional: for each employee with three or more misses, give the date and job of the most recent one.

If you cannot get a field, tell me instead of guessing.
```
<!-- prompt:end -->

### The data shape

| Field | Required | What it is |
|---|---|---|
| `days` | yes | Column labels, usually `Mon` to `Sun` |
| `employees` | yes | Employee names |
| `matrix` | yes | One `[employeeIndex, dayIndex, count]` entry per employee and weekday with misses. Positions count from 0. Leave out the zeros |
| `repeatOffenders[].employee`, `.lastMiss` | no | Adds the "Most recent" column: the date and job of that person's latest miss |
| `repeatThreshold` | no | Misses in the period that put someone on the ranked list. Default 3 |
| `company`, `period`, `note` | no | Shown above the dashboard |

**Worked out for you:** row and weekday totals, the ordering, who makes the ranked list, each person's share, and the pattern note ("Mostly Mondays", "Peaks on Wednesdays", "Spread across the week"). The pattern is read straight from the counts, so it can never disagree with the grid.

The connector is read-only: this dashboard can display infractions, never resolve them.
