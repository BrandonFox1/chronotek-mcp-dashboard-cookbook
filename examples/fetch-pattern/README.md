# Fetch Pattern

**What it shows:** the plumbing every dashboard in this cookbook rests on, in three steps:

1. **Fetch.** An AI assistant with the Chronotek connector (or any MCP client) calls a read-only tool and gets JSON records back.
2. **Shape.** Plain code turns those records into the small, exact JSON object a dashboard reads.
3. **Render.** The dashboard, a single HTML file, loads that JSON and draws.

`fetch_example.py` demonstrates step 2. It reads `sample-response.json` (invented infraction records, in the flat shape an MCP tool result takes after JSON parsing) and produces exactly the object the [Missed-Clock-In Heatmap](../missed-clock-in-heatmap/) reads. It makes no network connection and calls no live system.

**Run it** (Python 3.8 or newer, standard library only, from any folder):

```bash
python3 fetch_example.py                 # shapes sample-response.json and prints the result
python3 fetch_example.py out.json        # also writes it to out.json
python3 fetch_example.py -i mine.json out.json --company "My Company"
```

Then open the heatmap dashboard, choose **Load your JSON**, and pick `out.json`.

**Point it at real data:** have your assistant save the records it fetched as a JSON file shaped like `sample-response.json` — a `records` list where each record has `employee`, `date` (`YYYY-MM-DD`), `type`, and `job` — and pass that file with `-i`. A real response's field names follow the tool that produced it; rename them in one place, at the top of `shape_heatmap`, and the rest of the script is unchanged. If a record is missing a field, the script says which record and which field.

**What the shaping does:** keeps `missed_clock_in` and `missed_clock_out` records, counts them per employee and weekday, ranks employees by total, and notes each repeat offender's most recent miss with its weekday and job. The dashboard works out the totals and the pattern notes from those counts.

**Test it:**

```bash
python3 -m unittest discover -s examples/fetch-pattern -p 'test_*.py'
```

The connector used this way is read-only. Nothing in this pattern writes, approves, or changes Chronotek data.
