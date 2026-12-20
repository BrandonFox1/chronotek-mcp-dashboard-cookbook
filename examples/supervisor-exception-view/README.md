# Supervisor Exception View

**What it shows:** the morning exception list, sorted the way a supervisor actually works it — payroll blockers (red: missed clock-outs, no-shows, anything that stops payroll closing cleanly) first, warnings (yellow: late starts, early departures, unscheduled work, approaching overtime) after, each with the employee, job, and the one-line detail that matters.

**Chronotek data domains used:** **Infractions** — unresolved infractions with their red/yellow severity, plus the activity feed for context.

**Run it:** serve this folder (`python3 -m http.server`) and open `index.html`. It renders from `sample-data.json` — fictional BrightPath Cleaning data, no account needed.

**Point it at real data:** the dashboard consumes one JSON object (shape documented in the adapter stub comment in `index.html`). With Chronotek Analytics on and the Chronotek connector added to ChatGPT or Claude, ask the assistant to fetch unresolved infractions and shape them into that object, then return it from `loadData()`. This is a read-only mirror of the review queue: it lists exceptions, it never resolves them — reviewing an infraction stays a person's action inside Chronotek.
