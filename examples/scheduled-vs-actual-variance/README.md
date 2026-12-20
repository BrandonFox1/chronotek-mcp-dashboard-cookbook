# Scheduled vs. Actual Variance

![Scheduled vs. Actual Variance dashboard](../../assets/screenshots/scheduled-vs-actual-variance.png)

**What it shows:** scheduled hours against actual hours for the period, ranked by the size of the gap, with a plain-language pattern note for each person. One switch regroups everything by job, which is where an understaffed site shows up as a single long bar. Persistent over-runs point at understaffed sites or unrealistic schedules; persistent under-runs point at coverage that exists on paper but not in fact. Both are schedule-design problems, and this is the view that separates them from one-off noise.

**Chronotek data domains used:** **Reports** — the scheduled vs. actual report, with the time analysis report behind the pattern notes.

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
Using the Chronotek connector, compare scheduled hours with actual hours for each employee over the last two weeks.

Reply with only a JSON object in exactly this shape, with one entry in "employees" for each employee and job:

{
  "company": "My company name",
  "period": "Two weeks ending 2026-12-13",
  "employees": [
    {
      "employee": "Employee name",
      "job": "Job name",
      "scheduledHours": 76,
      "actualHours": 84.5,
      "pattern": "One short phrase on why, such as: stays late most shifts"
    }
  ]
}

scheduledHours is the hours the schedule called for; actualHours is the hours actually worked. If someone worked with nothing scheduled, use 0 for scheduledHours. "pattern" is optional: only write it when the timecards show a clear reason.

Use plain numbers. If you cannot get a field, tell me instead of guessing.
```
<!-- prompt:end -->

### The data shape

| Field | Required | What it is |
|---|---|---|
| `employees[].employee`, `.job` | yes | Who and where |
| `employees[].scheduledHours` | yes | Hours the schedule called for. Use 0 for work that was not scheduled |
| `employees[].actualHours` | yes | Hours actually worked |
| `employees[].pattern` | no | A short note on why, shown as written |
| `tolerancePct` | no | Variance inside plus or minus this percent counts as "on plan". Default 1 |
| `company`, `period`, `note` | no | Shown above the dashboard |

**Worked out for you:** variance in hours and percent, the over / under / on-plan call, the ranking, the by-job rollup, and the totals. Work with nothing scheduled has no percent, so it is listed first in the table and left off the percent chart.

Read-only: if a schedule needs changing, that happens in Chronotek. This dashboard only shows why it should.
