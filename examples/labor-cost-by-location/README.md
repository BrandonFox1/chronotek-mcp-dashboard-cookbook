# Labor Cost by Location

![Labor Cost by Location dashboard](../../assets/screenshots/labor-cost-by-location.png)

**What it shows:** labor cost per job for the period. Headline tiles give total actual cost, total expected cost, the net variance, and how many jobs are over plan. A bar per job shows the variance in dollars, overruns to the right and savings to the left, biggest overrun first. A company with hundreds of jobs gets the twelve highest and the twelve lowest on the chart, where the money is. The table underneath carries every number, with a totals row; a long table starts with its first 25 rows and a **Show all** button. This is the view that answers "which site is eating the margin?" before the month closes instead of after.

**Chronotek data domains used:** **Reports** — the scheduled vs. actual report grouped by job: hours worked, actual cost, and scheduled cost, which this dashboard uses as the expected cost. (In real accounts, dollar reports appear only on connections with financial visibility; every dollar in this repo's sample data is synthetic.)

**Run it:** serve this folder (`python3 -m http.server`) and open `http://localhost:8000`. It renders from `sample-data.json`, which is fictional BrightPath Cleaning data, so no account is needed. If you open `index.html` straight from the folder instead, the browser blocks the page from reading the sample file; choose **Load your JSON** and pick `sample-data.json`.

## Use your own data

1. Copy the prompt below into ChatGPT or Claude, with Chronotek Analytics on and the Chronotek connector added.
2. Save the JSON it replies with as a file.
3. Open the dashboard, choose **Load your JSON**, and pick the file. It is read in your browser and sent nowhere.

The same prompt sits on the dashboard itself, under "Use your own data", with a copy button. If the file does not fit, the dashboard says which field is wrong in plain words and keeps showing the last data that loaded.

Prefer to wire it up in code? Replace `sample-data.json` with a file of the same shape, or return the object from `loadData()` at the top of the script in `index.html`.

**Checked on a live account (December 2026):** the connector answered this prompt with one grouped report covering hundreds of jobs, and the file loaded as it came. Three things to expect in real data: jobs arrive named "Customer — Job"; cost comes as a pair, loaded (burdened) and unloaded (raw pay), so the prompt asks which one was used; and a job that was worked but never scheduled has an expected cost of 0, which the dashboard counts as over plan.

### The prompt

<!-- prompt:start -->
```text
Using the Chronotek connector, compare scheduled labor cost with actual labor cost for every job over the last four complete work weeks. Leave out the week in progress. Get every job in one grouped report, not one job at a time.

Reply with only a JSON object in exactly this shape, with one entry in "jobs" for each job:

{
  "company": "My company name",
  "period": "Four weeks ending 2026-12-13",
  "note": "Loaded cost. Expected cost is the scheduled cost.",
  "jobs": [
    { "job": "Customer name — Job name", "hours": 907, "actualCost": 15870, "expectedCost": 15200 }
  ]
}

hours is the hours actually worked at the job in the period. actualCost is the actual cost of that work. expectedCost is the scheduled cost: the dollar figure for the hours the schedule called for. Use the same kind of cost for both (loaded or unloaded) and say which in "note". If a job has no schedule, use 0 for expectedCost. If you have no cost figures, give "avgWagePerHour" (average hourly wage at the job) in place of "actualCost".

Put the customer in front of the job name, so two jobs called "Office" stay apart.

Use plain numbers with no $ signs or commas. If you cannot get a field, tell me instead of guessing.
```
<!-- prompt:end -->

### The data shape

| Field | Required | What it is |
|---|---|---|
| `jobs[].job` | yes | Job or location name. Put the customer in front ("Customer — Job") when job names repeat |
| `jobs[].hours` | yes | Hours worked at the job in the period |
| `jobs[].expectedCost` | yes | Expected labor cost for the period: the connector's scheduled cost, or your own budget. 0 when the job had no schedule |
| `jobs[].actualCost` | one of these two | Actual labor cost. It wins over hours × wage |
| `jobs[].avgWagePerHour` | one of these two | Average hourly wage, when you have no cost figure; actual cost is then hours × wage |
| `tolerancePct` | no | Variance inside plus or minus this percent counts as "on plan". Default 1 |
| `company`, `period`, `note` | no | Shown above the dashboard |

**Worked out for you:** actual cost, variance in dollars and percent, the over / under / on-plan call, the ranking, and the totals row. Numbers that arrive as text (`"907"`, `"$1,200"`) are converted.

Read-only throughout: the dashboard displays cost, it changes nothing.
