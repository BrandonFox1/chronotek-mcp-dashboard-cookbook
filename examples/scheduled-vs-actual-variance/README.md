# Scheduled vs. Actual Variance

![Scheduled vs. Actual Variance dashboard](../../assets/screenshots/scheduled-vs-actual-variance.png)

**What it shows:** scheduled hours against actual hours for the period, ranked by the size of the gap in hours, with a plain-language pattern note for each person when the file has one. One switch regroups everything by job, which is where an understaffed site shows up as a single long bar. The chart shows the 20 largest gaps; the table lists everyone, 25 rows at a time. Persistent over-runs point at understaffed sites or unrealistic schedules; persistent under-runs point at coverage that exists on paper but not in fact. Both are schedule-design problems, and this is the view that separates them from one-off noise.

**Chronotek data domains used:** **Reports** — the scheduled vs. actual report, grouped once by employee and once by job. Pattern notes are optional; they come from your assistant's reading of the timecards.

**Run it:** serve this folder (`python3 -m http.server`) and open `http://localhost:8000`. It renders from `sample-data.json`, which is fictional BrightPath Cleaning data, so no account is needed. If you open `index.html` straight from the folder instead, the browser blocks the page from reading the sample file; choose **Load your JSON** and pick `sample-data.json`.

## Use your own data

1. Copy the prompt below into ChatGPT or Claude, with Chronotek Analytics on and the Chronotek connector added.
2. Save the JSON it replies with as a file.
3. Open the dashboard, choose **Load your JSON**, and pick the file. It is read in your browser and sent nowhere.

The same prompt sits on the dashboard itself, under "Use your own data", with a copy button. If the file does not fit, the dashboard says which field is wrong in plain words and keeps showing the last data that loaded.

Prefer to wire it up in code? Replace `sample-data.json` with a file of the same shape, or return the object from `loadData()` at the top of the script in `index.html`.

**Checked on a live account (December 2026):** the connector answered this prompt with two grouped reports, covering well over a hundred people and hundreds of jobs, and the file loaded as it came. The by-employee report does not say which job the hours belong to, so `job` on an employee is optional and the by-job view reads the separate `jobs` list. Ask for complete work weeks: in the week in progress, today's shifts count as scheduled before anyone has worked them, so the totals read under schedule until the day is done. (The connector's "last N weeks" includes the week in progress, which is why the prompt says to leave it out.)

### The prompt

<!-- prompt:start -->
```text
Using the Chronotek connector, compare scheduled hours with actual hours over the last two complete work weeks. Leave out the week in progress. I need it twice: once grouped by employee and once grouped by job. Use one grouped report for each, not one person or one job at a time.

Reply with only a JSON object in exactly this shape, with one entry in "employees" for each employee and one entry in "jobs" for each job:

{
  "company": "My company name",
  "period": "Two weeks ending 2026-12-13",
  "employees": [
    { "employee": "Employee name", "scheduledHours": 76, "actualHours": 84.5 }
  ],
  "jobs": [
    { "job": "Customer name — Job name", "scheduledHours": 310, "actualHours": 296.25 }
  ]
}

scheduledHours is the hours the schedule called for; actualHours is the hours actually worked. If someone worked with nothing scheduled, use 0 for scheduledHours. Leave out open shifts that have no person on them (the *Any Employee rows) from "employees". Put the customer in front of the job name, so two jobs called "Office" stay apart.

Two optional extras on an employee, only when the data shows them: "job" (the one job the hours belong to) and "pattern" (a short phrase on why, such as: stays late most shifts).

Use plain numbers. If you cannot get a field, tell me instead of guessing.
```
<!-- prompt:end -->

### The data shape

| Field | Required | What it is |
|---|---|---|
| `employees[].employee` | yes | Who |
| `employees[].scheduledHours` | yes | Hours the schedule called for. Use 0 for work that was not scheduled |
| `employees[].actualHours` | yes | Hours actually worked |
| `employees[].job` | no | The job the hours belong to, when your data splits people by job. Adds a Job column |
| `employees[].pattern` | no | A short note on why, shown as written. Adds a Pattern column |
| `jobs[].job`, `.scheduledHours`, `.actualHours` | no | The same comparison by job, for the "By job" view. Without it, jobs are added up from the employees that name a job; with neither, the switch is hidden |
| `tolerancePct` | no | Variance inside plus or minus this percent counts as "on plan". Default 1 |
| `company`, `period`, `note` | no | Shown above the dashboard |

**Worked out for you:** variance in hours and percent, the over / under / on-plan call, the ranking, the by-job rollup, and the totals. Everything is ranked by hours, not percent: a one-hour shift that ran two hours is +100% and still only one hour. Work with nothing scheduled has no percent; it is ranked by its hours like everyone else and marked "unscheduled".

Read-only: if a schedule needs changing, that happens in Chronotek. This dashboard only shows why it should.
