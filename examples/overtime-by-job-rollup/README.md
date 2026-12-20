# Overtime-by-Job Rollup

![Overtime-by-Job Rollup dashboard](../../assets/screenshots/overtime-by-job-rollup.png)

**What it shows:** overtime hours per job per week. The chart puts the jobs where overtime keeps climbing in color and leaves every other job in gray for context, so it stays readable with six jobs or sixty. The table gives each job a small trend line, its overtime hours, overtime as a share of its total hours, and the latest week. Overtime usually grows quietly at one site long before it shows in company totals; this view catches it at the job where it starts.

**The flag, exactly:** a job is marked "Overtime climbing" when its overtime ended the period higher than it started, rose in most week-to-week steps, and makes up at least 8% of the job's latest-week hours. Change the 8 with `flagOvertimeSharePct`.

**Chronotek data domains used:** **Reports** — the overtime watch report for weekly overtime by job, and the paid-hours rollup for total hours.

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
Using the Chronotek connector, get paid hours and overtime hours for each job, week by week, for the last four full weeks.

Reply with only a JSON object in exactly this shape, with one entry in "jobs" for each job:

{
  "company": "My company name",
  "period": "Four weeks ending 2026-12-13",
  "weeks": ["Nov 16", "Nov 23", "Nov 30", "Dec 7"],
  "jobs": [
    { "job": "Job name", "weeklyTotalHours": [212, 224, 231, 240], "weeklyOvertimeHours": [18, 24, 29, 34] }
  ]
}

"weeks" lists the start date of each week, oldest first. Both hour lists must have one number per week, in the same order. weeklyTotalHours is all paid hours at the job that week; weeklyOvertimeHours is the overtime part of those hours.

Use plain numbers. If you cannot get a field, tell me instead of guessing.
```
<!-- prompt:end -->

### The data shape

| Field | Required | What it is |
|---|---|---|
| `weeks` | yes | Week labels, oldest first (the sample uses each week's start date) |
| `jobs[].job` | yes | Job or location name |
| `jobs[].weeklyTotalHours` | yes | All paid hours at the job, one number per week |
| `jobs[].weeklyOvertimeHours` | yes | The overtime part of those hours, one number per week |
| `flagOvertimeSharePct` | no | Share of latest-week hours a climbing job must reach to be flagged. Default 8 |
| `company`, `period`, `note` | no | Shown above the dashboard |

**Worked out for you:** totals, overtime share, the climbing flag, which jobs get color, and the ordering.

Read-only: this dashboard reports overtime, it cannot approve or change any timecard.
