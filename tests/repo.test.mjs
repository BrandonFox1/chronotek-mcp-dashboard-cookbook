/* Checks that need no browser: the sample data agrees with itself, the pinned
   chart library is the one the integrity hash describes, and the docs point
   at things that exist. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { echartsFile } from '../tools/browser.mjs';
import { promptOf } from '../tools/sync.mjs';
import { dashboards, root, sample } from './helpers.mjs';

const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const sum = list => list.reduce((a, b) => a + b, 0);

const JOBS = ['Northgate Medical Center', 'Riverside Office Park', 'Harborview Hotel', 'Elm Street School', 'City Library Central', 'Westfield Retail Plaza'];
const WITH_CHART = ['labor-cost-by-location', 'overtime-by-job-rollup', 'scheduled-vs-actual-variance', 'supervisor-exception-view'];

test('there are six dashboards', () => {
  assert.equal(dashboards.length, 6);
});

test('every sample file is labeled as sample data for the same fictional company', () => {
  for (const name of dashboards) {
    const data = sample(name);
    assert.equal(data.sample, true, `${name}: "sample": true is what makes the page say "Sample data"`);
    assert.equal(data.company, 'BrightPath Cleaning', name);
    assert.ok(data.period && data.note, `${name}: period and note`);
  }
});

test('sample data never names a job outside the six BrightPath jobs', () => {
  const named = [
    ...sample('labor-cost-by-location').jobs.map(j => j.job),
    ...sample('overtime-by-job-rollup').jobs.map(j => j.job),
    ...sample('schedule-coverage-board').rows.map(r => r.job),
    ...sample('scheduled-vs-actual-variance').employees.map(e => e.job),
    ...sample('supervisor-exception-view').exceptions.map(e => e.job),
    ...sample('missed-clock-in-heatmap').repeatOffenders.map(o => o.lastMiss.split(', ')[1]),
  ];
  for (const job of named) assert.ok(JOBS.includes(job), `unknown job "${job}"`);
});

test('labor cost and overtime agree on paid hours for every job', () => {
  const weekly = new Map(sample('overtime-by-job-rollup').jobs.map(j => [j.job, sum(j.weeklyTotalHours)]));
  for (const job of sample('labor-cost-by-location').jobs) {
    assert.equal(job.hours, weekly.get(job.job), `${job.job}: four weekly totals should add up to the labor-cost hours`);
  }
});

test('heatmap: each "most recent miss" falls on a weekday that person has a miss on', () => {
  const data = sample('missed-clock-in-heatmap');
  for (const entry of data.repeatOffenders) {
    const employee = data.employees.indexOf(entry.employee);
    assert.notEqual(employee, -1, `${entry.employee} is not in "employees"`);
    const day = data.days.indexOf(entry.lastMiss.slice(0, 3));
    const count = sum(data.matrix.filter(([e, d]) => e === employee && d === day).map(([, , c]) => c));
    assert.ok(count > 0, `${entry.employee}: last miss is on ${entry.lastMiss.slice(0, 3)}, but the grid shows none that day`);
    const iso = /\d{4}-\d{2}-\d{2}/.exec(entry.lastMiss)[0];
    assert.equal(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${iso}T00:00:00Z`).getUTCDay()], entry.lastMiss.slice(0, 3), `${iso} is not a ${entry.lastMiss.slice(0, 3)}`);
  }
});

test('exception list and heatmap tell the same story about the same people', () => {
  const heat = sample('missed-clock-in-heatmap');
  const total = name => sum(heat.matrix.filter(([e]) => heat.employees[e] === name).map(([, , c]) => c));
  const exceptions = sample('supervisor-exception-view').exceptions;
  const maya = exceptions.find(e => e.employee === 'Maya Torres');
  assert.equal(total('Maya Torres'), 9);
  assert.match(maya.detail, /Ninth missed clock event/);
  for (const item of exceptions.filter(e => e.type === 'Missed clock-out')) {
    const last = heat.repeatOffenders.find(o => o.employee === item.employee).lastMiss;
    assert.ok(last.includes(item.date) && last.includes(item.job), `${item.employee}: heatmap says "${last}", exception says ${item.date} at ${item.job}`);
  }
});

test('exception dates match the weekday written in "when", and none is after the review date', () => {
  const data = sample('supervisor-exception-view');
  for (const item of data.exceptions) {
    assert.ok(item.date <= data.asOf, `${item.employee}: ${item.date} is after ${data.asOf}`);
    if (item.when.includes(item.date)) {
      const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date(`${item.date}T00:00:00Z`).getUTCDay()];
      assert.ok(item.when.startsWith(weekday), `${item.when}: ${item.date} is a ${weekday}`);
    }
  }
});

test('near-overtime warning agrees with the scheduled-vs-actual hours', () => {
  const james = sample('scheduled-vs-actual-variance').employees.find(e => e.employee === 'James Okafor');
  const warning = sample('supervisor-exception-view').exceptions.find(e => e.employee === 'James Okafor');
  const [latest, before] = warning.detail.match(/\d+\.\d+/g).map(Number);
  assert.equal(latest + before, james.actualHours);
});

test('the pinned ECharts build matches its integrity hash and the installed test copy', () => {
  const version = JSON.parse(read('package.json')).devDependencies.echarts;
  const hash = 'sha384-' + createHash('sha384').update(fs.readFileSync(echartsFile)).digest('base64');
  for (const name of dashboards) {
    const html = read(`examples/${name}/index.html`);
    const tag = html.match(/<script async src="https:\/\/cdn\.jsdelivr\.net\/npm\/echarts@([^/]+)\/dist\/echarts\.min\.js" integrity="([^"]+)" crossorigin="anonymous"><\/script>/);
    assert.equal(Boolean(tag), WITH_CHART.includes(name), `${name}: ECharts tag ${WITH_CHART.includes(name) ? 'missing or malformed' : 'present but unused'}`);
    if (!tag) continue;
    assert.equal(tag[1], version, `${name}: page loads ECharts ${tag[1]}, tests run ${version}`);
    assert.equal(tag[2], hash, `${name}: integrity hash does not match echarts@${version}`);
  }
});

test('every page has the basics a phone and a search result need', () => {
  for (const file of ['index.html', ...dashboards.map(name => `examples/${name}/index.html`)]) {
    const html = read(file);
    assert.match(html, /<html lang="en">/, file);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/, file);
    assert.match(html, /<meta name="description" content="[^"]{50,}">/, file);
    assert.equal(html.match(/<h1[ >]/g).length, 1, `${file}: exactly one h1`);
  }
});

test('each example README carries its dashboard prompt and documents every contract field', () => {
  for (const name of dashboards) {
    const html = read(`examples/${name}/index.html`);
    const readme = read(`examples/${name}/README.md`);
    assert.ok(readme.includes(promptOf(html, name)), `${name}: README prompt is stale (npm run sync)`);
    const contract = html.slice(html.indexOf('const CONTRACT = {'), html.indexOf('};', html.indexOf('const CONTRACT = {')));
    const fields = [...contract.matchAll(/^\s+'?([A-Za-z]+)\??'?:/gm)].map(match => match[1]);
    assert.ok(fields.length >= 2, `${name}: could not read the contract`);
    for (const field of fields) assert.ok(readme.includes(field), `${name}: README does not mention "${field}"`);
    for (const field of fields) assert.ok(promptOf(html, name).includes(`"${field}"`) || /Pct|Threshold|actualCost/.test(field), `${name}: prompt does not show "${field}"`);
  }
});

test('the prompt in each dashboard is itself a valid example of the shape', () => {
  for (const name of dashboards) {
    const prompt = promptOf(read(`examples/${name}/index.html`), name);
    const json = prompt.slice(prompt.indexOf('{'), prompt.lastIndexOf('}') + 1);
    assert.doesNotThrow(() => JSON.parse(json), `${name}: the JSON in the prompt does not parse`);
  }
});

/* Three things the first run against a live account taught, kept true from here on. */
test('prompts that cover a span of weeks ask for complete work weeks', () => {
  // The connector's "last N weeks" includes the week in progress, where today's shifts count as scheduled before they are worked.
  for (const name of ['labor-cost-by-location', 'overtime-by-job-rollup', 'scheduled-vs-actual-variance', 'missed-clock-in-heatmap']) {
    const prompt = promptOf(read(`examples/${name}/index.html`), name);
    assert.match(prompt, /complete work weeks/, `${name}: prompt should ask for complete work weeks`);
    assert.match(prompt, /Leave out the week in progress/, `${name}: prompt should leave out the week in progress`);
    assert.doesNotMatch(prompt, /last (two|four) weeks\b/, `${name}: "the last four weeks" includes the week in progress`);
  }
});

test('prompts that list jobs ask for the customer in front of the job name, and for one grouped report', () => {
  // Job names alone repeat ("Office" at forty customers), and one call per job does not scale.
  for (const name of ['labor-cost-by-location', 'overtime-by-job-rollup', 'scheduled-vs-actual-variance']) {
    const prompt = promptOf(read(`examples/${name}/index.html`), name);
    assert.match(prompt, /Put the customer in front of the job name/, name);
    assert.match(prompt, /"job": "Customer name \u2014 Job name"/, name);
    assert.match(prompt, /not one (job|person or one job) at a time/, name);
  }
});

test('the exception prompt and the fetch pattern use the connector\u2019s own words', () => {
  const prompt = promptOf(read('examples/supervisor-exception-view/index.html'), 'supervisor-exception-view');
  for (const word of ['blocker', 'attendance', 'advisory']) assert.ok(prompt.includes(`"${word}"`), `exception prompt should name "${word}"`);
  const contract = read('examples/supervisor-exception-view/index.html').match(/severity: 'one of: ([^']+)'/)[1].split(', ');
  assert.deepEqual(contract, ['blocker', 'attendance', 'advisory', 'red', 'yellow']);
  const response = JSON.parse(read('examples/fetch-pattern/sample-response.json'));
  assert.equal(response.rows.length, response.meta.row_count, 'the sample response is a complete result');
  for (const row of response.rows) {
    assert.deepEqual(Object.keys(row), ['employee_name', 'day_local', 'shift_date_local', 'jobsite_name', 'type_key', 'type_name', 'severity']);
    assert.ok(['noshow', 'missedclockout'].includes(row.type_key));
  }
});

test('links in the gallery page, README and llms.txt point at files that exist', () => {
  const local = [
    ...[...read('index.html').matchAll(/(?:href|src|srcset)="((?:examples|assets)\/[^"]+)"/g)].map(m => m[1]),
    ...[...read('README.md').matchAll(/\]\(((?:examples|assets|LICENSE)[^)]*)\)/g)].map(m => m[1]),
    ...[...read('llms.txt').matchAll(/\]\((examples\/[^)]+)\)/g)].map(m => m[1]),
  ];
  assert.ok(local.length > 30);
  for (const target of local) {
    const file = path.join(root, target.endsWith('/') ? `${target}index.html` : target);
    assert.ok(fs.existsSync(file) || fs.existsSync(path.join(root, target, 'README.md')), `missing: ${target}`);
  }
  for (const name of dashboards) {
    for (const file of ['index.html', 'README.md', 'llms.txt']) assert.ok(read(file).includes(`examples/${name}/`), `${file} does not link ${name}`);
  }
});
