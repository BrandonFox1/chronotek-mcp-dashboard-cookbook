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

| Dashboard | What it shows | Data domains |
|---|---|---|
| [Missed-Clock-In Heatmap](examples/missed-clock-in-heatmap/) | Missed clock-ins/outs by employee and day of week, with a repeat-offender ranking | Infractions |
| [Overtime-by-Job Rollup](examples/overtime-by-job-rollup/) | Overtime hours per job per week, trends, and threshold flags | Reports |
| [Supervisor Exception View](examples/supervisor-exception-view/) | The morning exception list — payroll blockers separated from warnings | Infractions |
| [Labor Cost by Location](examples/labor-cost-by-location/) | Hours and cost per job, with variance against expectation | Reports |
| [Schedule Coverage Board](examples/schedule-coverage-board/) | The week at a glance — who's scheduled where, open shifts highlighted | Schedules & Coverage |
| [Scheduled vs. Actual Variance](examples/scheduled-vs-actual-variance/) | Scheduled hours vs. actual hours, ranked by variance | Reports |

Plus one plumbing example: [Fetch Pattern](examples/fetch-pattern/) — a small Python script showing how MCP-shaped responses become the JSON these dashboards consume.

## Quickstart

**1. Run an example right now — no account needed.**
Clone this repo, serve any example folder with a static file server, and open it:

```bash
cd examples/missed-clock-in-heatmap
python3 -m http.server 8000
# open http://localhost:8000
```

Each dashboard loads its `sample-data.json` and renders immediately. (Opening the HTML file directly also works in most browsers; a local server is the reliable route, and it's how GitHub Pages serves them.)

**2. Point it at your own data.**
With Chronotek Analytics on and the Chronotek connector added to your AI assistant, ask the assistant to fetch the data a dashboard needs — infractions, a report, a week's schedules — and save the result as JSON. Every example has a clearly marked **adapter stub**: swap the sample JSON for your fetched JSON and the dashboard works unchanged. The [Fetch Pattern](examples/fetch-pattern/) example shows the fetch-and-shape step in Python.

## What these examples are — and aren't

These are starters and recipes. They prove what the data can do and stop there on purpose: no live refresh, no alerting, no maintained hosting, no support, and data only as fresh as your last fetch. [Chronotek Analytics](https://chronotek.com?utm_source=github&utm_medium=cookbook) is the same class of dashboards maintained, live, and supported — free for your first 3 months.

## Links

- [chronotek.com](https://chronotek.com?utm_source=github&utm_medium=cookbook) — Chronotek Pro, Analytics, and Crew Chief
- **ChatGPT connector directory** — search "Chronotek" (connector published December 14, 2026)
- [Chronotek Analytics](https://chronotek.com?utm_source=github&utm_medium=cookbook) — the maintained dashboard + read-only connector
- [Chronotek Crew Chief](https://chronotek.com?utm_source=github&utm_medium=cookbook) — the supervisor operations agent

## License

MIT — see [LICENSE](LICENSE). Copy these examples, adapt them, ship your own versions. Attribution is appreciated, not required beyond the license terms.

All sample data in this repository is fictional. Any resemblance to a real company, employee, or job site is coincidental.
