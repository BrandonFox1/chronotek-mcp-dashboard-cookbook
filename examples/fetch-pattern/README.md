# Fetch Pattern

**What it shows:** the plumbing every dashboard in this cookbook rests on, in three steps:

1. **Fetch.** An AI assistant with the Chronotek connector (or any MCP client) calls a read-only tool and gets JSON back.
2. **Shape.** Plain code turns that JSON into the small, exact JSON object a dashboard reads.
3. **Render.** The dashboard, a single HTML file, loads that JSON and draws.

`fetch_example.py` demonstrates step 2. It reads `sample-response.json` (invented infraction rows, shaped like the result of the connector's infraction detail report) and produces exactly the object the [Missed-Clock-In Heatmap](../missed-clock-in-heatmap/) reads. It makes no network connection and calls no live system.

**Run it** (Python 3.8 or newer, standard library only, from any folder):

```bash
python3 fetch_example.py                 # shapes sample-response.json and prints the result
python3 fetch_example.py out.json        # also writes it to out.json
python3 fetch_example.py -i page1.json -i page2.json out.json --company "My Company"
```

Then open the heatmap dashboard, choose **Load your JSON**, and pick `out.json`.

**Point it at real data:** ask your assistant for the infraction detail rows for No-Show Alerts and Missed Clock Outs over the period you want, and have it save each result exactly as the connector returned it. Pass every saved file with its own `-i`. A long result comes a page at a time; each page says how many rows the whole result has, and the script warns you when the files you gave it fall short of that number, so a forgotten page cannot quietly lower the counts.

The script reads four fields from each row and ignores the rest:

| It needs | Connector field | In a hand-made file |
|---|---|---|
| Who | `employee_name` | `employee` |
| The day of the shift | `day_local` (or `shift_date_local`) | `date`, as `YYYY-MM-DD` |
| What kind of infraction | `type_key` | `type` |
| Where (optional) | `jobsite_name` | `job` |

A hand-made file is a `records` list with the plain names in the last column. Results saved as raw MCP content blocks (`[{"type": "text", "text": "{...}"}]`) are unwrapped. If a row is missing a field, the script says which row and which field. To shape a different report, change the `FIELDS` table at the top of the script.

**What the shaping does:** keeps the missed clock events (`noshow` and `missedclockout` in the connector, `missed_clock_in` and `missed_clock_out` in a hand-made file), counts them per employee and weekday, ranks employees by total, and notes each repeat offender's most recent miss with its weekday and job. The dashboard works out the totals and the pattern notes from those counts.

**Checked on a live account (December 2026):** four saved pages of real connector results, several hundred rows in all, went through this script unchanged and loaded straight into the heatmap. Given only the first page, it warned that most of the rows were missing.

**Test it:**

```bash
python3 -m unittest discover -s examples/fetch-pattern -p 'test_*.py'
```

The connector used this way is read-only. Nothing in this pattern writes, approves, or changes Chronotek data.
