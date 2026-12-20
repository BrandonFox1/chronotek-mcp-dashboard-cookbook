/* A real account is not the tidy six-job sample. These tests load data the size
   and shape a live Chronotek connector returns for an account with real-world
   volume (hundreds of jobs, well over a hundred people, hundreds of missed
   clock events in four weeks) and check that every dashboard stays usable.
   Every name and number here is invented. */
import assert from 'node:assert/strict';
import test, { after, afterEach, before, describe } from 'node:test';
import { MINUS, badge, banner, closePages, dashboards, loadFile, openDashboard, overflow, sampleLoaded, start, stop, texts, tileValues } from './helpers.mjs';

before(start);
afterEach(closePages);
after(stop);

const range = n => Array.from({ length: n }, (_, i) => i);
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CUSTOMERS = range(40).map(i => `Customer ${String.fromCharCode(65 + (i % 26))}${i} Holdings and Property Group`);
// What job lists really look like: a few names used over and over, told apart only by the customer.
const SHORT = ['Evening Clean', 'Office', 'Day Porter', 'Main Building', 'Floors'];
const shortJob = i => SHORT[i % SHORT.length];
const fullJob = i => `${CUSTOMERS[i % CUSTOMERS.length]} \u2014 ${shortJob(i)} ${Math.floor(i / CUSTOMERS.length) + 1}`;

const ACCOUNT = {
  'labor-cost-by-location': {
    jobs: range(200).map(i => ({ job: fullJob(i), hours: 20 + i, actualCost: 500 + i * 13, expectedCost: i % 17 === 0 ? 0 : 520 + ((i * 37) % 200) * 5 })),
  },
  'missed-clock-in-heatmap': {
    days: DAYS, employees: range(130).map(i => `Employee Number ${i}`),
    matrix: range(130).flatMap(e => range(7).filter(d => (e + d) % 3 === 0).map(d => [e, d, 1 + ((e * 5 + d) % 4)])),
  },
  'overtime-by-job-rollup': {
    weeks: ['Nov 22', 'Nov 29', 'Dec 6', 'Dec 13'],
    jobs: range(200).map(i => ({ job: shortJob(i), weeklyTotalHours: [40 + i, 40 + i, 40 + i, 40 + i], weeklyOvertimeHours: i < 6 ? [1, 2 + i, 3 + i, 6 + i] : [0, 0, 0, 0] })),
  },
  'schedule-coverage-board': {
    days: DAYS,
    rows: range(120).map(i => ({ job: fullJob(i), cells: range(7).map(d => ((i + d) % 11 === 0 ? { type: 'open' } : { type: 'assigned', employee: `Employee ${i + d}` })) })),
  },
  'scheduled-vs-actual-variance': {
    employees: range(170).map(i => ({ employee: `Employee Number ${i}`, scheduledHours: i % 30 === 0 ? 0 : 20 + (i % 50), actualHours: 18 + ((i * 7) % 55) })),
    jobs: range(200).map(i => ({ job: fullJob(i), scheduledHours: 20 + (i % 60), actualHours: 15 + ((i * 11) % 70) })),
  },
  'supervisor-exception-view': {
    asOf: '2026-12-20',
    exceptions: range(150).map(i => ({
      severity: i < 8 ? 'blocker' : i % 5 === 0 ? 'advisory' : 'attendance',
      type: i < 8 ? 'Missed Clock Out' : i % 5 === 0 ? 'Left Jobsite' : 'No-Show Alert',
      employee: `Employee Number ${i}`,
      ...(i % 40 === 3 ? {} : { job: fullJob(i % 64) }),
      date: `2026-12-${String(4 + (i % 16)).padStart(2, '0')}`,
    })),
  },
};

// Tallest the page may be once the account-sized file is in. Before long lists
// started short, the same files ran from 17,000 px (desktop) to 45,000 px (phone).
const TALLEST = { 1200: 4600, 390: 9000 };
const LIST = {
  'labor-cost-by-location': '#rows tr',
  'missed-clock-in-heatmap': '#heat tbody tr',
  'overtime-by-job-rollup': '#rows tr',
  'schedule-coverage-board': '#board tbody tr',
  'scheduled-vs-actual-variance': '#rows tr',
  'supervisor-exception-view': '#rows tr',
};
const pageHeight = page => page.evaluate(() => document.documentElement.scrollHeight);

describe('an account-sized file', () => {
  for (const name of dashboards) {
    test(`${name}: stays a page you can scroll, on a desktop and on a phone`, async () => {
      for (const width of [1200, 390]) {
        const { page, errors } = await openDashboard(name, { width, height: 844 });
        await loadFile(page, ACCOUNT[name], `account-${width}.json`);
        assert.equal(await banner(page), '');
        assert.equal(await badge(page), 'Your data');
        assert.ok(await overflow(page) <= 0, `${width}px: page is wider than the screen`);
        const height = await pageHeight(page);
        assert.ok(height <= TALLEST[width], `${width}px: page is ${height} px tall`);
        assert.equal((await texts(page, LIST[name])).length, 25, 'the long list starts with its first 25 rows');
        assert.deepEqual(errors, []);
        await closePages();
      }
    });

    test(`${name}: "Show all" opens the whole list and a new file closes it again`, async () => {
      const { page, errors } = await openDashboard(name);
      await loadFile(page, ACCOUNT[name], 'account.json');
      const button = page.locator('.more button').first();
      const label = await button.textContent();
      const total = Number(/^Show all ([\d,]+) /.exec(label)?.[1].replace(',', ''));
      assert.ok(total > 25, `button reads "${label}"`);
      await button.click();
      assert.equal((await texts(page, LIST[name])).length, total);
      assert.match(await page.locator('.more button').first().textContent(), /^Show only the first 25$/);
      await page.click('[data-action="reset"]');
      await sampleLoaded(page);
      assert.equal(await page.locator('.more:visible').count(), 0, 'the six-row sample needs no "Show all"');
      assert.deepEqual(errors, []);
    });
  }
});

describe('labor cost at account size', () => {
  test('the chart shows both ends of the ranking and the totals still cover every job', async () => {
    const { page } = await openDashboard('labor-cost-by-location');
    const data = ACCOUNT['labor-cost-by-location'];
    await loadFile(page, data, 'account.json');
    const chart = await page.evaluate(() => {
      const option = echarts.getInstanceByDom(document.querySelector('#chart')).getOption();
      return { names: option.yAxis[0].data, values: option.series[0].data.map(point => point.value), height: document.querySelector('#chart').offsetHeight };
    });
    assert.equal(chart.names.length, 25, '12 highest, a gap, 12 lowest');
    assert.equal(chart.names[12], '176 more jobs');
    assert.equal(chart.values[12], null);
    assert.ok(chart.values.slice(0, 12).every(value => value > 0) && chart.values.slice(13).every(value => value < 0));
    assert.ok(chart.height < 1000, `chart is ${chart.height} px tall`);
    assert.match(await page.textContent('#chart-sub'), /Showing the 12 highest and the 12 lowest of 200 jobs; the table lists them all\.$/);
    const actual = data.jobs.reduce((sum, job) => sum + job.actualCost, 0);
    assert.equal((await tileValues(page))[0], `$${actual.toLocaleString('en-US')}`);
    assert.match((await texts(page, '#totals tr'))[0], new RegExp(`^All jobs .* \\$${actual.toLocaleString('en-US')} `));
  });

  test('a job nobody scheduled counts as over plan, with no percent to show', async () => {
    const { page } = await openDashboard('labor-cost-by-location');
    await page.evaluate(() => Cookbook.load({ jobs: [
      { job: 'Scheduled', hours: 10, actualCost: 150, expectedCost: 200 },
      { job: 'Never scheduled', hours: 4, actualCost: 60, expectedCost: 0 },
    ] }));
    const rows = await texts(page, '#rows tr');
    assert.match(rows[0], /^Never scheduled Over plan: \+\$60 \(no expected cost\) \$60 \$0 /);
    assert.match(rows[1], new RegExp(`^Scheduled Under plan: ${MINUS}\\$50 \\(${MINUS}25\\.0%\\)`));
  });

  test('long "Customer \u2014 Job" names keep both ends on the chart', async () => {
    const { page } = await openDashboard('labor-cost-by-location', { width: 390, height: 844 });
    await loadFile(page, ACCOUNT['labor-cost-by-location'], 'account.json');
    const names = await page.evaluate(() => echarts.getInstanceByDom(document.querySelector('#chart')).getOption().yAxis[0].data);
    assert.equal(names[12], '176 more jobs', 'the gap row is short enough to stay whole on a phone');
    const jobs = names.filter(name => !/more jobs$/.test(name));
    assert.ok(jobs.every(name => /^Cust.*\u2026.* \d$/.test(name)), `expected the customer at the start and the job at the end: ${jobs.slice(0, 3).join(' | ')}`);
    const fitted = await page.evaluate(() => [
      Cookbook.axis.fitLabel('Short', 120),
      Cookbook.axis.fitLabel('First National Bank of Springfield \u2014 Trust Department', 120),
      Cookbook.axis.fitLabel('First National Bank of Springfield \u2014 Operations Center', 120),
    ]);
    assert.equal(fitted[0], 'Short');
    assert.match(fitted[1], /^First.*\u2026.*ment$/);
    assert.notEqual(fitted[1], fitted[2], 'two jobs of one customer stay different after shortening');
  });
});

describe('overtime at account size', () => {
  test('jobs that share a name stay separate rows, lines and legend entries', async () => {
    const { page, errors } = await openDashboard('overtime-by-job-rollup');
    await page.evaluate(() => Cookbook.load({
      weeks: ['W1', 'W2', 'W3'],
      jobs: [
        { job: 'Evening Clean', weeklyTotalHours: [100, 100, 100], weeklyOvertimeHours: [2, 6, 12] },
        { job: 'Evening Clean', weeklyTotalHours: [100, 100, 100], weeklyOvertimeHours: [1, 4, 9] },
        { job: 'Office', weeklyTotalHours: [100, 100, 100], weeklyOvertimeHours: [0, 0, 0] },
      ],
    }));
    assert.deepEqual(await texts(page, '#rows th'), ['Evening Clean Overtime climbing', 'Evening Clean Overtime climbing', 'Office']);
    assert.deepEqual((await texts(page, '#legend li')), ['Evening Clean', 'Evening Clean', '1 other job']);
    const colors = await page.$$eval('#legend .key', keys => keys.map(key => getComputedStyle(key).backgroundColor));
    assert.notEqual(colors[0], colors[1], 'the two Evening Clean lines are different colors');
    const lines = await page.evaluate(() => echarts.getInstanceByDom(document.querySelector('#chart')).getOption().series.map(series => [series.name, series.lineStyle.color, series.data.at(-1)]));
    assert.equal(lines.length, 3);
    assert.notEqual(lines[0][1], lines[1][1]);
    assert.deepEqual(lines.map(line => line[2]), [12, 9, 0]);
    assert.deepEqual((await tileValues(page)).slice(0, 3), ['34', '21', '2 of 3']);
    assert.deepEqual(errors, []);
  });

  test('200 jobs with a handful in overtime: the flagged ones are found and named', async () => {
    const { page } = await openDashboard('overtime-by-job-rollup');
    await loadFile(page, ACCOUNT['overtime-by-job-rollup'], 'account.json');
    assert.equal((await tileValues(page))[2], '6 of 200');
    const legend = await texts(page, '#legend li');
    assert.equal(legend.length, 6, 'five colors at most, then everyone else');
    assert.equal(legend.at(-1), '195 other jobs');
    assert.equal((await texts(page, '#rows tr .tag')).length, 6, 'all six flagged jobs sit in the first 25 rows');
  });
});

describe('exceptions in the connector\u2019s own words', () => {
  const data = ACCOUNT['supervisor-exception-view'];

  test('blocker, attendance and advisory are read as they come', async () => {
    const { page, errors } = await openDashboard('supervisor-exception-view');
    await loadFile(page, data, 'account.json');
    assert.equal(await banner(page), '');
    assert.deepEqual((await tileValues(page)).slice(0, 2), ['8', '142']);
    const rows = await texts(page, '#rows tr');
    assert.ok(rows.slice(0, 8).every(row => /^Blocker Missed Clock Out /.test(row)), 'blockers lead the list');
    assert.match(rows[8], /^(Attendance No-Show Alert|Advisory Left Jobsite) /);
    await page.click('#severity [data-severity="yellow"]');
    const warnings = await texts(page, '#rows tr .tag');
    assert.ok(warnings.length === 25 && warnings.every(tag => tag === 'Attendance' || tag === 'Advisory'));
    assert.match(await page.textContent('#list-sub'), /^142 exceptions of 150, filtered\./);
    assert.deepEqual(errors, []);
  });

  test('the Detail column appears only when the file has details', async () => {
    const { page } = await openDashboard('supervisor-exception-view');
    assert.equal(await page.isVisible('#list th.detail'), true, 'the sample has details');
    await loadFile(page, data, 'account.json');
    assert.equal(await page.isVisible('#list th.detail'), false);
    assert.equal(await page.locator('#rows td.detail:visible').count(), 0);
  });

  test('an infraction with no job is listed under "No job recorded"', async () => {
    const { page } = await openDashboard('supervisor-exception-view');
    await page.evaluate(() => Cookbook.load({ asOf: '2026-12-20', exceptions: [
      { severity: 'blocker', type: 'Unknown Job', employee: 'Ana', date: '2026-12-18' },
      { severity: 'attendance', type: 'No-Show Alert', employee: 'Ben', job: '  ', date: '2026-12-19' },
      { severity: 'red', type: 'Missed clock-out', employee: 'Cy', job: 'Depot', date: '2026-12-19' },
    ] }));
    const rows = await texts(page, '#rows tr');
    assert.match(rows[0], /^Blocker Unknown Job Ana No job recorded 2026-12-18 2 days$/);
    assert.match(rows[2], /^Attendance No-Show Alert Ben No job recorded /);
    assert.deepEqual(await page.$$eval('#job option', options => options.map(option => option.textContent)), ['All jobs', 'Depot', 'No job recorded']);
    assert.equal((await tileValues(page))[3], '2');
  });
});

describe('heatmap at account size', () => {
  test('the grid starts with the 25 people who miss most; the weekday totals cover everyone', async () => {
    const { page } = await openDashboard('missed-clock-in-heatmap');
    const data = ACCOUNT['missed-clock-in-heatmap'];
    await loadFile(page, data, 'account.json');
    const grand = data.matrix.reduce((sum, [, , count]) => sum + count, 0);
    assert.equal((await tileValues(page))[0], grand.toLocaleString('en-US'));
    const totals = await texts(page, '#heat tfoot td');
    assert.equal(Number(totals.at(-1).replace(',', '')), grand, 'the bottom row adds up every employee, shown or not');
    const shown = (await texts(page, '#heat tbody td.total')).map(Number);
    assert.equal(shown.length, 25);
    assert.deepEqual(shown, [...shown].sort((a, b) => b - a), 'most misses first');
    assert.match(await page.locator('[data-more="people"]').textContent(), /Show all 130 employees.*Showing the first 25 of 130\./);
  });
});
