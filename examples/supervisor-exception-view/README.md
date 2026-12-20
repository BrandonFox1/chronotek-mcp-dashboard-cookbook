# Supervisor Exception View

![Supervisor Exception View dashboard](../../assets/screenshots/supervisor-exception-view.png)

**What it shows:** the morning exception list, sorted the way a supervisor actually works it — payroll blockers (anything that stops payroll closing cleanly, such as a missed clock-out) first, warnings to review (no-shows, late starts, early departures, unscheduled work) after, and inside each group the longest-open at the top. Tiles count the blockers and warnings and name the longest-open blocker; a bar per job shows where the exceptions are. Filter by severity or job, or search a name. A long list starts with its first 25 rows and a **Show all** button. On a phone the list turns into one block per exception.

**Chronotek data domains used:** **Infractions** — infractions with blocker severity that nobody has approved yet, and unexcused infractions with attendance severity.

**Run it:** serve this folder (`python3 -m http.server`) and open `http://localhost:8000`. It renders from `sample-data.json`, which is fictional BrightPath Cleaning data, so no account is needed. If you open `index.html` straight from the folder instead, the browser blocks the page from reading the sample file; choose **Load your JSON** and pick `sample-data.json`.

## Use your own data

1. Copy the prompt below into ChatGPT or Claude, with Chronotek Analytics on and the Chronotek connector added.
2. Save the JSON it replies with as a file.
3. Open the dashboard, choose **Load your JSON**, and pick the file. It is read in your browser and sent nowhere.

The same prompt sits on the dashboard itself, under "Use your own data", with a copy button. If the file does not fit, the dashboard says which field is wrong in plain words and keeps showing the last data that loaded.

Prefer to wire it up in code? Replace `sample-data.json` with a file of the same shape, or return the object from `loadData()` at the top of the script in `index.html`.

**Checked on a live account (December 2026):** the connector answered this prompt with a list of a hundred-odd infractions, and the file loaded as it came. The connector grades infractions as `blocker`, `attendance` or `advisory`; the dashboard reads those words directly, and still reads `red` and `yellow`. In the connector a no-show is an attendance infraction, not a blocker. The prompt is scoped on purpose: four weeks of infractions of every kind came to over a thousand rows. Some infractions have no job on them; they are listed under "No job recorded".

### The prompt

<!-- prompt:start -->
```text
Using the Chronotek connector, build this morning's exception list from two sets of infractions:

1. Every infraction with blocker severity from the last four work weeks that has not been approved yet.
2. Every unexcused infraction with attendance severity from the last complete work week.

Reply with only a JSON object in exactly this shape, with one entry in "exceptions" for each infraction:

{
  "company": "My company name",
  "period": "Monday 2026-12-14, morning review",
  "asOf": "2026-12-14",
  "exceptions": [
    {
      "severity": "blocker",
      "type": "Missed Clock Out",
      "employee": "Employee name",
      "job": "Job name",
      "date": "2026-12-11",
      "when": "Fri 2026-12-11, evening shift"
    }
  ]
}

"severity" is the connector's own severity for the infraction: "blocker", "attendance" or "advisory". "type" is the infraction's name as Chronotek shows it. "asOf" is today's date and "date" is the day of the shift, both as YYYY-MM-DD. Leave "job" out when the infraction has no job on it. "when" is optional. You may add "detail", one plain sentence on what happened, only when the data says it.

If the two sets come to more than a few hundred infractions, tell me the count and ask before listing them. If you cannot get a field, tell me instead of guessing.
```
<!-- prompt:end -->

### The data shape

| Field | Required | What it is |
|---|---|---|
| `exceptions[].severity` | yes | `blocker` (or `red`) for what stops payroll; `attendance`, `advisory` (or `yellow`) for a warning to review |
| `exceptions[].type` | yes | What happened, in a few words ("Missed Clock Out") |
| `exceptions[].employee` | yes | Who |
| `exceptions[].job` | no | Where. Left out, the exception is listed under "No job recorded" |
| `exceptions[].date` | no | Day of the infraction, `YYYY-MM-DD`. Sorts the list oldest first |
| `exceptions[].when` | no | The time in words, shown as written |
| `exceptions[].detail` | no | One sentence on what happened and why it matters. With no details in the file, the Detail column is left out |
| `asOf` | no | Review date, `YYYY-MM-DD`. With each `date` it gives the "Open" column ("3 days") |
| `company`, `period`, `note` | no | Shown above the dashboard |

**Worked out for you:** the ordering, days open, the per-job rollup, and every count.

This is a read-only mirror of the review queue: it lists exceptions, it never resolves them. Reviewing an infraction stays a person's action inside Chronotek.
