# Overtime-by-Job Rollup

![Overtime-by-Job Rollup dashboard](../../assets/screenshots/overtime-by-job-rollup.png)

**What it shows:** overtime hours per job per week. The chart puts the jobs where overtime keeps climbing in color and leaves every other job in gray for context, so it stays readable with six jobs or two hundred. The table gives each job a small trend line, its overtime hours, overtime as a share of its total hours, and the latest week. Overtime usually grows quietly at one site long before it shows in company totals; this view catches it at the job where it starts.

**The flag, exactly:** a job is marked "Overtime climbing" when its overtime ended the period higher than it started, rose in most week-to-week steps, and makes up at least 8% of the job's latest-week hours. Change the 8 with `flagOvertimeSharePct`.

**Chronotek data domains used:** **Reports** — the job time report, run once for each week and grouped by job, for total hours and overtime hours.

**Run it:** serve this folder (`python3 -m http.server`) and open `http://localhost:8000`. It renders from `sample-data.json`, which is fictional BrightPath Cleaning data, so no account is needed. If you open `index.html` straight from the folder instead, the browser blocks the page from reading the sample file; choose **Load your JSON** and pick `sample-data.json`.

## Use your own data

1. Copy the prompt below into ChatGPT or Claude, with Chronotek Analytics on and the Chronotek connector added.
2. Save the JSON it replies with as a file.
3. Open the dashboard, choose **Load your JSON**, and pick the file. It is read in your browser and sent nowhere.

The same prompt sits on the dashboard itself, under "Use your own data", with a copy button. If the file does not fit, the dashboard says which field is wrong in plain words and keeps showing the last data that loaded.

Prefer to wire it up in code? Replace `sample-data.json` with a file of the same shape, or return the object from `loadData()` at the top of the script in `index.html`.

**Checked on a live account (December 2026):** the connector answered this prompt with one job time report per week, each covering hundreds of jobs, and the file loaded as it came. Job names alone repeat a great deal (about half the jobs shared a name with another job), which is why the prompt asks for "Customer — Job". Some of those repeat too; the dashboard keeps two jobs with the same name as separate rows and separate lines.

### The prompt

<!-- prompt:start -->
```text
Using the Chronotek connector, get total hours and overtime hours for every job, week by week, for the last four complete work weeks. Leave out the week in progress. Overtime by job is in the job time report; run it once for each week, grouped by job, not one job at a time.

Reply with only a JSON object in exactly this shape, with one entry in "jobs" for each job that had hours:

{
  "company": "My company name",
  "period": "Four weeks ending 2026-12-13",
  "weeks": ["Nov 16", "Nov 23", "Nov 30", "Dec 7"],
  "jobs": [
    { "job": "Customer name — Job name", "weeklyTotalHours": [212, 224, 231, 240], "weeklyOvertimeHours": [18, 24, 29, 34] }
  ]
}

"weeks" lists the start date of each week, oldest first. Both hour lists must have one number per week, in the same order, with 0 for a week the job had no hours. weeklyTotalHours is all hours worked at the job that week; weeklyOvertimeHours is the overtime part of those hours (overtime and double time together).

Put the customer in front of the job name, so two jobs called "Office" stay apart.

Use plain numbers. If you cannot get a field, tell me instead of guessing.
```
<!-- prompt:end -->

### The data shape

| Field | Required | What it is |
|---|---|---|
| `weeks` | yes | Week labels, oldest first (the sample uses each week's start date) |
| `jobs[].job` | yes | Job or location name. Put the customer in front ("Customer — Job") when job names repeat |
| `jobs[].weeklyTotalHours` | yes | All hours worked at the job, one number per week, 0 for a week with none |
| `jobs[].weeklyOvertimeHours` | yes | The overtime part of those hours (overtime and double time), one number per week |
| `flagOvertimeSharePct` | no | Share of latest-week hours a climbing job must reach to be flagged. Default 8 |
| `company`, `period`, `note` | no | Shown above the dashboard |

**Worked out for you:** totals, overtime share, the climbing flag, which jobs get color, and the ordering.

Read-only: this dashboard reports overtime, it cannot approve or change any timecard.
