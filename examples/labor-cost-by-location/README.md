# Labor Cost by Location

**What it shows:** labor cost per job for the period — hours, average wage, actual cost against expected cost, and the variance in dollars and percent, overruns in red. This is the view that answers "which site is eating the margin?" before the month closes instead of after.

**Chronotek data domains used:** **Reports** — the paid-hours rollup for hours by job, and the job cost variance report for expected-vs-actual cost. (In real accounts, dollar reports appear only on connections with financial visibility; every dollar in this repo's sample data is synthetic.)

**Run it:** serve this folder (`python3 -m http.server`) and open `index.html`. It renders from `sample-data.json` — fictional BrightPath Cleaning data, no account needed.

**Point it at real data:** the dashboard consumes one JSON object (shape documented in the adapter stub comment in `index.html`). With Chronotek Analytics on and the Chronotek connector added to ChatGPT or Claude, ask the assistant to pull the paid-hours rollup and cost variance for your period and shape them into that object, then return it from `loadData()`. Read-only throughout — the dashboard displays cost, it changes nothing.
