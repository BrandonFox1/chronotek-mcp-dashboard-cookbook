/* What happens when the data is not the tidy sample: a person's own file, a
   broken file, hostile text, nothing at all, far too much, no chart library,
   and a page opened straight from a folder. */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import test, { after, afterEach, before, describe } from 'node:test';
import { badge, banner, closePages, dashboards, loadFile, open, openDashboard, overflow, root, sample, start, stop, texts, tileValues } from './helpers.mjs';

before(start);
afterEach(closePages);
after(stop);

const WITH_CHART = ['labor-cost-by-location', 'overtime-by-job-rollup', 'scheduled-vs-actual-variance', 'supervisor-exception-view'];
const MINE = { company: 'Acme Cleaning', period: 'June 2027', jobs: [{ job: 'Depot', hours: 100, avgWagePerHour: 20, expectedCost: 1800 }] };

describe('loading your own JSON', () => {
  test('the button opens a file picker, and the file replaces the sample', async () => {
    const { page, errors } = await openDashboard('labor-cost-by-location');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('.databar [data-action="load-json"]')]);
    await chooser.setFiles({ name: 'acme.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(MINE)) });
    await page.waitForFunction(() => document.querySelector('#data-badge').textContent === 'Your data');
    assert.equal(await page.textContent('#data-meta'), 'acme.json \u00B7 Acme Cleaning \u00B7 June 2027');
    assert.deepEqual(await tileValues(page), ['$2,000', '$1,800', '+$200', '1 of 1']);
    assert.equal(await page.isVisible('#data-note'), false, 'no note in the file, so no note on the page');
    assert.deepEqual(errors, []);
  });

  test('"Back to sample" restores the sample data', async () => {
    const { page } = await openDashboard('labor-cost-by-location');
    assert.equal(await page.isVisible('[data-action="reset"]'), false);
    await loadFile(page, MINE);
    assert.equal(await badge(page), 'Your data');
    await page.click('[data-action="reset"]');
    await page.waitForFunction(() => document.querySelector('#data-badge').textContent === 'Sample data');
    assert.deepEqual((await tileValues(page))[0], '$62,167');
    assert.equal(await page.isVisible('[data-action="reset"]'), false);
  });

  test('a file dropped on the page loads too', async () => {
    const { page } = await openDashboard('labor-cost-by-location');
    await page.evaluate(text => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([text], 'dropped.json', { type: 'application/json' }));
      document.dispatchEvent(new DragEvent('dragover', { dataTransfer: transfer, bubbles: true, cancelable: true }));
      if (!document.body.classList.contains('dropping')) throw new Error('no drop target shown while dragging');
      document.dispatchEvent(new DragEvent('drop', { dataTransfer: transfer, bubbles: true, cancelable: true }));
    }, JSON.stringify(MINE));
    await page.waitForFunction(() => document.querySelector('#data-meta').textContent.startsWith('dropped.json'));
    assert.equal(await page.evaluate(() => document.body.classList.contains('dropping')), false);
    assert.deepEqual((await tileValues(page))[0], '$2,000');
  });

  test('numbers that arrive as text are converted', async () => {
    const { page } = await openDashboard('labor-cost-by-location');
    await loadFile(page, { jobs: [{ job: 'Depot', hours: '1,000', avgWagePerHour: '$20.50', expectedCost: ' 20000 ' }] });
    assert.equal(await banner(page), '');
    assert.deepEqual(await tileValues(page), ['$20,500', '$20,000', '+$500', '1 of 1']);
  });

  test('a file that is not JSON is refused in plain words and the dashboard keeps its data', async () => {
    const { page, errors } = await openDashboard('labor-cost-by-location');
    await loadFile(page, 'Sure! Here is your JSON: {"jobs": []}', 'chatty.json');
    assert.match(await banner(page), /^\u201Cchatty\.json\u201D is not valid JSON .* reply with only the JSON object/);
    assert.equal(await badge(page), 'Sample data');
    assert.deepEqual((await tileValues(page))[0], '$62,167');
    assert.deepEqual(errors, []);
  });

  test('a file of the wrong shape gets a list of the fields to fix', async () => {
    const { page } = await openDashboard('labor-cost-by-location');
    await loadFile(page, { jobs: [{ job: 'Depot', hours: 'n/a', expectedCost: 100 }, { hours: 5, avgWagePerHour: 20 }, 'oops'] }, 'wrong.json');
    const text = await banner(page);
    assert.match(text, /^\u201Cwrong\.json\u201D does not match what this dashboard reads/);
    assert.match(text, /jobs\[0\]\.hours should be a number, but it is the text "n\/a"/);
    assert.match(text, /jobs\[1\]\.job is missing/);
    assert.match(text, /jobs\[1\]\.expectedCost is missing/);
    assert.match(text, /jobs\[2\] should be an object with named fields, but it is the text "oops"/);
    assert.deepEqual((await tileValues(page))[0], '$62,167', 'still showing the sample');

    await loadFile(page, MINE, 'fixed.json');
    assert.equal(await banner(page), '', 'the message clears once a good file loads');
  });

  test('each dashboard explains its own cross-field rules', async () => {
    const cases = [
      ['labor-cost-by-location', { jobs: [{ job: 'A', hours: 1, expectedCost: 1 }] }, /jobs\[0\] needs avgWagePerHour or actualCost/],
      ['missed-clock-in-heatmap', { days: ['Mon'], employees: ['A'], matrix: [[3, 0, 1]] }, /matrix\[0\] points at employee 3, but "employees" has 1 names/],
      ['missed-clock-in-heatmap', { days: ['Mon'], employees: ['A'], matrix: [[0, 0]] }, /matrix\[0\] should be \[employeeIndex, dayIndex, count\]/],
      ['overtime-by-job-rollup', { weeks: ['W1', 'W2'], jobs: [{ job: 'A', weeklyTotalHours: [40, 40], weeklyOvertimeHours: [1] }] }, /jobs\[0\]\.weeklyOvertimeHours has 1 numbers, but "weeks" lists 2 weeks/],
      ['schedule-coverage-board', { days: ['Mon', 'Tue'], rows: [{ job: 'A', cells: [{ type: 'open' }] }] }, /rows\[0\]\.cells has 1 cells, but "days" lists 2 days/],
      ['schedule-coverage-board', { days: ['Mon'], rows: [{ job: 'A', cells: [{ type: 'vacant' }] }] }, /rows\[0\]\.cells\[0\]\.type should be one of assigned, open, any, overlap, closed, but it is the text "vacant"/],
      ['supervisor-exception-view', { exceptions: [{ severity: 'orange', type: 'T', employee: 'E', job: 'J' }] }, /exceptions\[0\]\.severity should be one of blocker, attendance, advisory, red, yellow, but it is the text "orange"/],
      ['scheduled-vs-actual-variance', { employees: { employee: 'A' } }, /employees should be a list, but it is an object/],
    ];
    for (const [name, data, expected] of cases) {
      const { page } = await openDashboard(name);
      await loadFile(page, data, 'case.json');
      assert.match(await banner(page), expected, name);
      await closePages();
    }
  });

  test('more than six problems are summed up instead of filling the screen', async () => {
    const { page } = await openDashboard('labor-cost-by-location');
    await loadFile(page, { jobs: Array.from({ length: 10 }, () => ({ job: 'A' })) });
    assert.equal(await page.locator('#data-error li').count(), 6);
    assert.match(await banner(page), /and 14 more of the same kind/);
  });
});

/* Every string in the sample replaced by markup that would run if it were ever inserted as HTML. */
const PAYLOAD = '<img src=x onerror="window.__pwned=1"><script>window.__pwned=1</script>\'"&';
const KEEP = new Set(['red', 'yellow', 'assigned', 'open', 'any', 'overlap', 'closed']);
const hostile = value =>
  Array.isArray(value) ? value.map(hostile)
  : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, hostile(inner)]))
  : typeof value === 'string' && !KEEP.has(value) && !/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${PAYLOAD} ${value}`
  : value;

describe('untrusted text in the data', () => {
  for (const name of dashboards) {
    test(`${name}: markup in names and notes is shown as text and never runs`, async () => {
      const { page, errors } = await openDashboard(name);
      const data = { ...hostile(sample(name)), sample: false };
      await loadFile(page, data, '<img src=x onerror="window.__pwned=1">.json');
      assert.equal(await banner(page), '');
      assert.equal(await badge(page), 'Your data');

      if (WITH_CHART.includes(name)) {
        // Tooltips are the one place ECharts builds HTML from our strings.
        await page.evaluate(() => echarts.getInstanceByDom(document.querySelector('#chart')).dispatchAction({ type: 'showTip', seriesIndex: 0, dataIndex: 0 }));
        await page.waitForTimeout(150);
        assert.match(await page.locator('#chart').innerHTML(), /&lt;img src=x/, 'the tooltip shows the text, escaped');
      }
      if (name === 'supervisor-exception-view') await page.fill('#search', 'img');
      if (name === 'schedule-coverage-board') await page.check('#only-gaps');
      if (name === 'scheduled-vs-actual-variance') await page.click('#view [data-view="job"]');

      assert.equal(await page.evaluate(() => window.__pwned), undefined, 'injected script ran');
      assert.equal(await page.locator('img, main script, .databar script, iframe').count(), 0, 'markup from the data became elements');
      assert.ok(await page.getByText('<img src=x onerror=', { exact: false }).count() > 3, 'the text itself should be visible');
      assert.match(await page.textContent('#data-meta'), /^<img src=x onerror="window\.__pwned=1">\.json/);
      assert.deepEqual(errors, []);
    });
  }
});

const EMPTY = {
  'labor-cost-by-location': { jobs: [] },
  'missed-clock-in-heatmap': { days: ['Mon', 'Tue'], employees: ['A'], matrix: [] },
  'overtime-by-job-rollup': { weeks: [], jobs: [] },
  'schedule-coverage-board': { days: [], rows: [] },
  'scheduled-vs-actual-variance': { employees: [] },
  'supervisor-exception-view': { exceptions: [] },
};
const range = n => Array.from({ length: n }, (_, i) => i);
const BIG = {
  'labor-cost-by-location': { jobs: range(80).map(i => ({ job: `Job number ${i} with a fairly long site name`, hours: 100 + i * 7, avgWagePerHour: 15 + (i % 5), expectedCost: 2000 + i * 90 })) },
  'missed-clock-in-heatmap': { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], employees: range(150).map(i => `Employee Number ${i}`), matrix: range(150).flatMap(e => range(7).map(d => [e, d, (e * 7 + d) % 12])) },
  'overtime-by-job-rollup': { weeks: range(12).map(i => `Wk ${i + 1}`), jobs: range(60).map(i => ({ job: `Job number ${i} with a long name`, weeklyTotalHours: range(12).map(w => 200 + i + w), weeklyOvertimeHours: range(12).map(w => (i % 9) * (w + 1)) })) },
  'schedule-coverage-board': { days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], rows: range(120).map(i => ({ job: `Job number ${i}`, shift: '6:00 PM to 10:00 PM', cells: range(7).map(d => ((i + d) % 11 === 0 ? { type: 'open' } : { type: 'assigned', employee: `Employee ${i + d}` })) })) },
  'scheduled-vs-actual-variance': { employees: range(200).map(i => ({ employee: `Employee Number ${i}`, job: `Job ${i % 25}`, scheduledHours: i % 13 === 0 ? 0 : 40 + (i % 40), actualHours: 30 + ((i * 7) % 60) })) },
  'supervisor-exception-view': { asOf: '2026-12-14', exceptions: range(400).map(i => ({ severity: i % 3 ? 'yellow' : 'red', type: 'Missed clock-out', employee: `Employee Number ${i}`, job: `Job ${i % 30}`, date: `2026-12-${String(1 + (i % 14)).padStart(2, '0')}`, detail: 'Detail text that runs on for a while to see how the list copes with it.' })) },
};

describe('edge-of-range data', () => {
  for (const name of dashboards) {
    test(`${name}: an empty file draws an empty state, not an error`, async () => {
      const { page, errors } = await openDashboard(name);
      await loadFile(page, EMPTY[name], 'empty.json');
      assert.equal(await banner(page), '');
      assert.ok(await page.locator('.empty').count() >= 1);
      assert.deepEqual(errors, []);
    });

    test(`${name}: an account-sized file draws on a desktop and on a phone`, async () => {
      for (const width of [1200, 390]) {
        const { page, errors } = await openDashboard(name, { width, height: 844 });
        const started = Date.now();
        await loadFile(page, BIG[name], `big-${width}.json`);
        assert.equal(await banner(page), '');
        assert.equal(await badge(page), 'Your data');
        assert.ok(Date.now() - started < 5000, `took ${Date.now() - started} ms`);
        assert.ok(await overflow(page) <= 0, `${width}px: page is wider than the screen`);
        assert.deepEqual(errors, []);
        await closePages();
      }
    });
  }

  test('overtime chart colors at most five jobs however many are flagged', async () => {
    const { page } = await openDashboard('overtime-by-job-rollup');
    await loadFile(page, BIG['overtime-by-job-rollup'], 'many.json');
    const legend = await texts(page, '#legend li');
    assert.equal(legend.length, 6);
    assert.match(legend.at(-1), /^55 other jobs$/);
  });

  test('exception chart folds everything past ten jobs into one row', async () => {
    const { page } = await openDashboard('supervisor-exception-view');
    await loadFile(page, BIG['supervisor-exception-view'], 'many.json');
    const categories = await page.evaluate(() => echarts.getInstanceByDom(document.querySelector('#chart')).getOption().yAxis[0].data);
    assert.equal(categories.length, 11);
    assert.equal(categories.at(-1), '20 other jobs');
  });
});

describe('when things outside the page go wrong', () => {
  for (const name of WITH_CHART) {
    test(`${name}: without the chart library, the numbers and tables still show`, async () => {
      const { page, errors } = await openDashboard(name, { echarts: false });
      assert.match(await page.textContent('#chart'), /The chart library did not load/);
      assert.equal((await tileValues(page)).length, 4);
      assert.ok(await page.locator('#rows tr').count() > 3);
      assert.deepEqual(errors.filter(error => !/Failed to load resource/.test(error)), []);
    });
  }

  test('a slow chart library does not hold up the numbers', async () => {
    const { page, errors } = await open('/examples/labor-cost-by-location/', { echarts: 'slow', waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => document.querySelector('#data-badge')?.textContent === 'Sample data');
    assert.deepEqual((await tileValues(page))[0], '$62,167');
    assert.equal(await page.locator('#rows tr').count(), 6);
    const waiting = await page.$eval('#chart', node => ({ empty: node.childElementCount === 0 && node.textContent === '', height: node.offsetHeight }));
    assert.deepEqual(waiting, { empty: true, height: 248 }, 'the chart holds its space, with no "did not load" message, while the library is on its way');
    await page.waitForSelector('#chart canvas');
    assert.deepEqual(errors, []);
  });

  test('opened straight from a folder, the page says why it is empty and still takes a file', async () => {
    const file = path.join(root, 'examples/labor-cost-by-location/index.html');
    const { page } = await open(`file://${file}`);
    await page.waitForSelector('#data-error:not([hidden])');
    assert.match(await banner(page), /opened straight from a folder.*Load your JSON.*sample-data\.json.*python3 -m http\.server/);
    assert.equal(await badge(page), 'No data yet');
    await loadFile(page, sample('labor-cost-by-location'), 'sample-data.json');
    assert.equal(await badge(page), 'Sample data', 'the sample file says it is a sample');
    assert.deepEqual((await tileValues(page))[0], '$62,167');
    assert.equal(await banner(page), '');
  });

  test('a missing sample file is reported, not left as an endless "Loading"', async () => {
    const { page } = await open('/examples/labor-cost-by-location/');
    await page.waitForFunction(() => document.querySelector('#data-badge')?.textContent === 'Sample data');
    await page.route('**/sample-data.json', route => route.fulfill({ status: 404, body: 'Not found' }));
    await page.reload();
    await page.waitForSelector('#data-error:not([hidden])');
    assert.match(await banner(page), /could not be loaded.*HTTP 404.*sits beside this page/);
  });
});

describe('fetch pattern', () => {
  test('its output loads into the heatmap as it is', async () => {
    const shaped = JSON.parse(execFileSync('python3', [path.join(root, 'examples/fetch-pattern/fetch_example.py')], { encoding: 'utf8' }));
    const { page, errors } = await openDashboard('missed-clock-in-heatmap');
    await loadFile(page, shaped, 'out.json');
    assert.equal(await banner(page), '');
    assert.equal(await page.textContent('#data-meta'), 'out.json \u00B7 BrightPath Cleaning \u00B7 2026-11-16 to 2026-12-06');
    assert.deepEqual((await tileValues(page)).slice(0, 2), ['14', '2 people']);
    assert.deepEqual(await texts(page, '#rows tr'), [
      'Tom Becker 5 36% Mon 2026-11-23, Elm Street School No clear pattern',
      'Maya Torres 3 21% Wed 2026-11-25, Northgate Medical Center Mostly Wednesdays (2 of 3)',
    ]);
    assert.deepEqual(errors, []);
  });
});

describe('the shared kit', () => {
  test('formats signs, cents and zero the way the dashboards print them', async () => {
    const { page } = await openDashboard('labor-cost-by-location');
    const out = await page.evaluate(() => {
      const f = Cookbook.fmt;
      return [f.money(1234.5), f.money(-1234.5), f.signedMoney(0.4), f.signedMoney(-0.4), f.signedMoney(-76), f.rate(17.5),
        f.pct(11.58), f.signedPct(-0.04), f.signedPct(2.55), f.num(79.25, 2), f.num(-0.001), f.int(3773),
        f.count(1, 'job'), f.count(2, 'job'), f.count(2, 'person', 'people'), f.count(1, 'miss', 'misses')];
    });
    assert.deepEqual(out, ['$1,235', '\u2212$1,235', '$0', '$0', '\u2212$76', '$17.50',
      '11.6%', '0.0%', '+2.6%', '79.25', '0', '3,773',
      '1 job', '2 jobs', '2 people', '1 miss']);
  });

  test('html`` escapes what it is given and passes its own fragments through', async () => {
    const { page } = await openDashboard('labor-cost-by-location');
    const out = await page.evaluate(() => {
      const { html } = Cookbook;
      const name = '<b>"A" & \'B\'</b>';
      return String(html`<p title="${name}">${name} ${[html`<i>${1}</i>`, html`<i>${null}</i>`, false, 0]}</p>`);
    });
    assert.equal(out, '<p title="&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;/b&gt;">&lt;b&gt;&quot;A&quot; &amp; &#39;B&#39;&lt;/b&gt; <i>1</i><i></i>0</p>');
  });

  test('redraws when the window narrows, so charts fit their new width', async () => {
    const { page, errors } = await openDashboard('labor-cost-by-location');
    const before = await page.$eval('#chart canvas', canvas => canvas.getBoundingClientRect().width);
    await page.setViewportSize({ width: 500, height: 800 });
    await page.waitForFunction(width => document.querySelector('#chart canvas').getBoundingClientRect().width < width, before);
    assert.ok(await overflow(page) <= 0);
    assert.deepEqual(errors, []);
  });
});
