# Supervisor Exception View

![Supervisor Exception View dashboard](../../assets/screenshots/supervisor-exception-view.png)

**What it shows:** the morning exception list, sorted the way a supervisor actually works it — payroll blockers (red: missed clock-outs, no-shows, anything that stops payroll closing cleanly) first, warnings (yellow: late starts, early departures, unscheduled work, near-overtime weeks) after, and inside each group the longest-open at the top. Tiles count the blockers and warnings and name the longest-open blocker; a bar per job shows where the exceptions are. Filter by severity or job, or search a name. On a phone the list turns into one block per exception.

**Chronotek data domains used:** **Infractions** — unresolved infractions with their red/yellow severity, plus the activity feed for context.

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
Using the Chronotek connector, get every unresolved infraction as of this morning.

Reply with only a JSON object in exactly this shape, with one entry in "exceptions" for each infraction:

{
  "company": "My company name",
  "period": "Monday 2026-12-14, morning review",
  "asOf": "2026-12-14",
  "exceptions": [
    {
      "severity": "red",
      "type": "Missed clock-out",
      "employee": "Employee name",
      "job": "Job name",
      "date": "2026-12-11",
      "when": "Fri 2026-12-11, shift started 6:00 PM",
      "detail": "One plain sentence on what happened and why it matters."
    }
  ]
}

"severity" must be "red" for anything that stops payroll from closing (a missed clock-out, a no-show, an open timecard) and "yellow" for warnings to review (late, early, unscheduled, near overtime). "asOf" is today's date and "date" is the day of the infraction, both as YYYY-MM-DD.

If you cannot get a field, tell me instead of guessing.
```
<!-- prompt:end -->

### The data shape

| Field | Required | What it is |
|---|---|---|
| `exceptions[].severity` | yes | `red` for a payroll blocker, `yellow` for a warning |
| `exceptions[].type` | yes | What happened, in a few words ("Missed clock-out") |
| `exceptions[].employee`, `.job` | yes | Who and where |
| `exceptions[].date` | no | Day of the infraction, `YYYY-MM-DD`. Sorts the list oldest first |
| `exceptions[].when` | no | The time in words, shown as written |
| `exceptions[].detail` | no | One sentence on what happened and why it matters |
| `asOf` | no | Review date, `YYYY-MM-DD`. With each `date` it gives the "Open" column ("3 days") |
| `company`, `period`, `note` | no | Shown above the dashboard |

**Worked out for you:** the ordering, days open, the per-job rollup, and every count.

This is a read-only mirror of the review queue: it lists exceptions, it never resolves them. Reviewing an infraction stays a person's action inside Chronotek.
