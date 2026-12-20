# Scheduled vs. Actual Variance

**What it shows:** scheduled hours against actual hours per employee for the period, ranked by the size of the gap, with a plain-language pattern note for each. Persistent over-runs point at understaffed sites or unrealistic schedules; persistent under-runs point at coverage that exists on paper but not in fact. Both are schedule-design problems, and this is the view that separates them from one-off noise.

**Chronotek data domains used:** **Reports** — the scheduled vs. actual report, with the time analysis report behind the pattern notes.

**Run it:** serve this folder (`python3 -m http.server`) and open `index.html`. It renders from `sample-data.json` — fictional BrightPath Cleaning data, no account needed.

**Point it at real data:** the dashboard consumes one JSON object (shape documented in the adapter stub comment in `index.html`). With Chronotek Analytics on and the Chronotek connector added to ChatGPT or Claude, ask the assistant to pull scheduled vs. actual for your period and shape it into that object, then return it from `loadData()`. Read-only: if a schedule needs changing, that happens in Chronotek — this dashboard only shows why it should.
