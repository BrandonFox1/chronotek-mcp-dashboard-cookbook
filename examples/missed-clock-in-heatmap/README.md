# Missed-Clock-In Heatmap

**What it shows:** missed clock-ins and clock-outs for the last four weeks as a heatmap — employees down the side, days of the week across the top, color deepening with frequency — plus a ranked repeat-offender table with each person's most recent miss and the pattern it suggests. A supervisor sees in five seconds whether misses are one person's habit, one weekday's scheduling problem, or noise.

**Chronotek data domains used:** **Infractions** — unresolved and resolved infractions for the period, and the multi-week infraction history report for the repeat-offender ranking.

**Run it:** serve this folder (`python3 -m http.server`) and open `index.html`. It renders from `sample-data.json` — fictional BrightPath Cleaning data, no account needed.

**Point it at real data:** the dashboard consumes one JSON object (shape documented in the adapter stub comment at the top of the script in `index.html`). With Chronotek Analytics on and the Chronotek connector added to ChatGPT or Claude, ask the assistant to fetch infractions for your period and shape them into that object, then return it from `loadData()`. The connector is read-only — this dashboard can display infractions, never resolve them.
