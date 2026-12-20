# Schedule Coverage Board

**What it shows:** the coming week as one grid — jobs down the side, days across the top, the assigned employee in every cell — with the three things a supervisor hunts for highlighted: **open shifts** nobody holds yet, **stand-in slots** (*Any Employee) that cover a shift without a named person, and **overlaps** where two people hold the same slot.

**Chronotek data domains used:** **Schedules & Coverage** — schedules by job for the week, coverage gaps, and stand-in coverage assignments.

**Run it:** serve this folder (`python3 -m http.server`) and open `index.html`. It renders from `sample-data.json` — fictional BrightPath Cleaning data, no account needed.

**Point it at real data:** the dashboard consumes one JSON object (shape documented in the adapter stub comment in `index.html`). With Chronotek Analytics on and the Chronotek connector added to ChatGPT or Claude, ask the assistant to fetch the week's schedules and coverage gaps and shape them into that object, then return it from `loadData()`. The board only displays coverage — assigning a stand-in or resolving an overlap happens in Chronotek, by a person.
