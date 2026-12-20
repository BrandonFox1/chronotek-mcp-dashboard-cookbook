# Labor Cost by Location

![Labor Cost by Location dashboard](../../assets/screenshots/labor-cost-by-location.png)

**What it shows:** labor cost per job for the period. Headline tiles give total actual cost, total expected cost, the net variance, and how many jobs are over plan. A bar per job shows the variance in dollars, overruns to the right and savings to the left, biggest overrun first. The table underneath carries every number, with a totals row. This is the view that answers "which site is eating the margin?" before the month closes instead of after.

**Chronotek data domains used:** **Reports** — the paid-hours rollup for hours by job, and the job cost variance report for expected-vs-actual cost. (In real accounts, dollar reports appear only on connections with financial visibility; every dollar in this repo's sample data is synthetic.)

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
Using the Chronotek connector, get paid hours and labor cost by job for the last four weeks.

Reply with only a JSON object in exactly this shape, with one entry in "jobs" for each job:

{
  "company": "My company name",
  "period": "Four weeks ending 2026-12-13",
  "jobs": [
    { "job": "Job name", "hours": 907, "avgWagePerHour": 17.5, "expectedCost": 15200 }
  ]
}

hours is paid hours at the job in the period. avgWagePerHour is the average hourly wage paid there. expectedCost is the budgeted or expected labor cost for the period. If you have the actual labor cost itself, add it as "actualCost" and I will use that instead of hours times wage.

Use plain numbers with no $ signs or commas. If you cannot get a field, tell me instead of guessing.
```
<!-- prompt:end -->

### The data shape

| Field | Required | What it is |
|---|---|---|
| `jobs[].job` | yes | Job or location name |
| `jobs[].hours` | yes | Paid hours at the job in the period |
| `jobs[].expectedCost` | yes | Budgeted or expected labor cost for the period |
| `jobs[].avgWagePerHour` | one of these two | Average hourly wage; actual cost is then hours × wage |
| `jobs[].actualCost` | one of these two | Actual labor cost, when your report gives it directly. It wins over hours × wage |
| `tolerancePct` | no | Variance inside plus or minus this percent counts as "on plan". Default 1 |
| `company`, `period`, `note` | no | Shown above the dashboard |

**Worked out for you:** actual cost, variance in dollars and percent, the over / under / on-plan call, the ranking, and the totals row. Numbers that arrive as text (`"907"`, `"$1,200"`) are converted.

Read-only throughout: the dashboard displays cost, it changes nothing.
