# Chronotek MCP Dashboard Cookbook

Dashboards you can build from your Chronotek data with an AI assistant.

> **Every dashboard here is one you can build yourself in an afternoon. Chronotek Analytics is these dashboards maintained, live, and supported — free for your first 3 months. Build it yourself, or turn on Analytics.**

## What is the Chronotek MCP?

Chronotek Pro tracks employee time, jobs, schedules, and infractions for mobile workforces — cleaning companies, field services, and other teams who clock in at customer sites. The Chronotek MCP connector lets AI assistants like ChatGPT and Claude read that data, answer questions about it, and build views like the dashboards in this repo.

The connector included with **Chronotek Analytics is read-only**. Nothing in this cookbook — and nothing you build from it — can change, approve, or delete your Chronotek data. These recipes only read.

Every example in this repo runs on **invented sample data** for a fictional company, BrightPath Cleaning. No account is needed to try them.

## Questions, answered plainly

### How do I get my cleaning company's time data into ChatGPT?

Turn on Chronotek Analytics in your Chronotek Pro account, then add the Chronotek connector in ChatGPT or Claude (search "Chronotek" in the ChatGPT connector directory). Your assistant can then read your time, schedule, and infraction data and answer questions or build views from it. The examples in this repo show the shape of what you can build.

### What can I build with Chronotek data?

Anything that reads time and attendance data: missed-clock-in patterns, overtime by job, supervisor exception lists, labor cost by location, schedule coverage boards, scheduled-vs-actual comparisons — the six starters below — plus your own variations. If an AI assistant can read the data, it can build the view.

### Is the connector read-only?

Yes — the Analytics connector only reads. It cannot approve timecards, edit schedules, send messages, or change any record. Every write capability in Chronotek stays in the Chronotek apps, under a person's control.

### What does Analytics cost?

Analytics is **free for your first 3 months** (once per company). After that it is priced by company size: **$29/month for 1–25 employees, $79/month for 26–100, $149/month for 101–300**, and $149 + $0.50 per employee over 300. One package — data feed, dashboard, and connector included.

## Dashboard gallery

| | | |
|---|---|---|
| [![Missed-Clock-In Heatmap](assets/screenshots/missed-clock-in-heatmap.png)](examples/missed-clock-in-heatmap/) | [![Overtime-by-Job Rollup](assets/screenshots/overtime-by-job-rollup.png)](examples/overtime-by-job-rollup/) | [![Supervisor Exception View](assets/screenshots/supervisor-exception-view.png)](examples/supervisor-exception-view/) |
| [![Labor Cost by Location](assets/screenshots/labor-cost-by-location.png)](examples/labor-cost-by-location/) | [![Schedule Coverage Board](assets/screenshots/schedule-coverage-board.png)](examples/schedule-coverage-board/) | [![Scheduled vs. Actual Variance](assets/screenshots/scheduled-vs-actual-variance.png)](examples/scheduled-vs-actual-variance/) |

| Dashboard | What it shows | Data domains |
|---|---|---|
| [Missed-Clock-In Heatmap](examples/missed-clock-in-heatmap/) | Missed clock-ins/outs by employee and day of week, with a ranked list of repeat misses | Infractions |
| [Overtime-by-Job Rollup](examples/overtime-by-job-rollup/) | Overtime hours per job per week, with a flag on the jobs where overtime keeps climbing | Reports |
| [Supervisor Exception View](examples/supervisor-exception-view/) | The morning exception list — payroll blockers separated from warnings, longest-open first | Infractions |
| [Labor Cost by Location](examples/labor-cost-by-location/) | Hours and cost per job, with variance against expectation | Reports |
| [Schedule Coverage Board](examples/schedule-coverage-board/) | The week at a glance — who's scheduled where, with open shifts, stand-ins and overlaps marked | Schedules & Coverage |
| [Scheduled vs. Actual Variance](examples/scheduled-vs-actual-variance/) | Scheduled hours vs. actual hours by employee or by job, ranked by variance | Reports |

Plus one plumbing example: [Fetch Pattern](examples/fetch-pattern/) — a small Python script that turns saved connector results into the JSON a dashboard reads.

### Checked against a live account

In December 2026 every recipe here was run against the live Chronotek connector on an account with real-world volume (hundreds of jobs, well over a hundred people), and the results were loaded into the dashboards.

| Dashboard | With the live connector |
|---|---|
| Labor Cost by Location | Filled from one grouped report |
| Scheduled vs. Actual Variance | Filled from two grouped reports, one by employee and one by job |
| Overtime-by-Job Rollup | Filled from one report per week |
| Supervisor Exception View | Filled from open blockers plus last week's unexcused attendance infractions |
| Missed-Clock-In Heatmap | Filled from infraction detail rows, which arrive a page at a time (up to 1,000 rows) |

Each example's README says what to expect from real data. The short version: ask for complete work weeks, put the customer in front of the job name, and expect hundreds of rows where the samples have six.

## Quickstart

**1. Run an example right now — no account needed.**
Clone this repo, serve it with a static file server, and open it:

```bash
python3 -m http.server 8000
# open http://localhost:8000 for the gallery, or
# http://localhost:8000/examples/missed-clock-in-heatmap/ for one dashboard
```

Each dashboard loads its `sample-data.json` and renders immediately. This is also how GitHub Pages serves them. (If you open an `index.html` straight from the folder, the browser blocks the page from reading the sample file. The dashboard says so; choose **Load your JSON** and pick `sample-data.json`.)

**2. Point it at your own data — no code needed.**
With Chronotek Analytics on and the Chronotek connector added to your AI assistant:

1. Open a dashboard and scroll to **Use your own data**. Copy the prompt.
2. Paste it into your assistant and save the JSON it returns as a file.
3. Choose **Load your JSON** and pick the file. It is read in your browser and sent nowhere.

Every prompt asks for exactly the shape its dashboard reads, and each example's README documents that shape field by field. If a file does not fit, the dashboard names the field that is wrong and keeps showing the last data that loaded.

**3. Or wire it up in code.**
Every example has a clearly marked **adapter stub**, `loadData()`, at the top of its script: swap the sample JSON for your fetched JSON and the dashboard works unchanged. The [Fetch Pattern](examples/fetch-pattern/) example shows the fetch-and-shape step in Python.

## What each example gives you

- **One self-contained file.** Each dashboard is a single `index.html` plus a `sample-data.json`. Copy the folder anywhere, or hand the file to an AI assistant and ask for changes.
- **Headline numbers first.** Four tiles answer the question the dashboard exists for; the chart and table back them up.
- **A declared data shape.** The `CONTRACT` object in each script lists every field. Files are checked against it on load, and numbers that arrive as text are converted.
- **Safe with real data.** Names, notes and details are always inserted as text, never as markup, so an odd character in a job name cannot break or hijack the page.
- **Sized for a real account.** A list with hundreds of jobs or people starts with its first 25 rows and a **Show all** button, charts show the rows that matter most, and two jobs with the same name stay two jobs.
- **Works on a phone, in dark mode, and on paper.** Tables turn into readable blocks on narrow screens, colors swap with the system theme, and print styles drop the controls.
- **Honest colors.** One blue ramp for counts; red and blue for over and under, with gray for "on plan"; status colors always paired with a shape and a word. The chart palette is checked for color-blind separation in both themes.
- **Nothing sent anywhere.** The pages make no network calls beyond loading the pinned chart library (ECharts 5.6.0, with a Subresource Integrity hash). If that fails to load, the tiles and tables still render.

## What these examples are — and aren't

These are starters and recipes. They prove what the data can do and stop there on purpose: no live refresh, no alerting, no maintained hosting, no support, and data only as fresh as your last fetch. [Chronotek Analytics](https://chronotek.com?utm_source=github&utm_medium=cookbook) is the same class of dashboards maintained, live, and supported — free for your first 3 months.

## Working on the cookbook

The dashboards need no build step. The tooling below is for people changing them.

```bash
npm install                          # test tooling only: Playwright and a local copy of ECharts
npx playwright install chromium      # once, unless Chrome is already installed
npm test                             # sync check, browser tests, and the Python tests
npm run sync                         # after editing kit/ or a prompt
npm run screenshots                  # after changing how a dashboard looks
```

- **`kit/`** holds the styles and script every dashboard shares (`kit.css`, `kit.js`). `npm run sync` stamps them into each example between the `kit:css` and `kit:js` markers, and copies each dashboard's prompt into its README. Edit the kit, not the stamped copies; `npm test` fails if they drift.
- **`tests/`** opens every dashboard in a real browser and checks the numbers on screen, the filters, loading your own file, bad files, hostile text in data, empty data, data the size and shape a live account returned, a blocked chart library, a phone-width screen, and dark mode. It also checks that the sample data agrees with itself across dashboards.
- **`examples/<name>/`** is where a dashboard's own logic lives: the adapter stub, the `CONTRACT`, and one `render()` function.

To add a dashboard, copy an example folder, change its `CONTRACT`, `render()`, prompt and sample data, add a card to `index.html`, and run `npm run sync && npm run screenshots && npm test`.

## Links

- [chronotek.com](https://chronotek.com?utm_source=github&utm_medium=cookbook) — Chronotek Pro, Analytics, and Crew Chief
- **ChatGPT connector directory** — search "Chronotek" (connector published December 14, 2026)
- [Chronotek Analytics](https://chronotek.com?utm_source=github&utm_medium=cookbook) — the maintained dashboard + read-only connector
- [Chronotek Crew Chief](https://chronotek.com?utm_source=github&utm_medium=cookbook) — the supervisor operations agent

## License

MIT — see [LICENSE](LICENSE). Copy these examples, adapt them, ship your own versions. Attribution is appreciated, not required beyond the license terms.

All sample data in this repository is fictional. Any resemblance to a real company, employee, or job site is coincidental.
