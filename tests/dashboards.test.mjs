/* Opens every dashboard in a real browser on its sample data and checks what
   a person would see: the headline numbers, the rankings, the filters. */
import assert from 'node:assert/strict';
import test, { after, afterEach, before, describe } from 'node:test';
import { MINUS, closePages, dashboards, open, openDashboard, overflow, start, stop, texts, tileValues } from './helpers.mjs';

before(start);
afterEach(closePages);
after(stop);

/* Headline tiles, worked out by hand from each sample-data.json. */
const HEADLINES = {
  'labor-cost-by-location': ['$62,167', '$61,100', '+$1,067', '3 of 6'],
  'missed-clock-in-heatmap': ['43', '6 people', '51%', 'Mon, Wed, Fri'],
  'overtime-by-job-rollup': ['220', '73', '2 of 6', 'Northgate Medical Center'],
  'schedule-coverage-board': ['2', '1', '1', '90%'],
  'scheduled-vs-actual-variance': ['544', '545.75', '+16.5 h', `${MINUS}13 h`],
  'supervisor-exception-view': ['3', '4', '5 days', '6'],
};
const WITH_CHART = ['labor-cost-by-location', 'overtime-by-job-rollup', 'scheduled-vs-actual-variance', 'supervisor-exception-view'];

describe('every dashboard', () => {
  for (const name of dashboards) {
    test(`${name}: shows its sample data with the right headline numbers and no errors`, async () => {
      const { page, errors } = await openDashboard(name);
      assert.deepEqual(await tileValues(page), HEADLINES[name]);
      assert.match(await page.textContent('#data-meta'), /BrightPath Cleaning/);
      assert.match(await page.textContent('#data-note'), /^Sample data: fictional/);
      assert.equal(await page.isVisible('#data-error'), false);
      if (WITH_CHART.includes(name)) {
        const size = await page.$eval('#chart canvas', canvas => [canvas.width, canvas.height]);
        assert.ok(size[0] > 300 && size[1] > 100, `chart canvas is ${size}`);
        assert.ok((await page.getAttribute('#chart', 'aria-label')).length > 30, 'the chart describes itself');
      }
      assert.equal(await page.locator('table tbody tr').count() > 0, true);
      assert.deepEqual(errors, []);
    });

    test(`${name}: fits a phone without sideways scrolling`, async () => {
      const { page, errors } = await openDashboard(name, { width: 390, height: 844 });
      assert.deepEqual(await tileValues(page), HEADLINES[name]);
      assert.ok(await overflow(page) <= 0, `page is ${await overflow(page)}px wider than the screen`);
      assert.deepEqual(errors, []);
    });

    test(`${name}: draws in dark mode`, async () => {
      const { page, errors } = await openDashboard(name, { dark: true });
      const [page_, ink] = await page.evaluate(() => {
        const style = getComputedStyle(document.documentElement);
        return [style.getPropertyValue('--page').trim(), style.getPropertyValue('--ink').trim()];
      });
      assert.deepEqual([page_, ink], ['#0e141a', '#e9eef3']);
      assert.deepEqual(await tileValues(page), HEADLINES[name]);
      assert.deepEqual(errors, []);
    });

    test(`${name}: prints without the controls`, async () => {
      const { page } = await openDashboard(name, { media: 'print' });
      for (const selector of ['.topbar', '.databar .actions', '.recipe']) {
        assert.equal(await page.isVisible(selector), false, `${selector} should not print`);
      }
      assert.equal(await page.isVisible('.tiles'), true);
    });

    test(`${name}: the recipe card offers the prompt and the file loader`, async () => {
      const { page } = await openDashboard(name, { permissions: ['clipboard-read', 'clipboard-write'] });
      assert.deepEqual(await texts(page, '.recipe .step-title'), ['Copy the prompt', 'Ask your assistant', 'Load the file']);
      const prompt = (await page.textContent('#recipe-prompt')).trim();
      assert.match(prompt, /^Using the Chronotek connector, /);
      assert.match(prompt, /Reply with only a JSON object in exactly this shape/);
      await page.click('[data-action="copy-prompt"]');
      await page.waitForFunction(() => document.querySelector('#copy-said').textContent.startsWith('Copied'));
      assert.equal(await page.evaluate(() => navigator.clipboard.readText()), prompt);
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('.recipe [data-action="load-json"]')]);
      assert.equal(chooser.isMultiple(), false);
    });
  }
});

describe('labor cost by location', () => {
  test('ranks jobs by overrun, keeps cents on wages, and calls a $2 variance on plan', async () => {
    const { page } = await openDashboard('labor-cost-by-location');
    const rows = await texts(page, '#rows tr');
    assert.match(rows[0], /^Northgate Medical Center Over plan: \+\$673 \(\+4\.4%\) \$15,873 \$15,200 907 \$17\.50$/);
    assert.match(rows.at(-1), new RegExp(`^Riverside Office Park Under plan: ${MINUS}\\$119 \\(${MINUS}1\\.1%\\)`));
    assert.match(rows.find(row => row.startsWith('City Library Central')), /On plan: \+\$2 \(0\.0%\) \$5,402 \$5,400 343 \$15\.75/);
    // 479 h x $15.50 is $7,424.50. Shown as $7,425 against $7,500, so the variance must read as the difference of those two.
    assert.match(rows.find(row => row.startsWith('Elm Street School')), new RegExp(`On plan: ${MINUS}\\$75 \\(${MINUS}1\\.0%\\) \\$7,425 \\$7,500 479 \\$15\\.50`));
    assert.match((await texts(page, '#totals tr'))[0], /^All jobs Over plan: \+\$1,067 \(\+1\.7%\) \$62,167 \$61,100 3,773 \$16\.48$/);
  });

  test('uses actualCost when the file gives it', async () => {
    const { page } = await openDashboard('labor-cost-by-location');
    const problems = await page.evaluate(() => Cookbook.load({ jobs: [{ job: 'Depot', hours: 10, actualCost: 250, expectedCost: 200 }] }));
    assert.deepEqual(problems, []);
    assert.match((await texts(page, '#rows tr'))[0], /^Depot Over plan: \+\$50 \(\+25\.0%\) \$250 \$200 10 \$25\.00$/);
  });
});

describe('missed-clock-in heatmap', () => {
  test('orders people by total and totals every weekday', async () => {
    const { page } = await openDashboard('missed-clock-in-heatmap');
    assert.deepEqual(await texts(page, '#heat tbody th'), ['Tom Becker', 'Maya Torres', 'Andre Boateng', 'Lucia Gomez', 'James Okafor', 'Mike Doyle', 'Sara Lindqvist', 'Priya Nair']);
    assert.deepEqual(await texts(page, '#heat tbody .total'), ['13', '9', '5', '5', '4', '4', '2', '1']);
    assert.deepEqual(await texts(page, '#heat tfoot td'), ['9', '5', '9', '6', '9', '4', '1', '43']);
    assert.equal(await page.getAttribute('#heat tbody tr:first-child td.cell', 'title'), 'Tom Becker, Mon: 3 missed clock events');
    assert.equal(await page.locator('#heat td.h7').count(), 3, 'three cells hold the peak of 3');
  });

  test('ranked list reads its patterns from the grid', async () => {
    const { page } = await openDashboard('missed-clock-in-heatmap');
    assert.deepEqual(await texts(page, '#rows tr'), [
      'Tom Becker 13 30% Fri 2026-12-11, Northgate Medical Center Spread across the week: a habit, not one bad day',
      'Maya Torres 9 21% Wed 2026-12-09, Riverside Office Park Peaks on Wednesdays (3 of 9)',
      'Andre Boateng 5 12% Sat 2026-12-12, Westfield Retail Plaza Mostly weekends (3 of 5)',
      'Lucia Gomez 5 12% Fri 2026-12-11, Elm Street School No clear pattern',
      'James Okafor 4 9% Sat 2026-12-05, Northgate Medical Center No clear pattern',
      'Mike Doyle 4 9% Mon 2026-12-07, Harborview Hotel Mostly Mondays (2 of 4)',
    ]);
  });
});

describe('overtime by job', () => {
  test('flags only the jobs where overtime keeps climbing', async () => {
    const { page } = await openDashboard('overtime-by-job-rollup');
    const rows = await texts(page, '#rows tr');
    assert.deepEqual(rows.map(row => row.split(/ \d/)[0]), [
      'Northgate Medical Center Overtime climbing', 'Harborview Hotel Overtime climbing',
      'Westfield Retail Plaza', 'Riverside Office Park', 'City Library Central', 'Elm Street School',
    ]);
    assert.match(rows[0], /105 11\.6% 34 907$/);
    assert.match((await texts(page, '#totals tr'))[0], /^All jobs 220 5\.8% 73 3,773$/);
    assert.deepEqual(await texts(page, '#legend li'), ['Northgate Medical Center', 'Harborview Hotel', '4 other jobs']);
  });

  test('the flag rule is the one the page states', async () => {
    const { page } = await openDashboard('overtime-by-job-rollup');
    assert.match(await page.textContent('#rule'), /ended higher than it started, rose in most weeks, and is at least 8% of its latest-week hours/);
    const verdicts = await page.evaluate(() => ({
      steady: isClimbing([10, 10, 10, 10], [100, 100, 100, 100], 8),
      climbing: isClimbing([5, 8, 9, 12], [100, 100, 100, 100], 8),
      climbingButSmall: isClimbing([1, 2, 3, 4], [100, 100, 100, 100], 8),
      spikeThenFall: isClimbing([5, 20, 9, 8], [100, 100, 100, 100], 8),
      oneRiseOnly: isClimbing([8, 7, 6, 9], [100, 100, 100, 100], 8),
      singleWeek: isClimbing([30], [100], 8),
    }));
    assert.deepEqual(verdicts, { steady: false, climbing: true, climbingButSmall: false, spikeThenFall: false, oneRiseOnly: false, singleWeek: false });
  });
});

describe('supervisor exception view', () => {
  const who = page => texts(page, '#rows td.who');

  test('lists blockers first, longest-open at the top', async () => {
    const { page } = await openDashboard('supervisor-exception-view');
    assert.deepEqual(await who(page), ['Maya Torres', 'Tom Becker', 'Mike Doyle', 'Lucia Gomez', 'Andre Boateng', 'James Okafor', 'Sara Lindqvist']);
    assert.deepEqual(await texts(page, '#rows td.open'), ['5 days', '3 days', 'today', '3 days', '2 days', '2 days', '1 day']);
    assert.deepEqual((await texts(page, '#rows .tag')).slice(0, 4), ['Blocker', 'Blocker', 'Blocker', 'Warning']);
  });

  test('filters narrow the tiles, the chart and the list together', async () => {
    const { page, errors } = await openDashboard('supervisor-exception-view');
    await page.click('#severity [data-severity="red"]');
    assert.deepEqual(await who(page), ['Maya Torres', 'Tom Becker', 'Mike Doyle']);
    assert.deepEqual((await tileValues(page)).slice(0, 2), ['3', '0']);
    assert.equal(await page.getAttribute('#severity [data-severity="red"]', 'aria-pressed'), 'true');

    await page.click('#severity [data-severity="all"]');
    await page.selectOption('#job', 'Northgate Medical Center');
    assert.deepEqual(await who(page), ['Tom Becker', 'James Okafor']);
    assert.match(await page.textContent('#list-sub'), /^2 exceptions of 7, filtered/);

    await page.selectOption('#job', '');
    await page.fill('#search', 'doyle');
    assert.deepEqual(await who(page), ['Mike Doyle']);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'search', 'typing keeps the cursor in the search box');

    await page.fill('#search', 'nobody by this name');
    assert.deepEqual(await texts(page, '#rows td'), ['Nothing matches these filters.']);
    assert.match(await page.textContent('#chart'), /Nothing matches these filters/);
    assert.deepEqual(errors, []);
  });

  test('a clean morning says so', async () => {
    const { page, errors } = await openDashboard('supervisor-exception-view');
    assert.deepEqual(await page.evaluate(() => Cookbook.load({ exceptions: [] })), []);
    assert.deepEqual(await texts(page, '#rows td'), ['No open exceptions. Payroll can close cleanly.']);
    assert.deepEqual((await tileValues(page)).slice(0, 2), ['0', '0']);
    assert.deepEqual(errors, []);
  });

  test('on a phone each exception is its own block', async () => {
    const { page } = await openDashboard('supervisor-exception-view', { width: 390, height: 844 });
    assert.equal(await page.$eval('#rows tr', row => getComputedStyle(row).display), 'block');
    assert.equal(await page.$eval('.list thead', head => head.getBoundingClientRect().width <= 1), true);
  });
});

describe('schedule coverage board', () => {
  test('marks open shifts, stand-ins and overlaps, and sums up each day', async () => {
    const { page } = await openDashboard('schedule-coverage-board');
    assert.equal(await page.locator('#board td.open').count(), 2);
    assert.equal(await page.locator('#board td.any').count(), 1);
    assert.equal(await page.locator('#board td.overlap').count(), 1);
    assert.equal(await page.locator('#board td.closed').count(), 4);
    assert.deepEqual(await texts(page, '#board tfoot td'), ['\u2014', '\u2014', '1 open', '1 overlap', '\u2014', '1 stand-in', '1 open']);
    assert.equal(await page.textContent('#board-sub'), '2 open shifts, 1 overlap, 1 stand-in slot to settle in Chronotek this week.');
    assert.match(await page.textContent('#board td.overlap'), /Overlap\s*Sara Lindqvist \/ Mike Doyle/);
  });

  test('can narrow to the jobs that need attention', async () => {
    const { page } = await openDashboard('schedule-coverage-board');
    assert.equal(await page.locator('#board tbody tr').count(), 5);
    await page.check('#only-gaps');
    assert.deepEqual((await texts(page, '#board tbody th')).map(text => text.split(/ \d/)[0]), ['Northgate Medical Center', 'Harborview Hotel', 'Westfield Retail Plaza']);
    assert.deepEqual((await tileValues(page)).slice(0, 3), ['2', '1', '1'], 'the tiles still count the whole week');
  });
});

describe('scheduled vs. actual variance', () => {
  test('ranks people by the size of the gap in hours, in either direction', async () => {
    const { page } = await openDashboard('scheduled-vs-actual-variance');
    const rows = await texts(page, '#rows tr');
    assert.deepEqual(rows.map(row => row.split(/ (Over|Under|On) /)[0]), ['Tom Becker', 'Priya Nair', 'Andre Boateng', 'Mike Doyle', 'James Okafor', 'Lucia Gomez', 'Maya Torres', 'Sara Lindqvist']);
    assert.match(rows[0], /^Tom Becker Over schedule: \+8\.5 h \(\+11\.2%\) 76 h 84\.5 h Northgate Medical Center /);
    assert.match(rows[1], new RegExp(`^Priya Nair Under schedule: ${MINUS}7 h \\(${MINUS}14\\.6%\\) 48 h 41 h Riverside Office Park Well under`));
    assert.match(rows[5], new RegExp(`^Lucia Gomez On plan: ${MINUS}0\\.75 h \\(${MINUS}0\\.9%\\) 80 h 79\\.25 h`));
    assert.match((await texts(page, '#totals tr'))[0], /^Everyone On plan: \+1\.75 h \(\+0\.3%\) 544 h 545\.75 h$/);
    // The chart is in the same order and the same unit as the table.
    const chart = await page.evaluate(() => {
      const option = echarts.getInstanceByDom(document.querySelector('#chart')).getOption();
      return { names: option.yAxis[0].data, values: option.series[0].data.map(point => point.value) };
    });
    assert.deepEqual(chart.names.slice(0, 2), ['Tom Becker', 'Priya Nair']);
    assert.deepEqual(chart.values.slice(0, 2), [8.5, -7]);
  });

  test('regroups by job, where an understaffed site shows as one bar', async () => {
    const { page, errors } = await openDashboard('scheduled-vs-actual-variance');
    await page.click('#view [data-view="job"]');
    assert.equal(await page.textContent('#chart-title'), 'Variance by job');
    const rows = await texts(page, '#rows tr');
    assert.equal(rows.length, 4);
    assert.match(rows[0], /^Northgate Medical Center Over schedule: \+10\.5 h \(\+6\.7%\) 156 h 166\.5 h Tom Becker, James Okafor$/);
    assert.ok(rows.some(row => /^Westfield Retail Plaza Over schedule: \+6 h \(\+8\.8%\) 68 h 74 h Andre Boateng$/.test(row)));
    assert.deepEqual(await texts(page, '#head th'), ['Job', 'Variance', 'Scheduled', 'Actual', 'People']);
    assert.deepEqual(await tileValues(page), HEADLINES['scheduled-vs-actual-variance'], 'the tiles stay per person');
    assert.deepEqual(errors, []);
  });

  test('work with nothing scheduled is ranked by its hours like everyone else', async () => {
    const { page, errors } = await openDashboard('scheduled-vs-actual-variance');
    await page.evaluate(() => Cookbook.load({ employees: [
      { employee: 'Scheduled Sam', job: 'Depot', scheduledHours: 10, actualHours: 12 },
      { employee: 'Walk-in Wanda', job: 'Depot', scheduledHours: 0, actualHours: 4 },
      { employee: 'Tiny Tim', job: 'Depot', scheduledHours: 1, actualHours: 2 },   // +100%, but only one hour
    ] }));
    const rows = await texts(page, '#rows tr');
    assert.match(rows[0], /^Walk-in Wanda Over schedule: \+4 h \(unscheduled\) 0 h 4 h Depot/);
    assert.match(rows[2], /^Tiny Tim Over schedule: \+1 h \(\+100\.0%\) 1 h 2 h Depot/, 'a big percent on a small shift does not lead the list');
    const names = await page.evaluate(() => echarts.getInstanceByDom(document.querySelector('#chart')).getOption().yAxis[0].data);
    assert.deepEqual(names, ['Walk-in Wanda', 'Scheduled Sam', 'Tiny Tim'], 'unscheduled work is on the chart, in hours');
    assert.deepEqual(errors, []);
  });

  test('a file with no job on its employees still draws, without the columns it cannot fill', async () => {
    const { page, errors } = await openDashboard('scheduled-vs-actual-variance');
    await page.evaluate(() => Cookbook.load({ employees: [
      { employee: 'Ana', scheduledHours: 40, actualHours: 44 },
      { employee: 'Ben', scheduledHours: 40, actualHours: 31 },
    ] }));
    assert.deepEqual(await texts(page, '#head th'), ['Employee', 'Variance', 'Scheduled', 'Actual']);
    assert.equal(await page.isVisible('#view'), false, 'with no jobs anywhere, the "By job" switch is not offered');
    assert.match((await texts(page, '#rows tr'))[0], new RegExp(`^Ben Under schedule: ${MINUS}9 h \\(${MINUS}22\\.5%\\) 40 h 31 h$`));
    assert.deepEqual(errors, []);
  });

  test('a separate "jobs" list feeds the job view', async () => {
    const { page, errors } = await openDashboard('scheduled-vs-actual-variance');
    await page.evaluate(() => Cookbook.load({
      employees: [{ employee: 'Ana', scheduledHours: 40, actualHours: 44 }, { employee: 'Ben', scheduledHours: 40, actualHours: 31 }],
      jobs: [
        { job: 'First Bank \u2014 Office', scheduledHours: 50, actualHours: 49 },
        { job: 'City Clinic \u2014 Office', scheduledHours: 30, actualHours: 26 },
      ],
    }));
    assert.equal(await page.isVisible('#view'), true);
    await page.click('#view [data-view="job"]');
    assert.deepEqual(await texts(page, '#head th'), ['Job', 'Variance', 'Scheduled', 'Actual']);
    const rows = await texts(page, '#rows tr');
    assert.match(rows[0], new RegExp(`^City Clinic \u2014 Office Under schedule: ${MINUS}4 h \\(${MINUS}13\\.3%\\) 30 h 26 h$`));
    assert.match((await texts(page, '#totals tr'))[0], new RegExp(`^All jobs Under schedule: ${MINUS}5 h \\(${MINUS}6\\.3%\\) 80 h 75 h$`));
    // Going back to a file without jobs returns to the employee view by itself.
    await page.evaluate(() => Cookbook.load({ employees: [{ employee: 'Ana', scheduledHours: 40, actualHours: 44 }] }));
    assert.equal(await page.textContent('#chart-title'), 'Variance by employee');
    assert.deepEqual(errors, []);
  });
});

describe('gallery page', () => {
  test('shows six cards whose pictures load and whose links open dashboards', async () => {
    const { page, errors } = await open('/');
    assert.equal(await page.locator('.gallery .shot').count(), 6);
    const broken = await page.$$eval('.gallery img', images => images.filter(image => !image.complete || image.naturalWidth === 0).map(image => image.src));
    assert.deepEqual(broken, []);
    assert.equal(await page.$$eval('.gallery img', images => images.every(image => image.alt.length > 20)), true);
    await page.click('.gallery .shot >> nth=0');
    await page.waitForURL(/examples\/missed-clock-in-heatmap\/index\.html$/);
    await page.click('.topbar a');
    await page.waitForURL(/\/index\.html$/);
    assert.equal(await page.locator('.gallery .shot').count(), 6);
    assert.deepEqual(errors, []);
  });

  test('fits a phone', async () => {
    const { page } = await open('/', { width: 390, height: 844 });
    assert.ok(await overflow(page) <= 0);
  });
});
