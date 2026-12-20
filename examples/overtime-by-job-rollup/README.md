# Overtime-by-Job Rollup

**What it shows:** overtime hours per job per week over four weeks — a trend line per job, a totals table with each job's overtime share of its total hours, and a flag on jobs where overtime is climbing week over week. Overtime usually grows quietly at one site long before it shows in company totals; this view catches it at the job where it starts.

**Chronotek data domains used:** **Reports** — the overtime watch report for weekly overtime by job, and the paid-hours rollup for total hours.

**Run it:** serve this folder (`python3 -m http.server`) and open `index.html`. It renders from `sample-data.json` — fictional BrightPath Cleaning data, no account needed.

**Point it at real data:** the dashboard consumes one JSON object (shape documented in the adapter stub comment in `index.html`). With Chronotek Analytics on and the Chronotek connector added to ChatGPT or Claude, ask the assistant to pull the overtime watch and paid-hours rollup for your period and shape them into that object, then return it from `loadData()`. Read-only: this dashboard reports overtime, it cannot approve or change any timecard.
