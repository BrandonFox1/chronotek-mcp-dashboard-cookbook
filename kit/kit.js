/* Shared behavior for every dashboard in this cookbook: safe rendering,
   number formatting, data checks, "load your own JSON", and chart plumbing.
   Canonical copy: kit/kit.js. `npm run sync` stamps it into each example,
   so every example stays a single self-contained HTML file. */
const Cookbook = (() => {
  'use strict';

  /* ---- Safe HTML ---------------------------------------------------------
     Names, notes and details come from real accounts, so they are treated as
     untrusted text. html`...` escapes every value dropped into it; only
     another html`...` fragment passes through unescaped. */
  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ESCAPES[ch]);
  class SafeHtml {
    constructor(text) { this.text = text; }
    toString() { return this.text; }
  }
  const flatten = value =>
    Array.isArray(value) ? value.map(flatten).join('')
    : value instanceof SafeHtml ? value.text
    : value === null || value === undefined || value === false ? ''
    : esc(value);
  const html = (strings, ...values) => new SafeHtml(
    strings.reduce((out, part, i) => out + part + (i < values.length ? flatten(values[i]) : ''), ''));
  const $ = target => (typeof target === 'string' ? document.querySelector(target) : target);
  const setHTML = (target, content) => { $(target).innerHTML = flatten(content); };

  /* ---- Numbers ------------------------------------------------------------ */
  const MINUS = '\u2212';
  const roundTo = (n, digits) => {
    const factor = 10 ** digits;
    // Halves round away from zero, so +$1,234.50 and -$1,234.50 print as the same amount.
    const rounded = (Math.sign(n) * Math.round(Math.abs(n) * factor)) / factor;
    return rounded === 0 ? 0 : rounded; // never "-0"
  };
  const plain = (n, min, max) =>
    new Intl.NumberFormat('en-US', { minimumFractionDigits: min, maximumFractionDigits: max }).format(Math.abs(n));
  const lead = (n, showPlus) => (n < 0 ? MINUS : n > 0 && showPlus ? '+' : '');
  const fmt = {
    int: n => { const r = roundTo(n, 0); return lead(r) + plain(r, 0, 0); },
    num: (n, digits = 1) => { const r = roundTo(n, digits); return lead(r) + plain(r, 0, digits); },
    pct: (n, digits = 1) => { const r = roundTo(n, digits); return lead(r) + plain(r, digits, digits) + '%'; },
    money: n => { const r = roundTo(n, 0); return lead(r) + '$' + plain(r, 0, 0); },
    rate: n => { const r = roundTo(n, 2); return lead(r) + '$' + plain(r, 2, 2); },
    signedNum: (n, digits = 1) => { const r = roundTo(n, digits); return lead(r, true) + plain(r, 0, digits); },
    signedPct: (n, digits = 1) => { const r = roundTo(n, digits); return lead(r, true) + plain(r, digits, digits) + '%'; },
    signedMoney: n => { const r = roundTo(n, 0); return lead(r, true) + '$' + plain(r, 0, 0); },
    count: (n, one, many) => `${fmt.int(n)} ${n === 1 ? one : many || one + 's'}`,
  };
  const sum = list => list.reduce((total, n) => total + n, 0);

  /* ---- Data checks -----------------------------------------------------------
     A contract is a plain object that mirrors the JSON a dashboard reads:
       { jobs: [{ job: 'string', hours: 'number', 'actualCost?': 'number' }] }
     A trailing ? on a key marks it optional. Types: 'string', 'number',
     'boolean', or 'one of: a, b, c'. Numbers that arrive as text ("907",
     "$1,200") are converted; anything else is reported in plain words. */
  const COMMON_CONTRACT = { 'company?': 'string', 'period?': 'string', 'note?': 'string', 'sample?': 'boolean' };
  const describe = value =>
    value === null || value === undefined ? 'missing'
    : Array.isArray(value) ? 'a list'
    : typeof value === 'object' ? 'an object'
    : typeof value === 'string' ? `the text "${value.length > 32 ? value.slice(0, 32) + '\u2026' : value}"`
    : String(value);

  function checkValue(value, spec, path, problems) {
    if (Array.isArray(spec)) {
      if (!Array.isArray(value)) {
        problems.push(`${path} should be a list, but it is ${describe(value)}`);
        return value;
      }
      return value.map((item, i) => checkValue(item, spec[0], `${path}[${i}]`, problems));
    }
    if (spec && typeof spec === 'object') {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        problems.push(`${path || 'The file'} should be an object with named fields, but it is ${describe(value)}`);
        return value;
      }
      for (const [rawKey, inner] of Object.entries(spec)) {
        const optional = rawKey.endsWith('?');
        const key = optional ? rawKey.slice(0, -1) : rawKey;
        const where = path ? `${path}.${key}` : key;
        if (value[key] === undefined || value[key] === null) {
          if (!optional) problems.push(`${where} is missing`);
          continue;
        }
        value[key] = checkValue(value[key], inner, where, problems);
      }
      return value;
    }
    if (spec === 'number') {
      const n = typeof value === 'string' && value.trim() !== '' ? Number(value.replace(/[$,\s]/g, '')) : value;
      if (typeof n !== 'number' || !Number.isFinite(n)) {
        problems.push(`${path} should be a number, but it is ${describe(value)}`);
        return value;
      }
      return n;
    }
    if (spec === 'string') {
      if (typeof value === 'number') return String(value);
      if (typeof value !== 'string') problems.push(`${path} should be text, but it is ${describe(value)}`);
      return value;
    }
    if (spec === 'boolean') {
      if (typeof value !== 'boolean') problems.push(`${path} should be true or false, but it is ${describe(value)}`);
      return value;
    }
    if (typeof spec === 'string' && spec.startsWith('one of: ')) {
      const allowed = spec.slice(8).split(',').map(option => option.trim());
      if (!allowed.includes(value)) {
        problems.push(`${path} should be one of ${allowed.join(', ')}, but it is ${describe(value)}`);
      }
      return value;
    }
    throw new Error(`Unknown contract type: ${spec}`);
  }

  /** Returns a list of plain-language problems; an empty list means the data fits. */
  function validate(data, contract) {
    const problems = [];
    checkValue(data, { ...COMMON_CONTRACT, ...contract }, '', problems);
    return problems;
  }

  /* ---- Theme tokens for charts ------------------------------------------------ */
  const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  function tokens() {
    const read = name => cssVar(`--${name}`);
    return {
      surface: read('surface'), ink: read('ink'), ink2: read('ink-2'), line: read('line'), axis: read('axis'),
      series: [1, 2, 3, 4, 5].map(i => read(`series-${i}`)),
      muted: read('muted-mark'), over: read('over'), under: read('under'), neutral: read('neutral-mark'),
      critical: read('critical'), serious: read('serious'), warning: read('warning'), good: read('good'),
      font: read('font'),
    };
  }

  /* ---- Charts (ECharts) --------------------------------------------------------- */
  const state = { dash: null, data: null, source: null, firstDraw: true, width: 0, waiting: false };
  const charts = [];

  /** Draws one ECharts chart. The library loads without holding up the page, so
      the numbers and tables show at once and the chart joins them when it arrives.
      If it never arrives, the chart says so and the tables carry the numbers. */
  function chart(target, { height, label, option }) {
    const node = $(target);
    node.style.height = `${Math.round(height)}px`;
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', label);
    if (!window.echarts && document.readyState !== 'complete') {
      node.classList.remove('chart-missing');
      node.textContent = ''; // still on its way: hold the space, draw when the page finishes loading
      if (!state.waiting) {
        state.waiting = true;
        addEventListener('load', () => { state.waiting = false; redraw(); }, { once: true });
      }
      return null;
    }
    if (!window.echarts) {
      node.classList.add('chart-missing');
      node.textContent = 'The chart library did not load, so this chart is hidden. Every number it shows is in the table on this page.';
      return null;
    }
    node.classList.remove('chart-missing');
    node.textContent = '';
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const instance = window.echarts.init(node);
    instance.setOption({
      animation: state.firstDraw && !still,
      animationDuration: 350,
      textStyle: { fontFamily: cssVar('--font') },
      ...option,
    });
    charts.push(instance);
    return instance;
  }

  /** Width for the names down the side of a bar chart: as wide as the longest name, capped so a phone keeps its plot. */
  let ruler;
  function labelWidth(names, plotWidth) {
    ruler = ruler || document.createElement('canvas').getContext('2d');
    ruler.font = `13px ${cssVar('--font')}`;
    const longest = Math.max(0, ...names.map(name => ruler.measureText(String(name)).width));
    return Math.ceil(Math.min(longest + 10, Math.max(84, Math.min(260, plotWidth * 0.36)))); // 8 px of slack: see axis.category
  }
  /** Shortens a name to fit a width by cutting the middle, so "Customer — Job" keeps
      the part that tells two of a customer's jobs apart. */
  function fitLabel(name, width) {
    const text = String(name);
    ruler = ruler || document.createElement('canvas').getContext('2d');
    ruler.font = `13px ${cssVar('--font')}`;
    if (ruler.measureText(text).width <= width) return text;
    let low = 2, high = text.length - 1, best = '\u2026';
    while (low <= high) {
      const keep = (low + high) >> 1;
      const head = Math.ceil(keep / 2);
      const candidate = `${text.slice(0, head).trimEnd()}\u2026${text.slice(text.length - (keep - head)).trimStart()}`;
      if (ruler.measureText(candidate).width <= width) { best = candidate; low = keep + 1; } else high = keep - 1;
    }
    return best;
  }
  const axis = {
    labelWidth,
    fitLabel,
    /** Names down the side. Long ones lose their middle; pair with grid.left = width + 12.
        Rows are matched by position, so two rows may share a name. */
    category: (names, t, width) => ({
      type: 'category', data: names.map(name => fitLabel(name, width - 8)), inverse: true, // a little slack, so the chart never cuts the name a second time
      axisLine: { show: false, onZero: false }, axisTick: { show: false },
      axisLabel: { color: t.ink, fontSize: 13, overflow: 'truncate', width, margin: 10 },
    }),
    value: (t, extra = {}) => ({
      type: 'value', axisLine: { show: false }, axisTick: { show: false },
      splitLine: { lineStyle: { color: t.line } },
      axisLabel: { color: t.ink2, fontSize: 12 },
      ...extra,
    }),
  };
  const tooltip = (t, extra = {}) => ({
    confine: true, backgroundColor: t.surface, borderColor: t.axis, borderWidth: 1, padding: [8, 10],
    textStyle: { color: t.ink, fontSize: 13, fontFamily: t.font },
    extraCssText: 'box-shadow:0 4px 14px rgba(0,0,0,.14);border-radius:8px;max-width:300px;white-space:normal;',
    ...extra,
  });
  /** Tooltip body: a title, then label/value rows. The value is the strong element. */
  const tip = (title, rows) => String(html`<div style="font-weight:650;margin-bottom:4px">${title}</div>${rows.map(
    ([label, value, color]) => html`<div style="display:flex;gap:16px;justify-content:space-between;align-items:baseline"><span>${
      color ? html`<span style="display:inline-block;width:12px;height:3px;border-radius:2px;margin-right:6px;vertical-align:middle;background:${color}"></span>` : ''
    }${label}</span><strong>${value}</strong></div>`)}`);

  /** Replaces a chart, card body or table body with a short plain message. */
  function empty(target, message) {
    const node = $(target);
    node.style.height = '';
    node.removeAttribute('role');
    node.removeAttribute('aria-label');
    setHTML(node, node.tagName === 'TBODY'
      ? html`<tr><td class="empty" colspan="99">${message}</td></tr>`
      : html`<p class="empty">${message}</p>`);
  }

  /* Long lists start short. A real account has hundreds of jobs and people, and a
     page that draws them all is 40,000 pixels tall on a phone. clip() returns the
     rows to draw now and fills the matching <p class="more" data-more="id"> with a
     "Show all" button. Rows should arrive already sorted, most important first. */
  const expanded = new Set();
  function clip(id, rows, { limit = 25, noun = 'row', plural } = {}) {
    const host = $(`[data-more="${id}"]`);
    const all = expanded.has(id) || rows.length <= limit;
    if (host) {
      host.hidden = rows.length <= limit;
      setHTML(host, html`<button class="btn" type="button" data-more-toggle="${id}">${
        all ? `Show only the first ${limit}` : `Show all ${fmt.count(rows.length, noun, plural)}`
      }</button> <span class="dim">${all ? '' : `Showing the first ${limit} of ${fmt.int(rows.length)}.`}</span>`);
    }
    return all ? rows : rows.slice(0, limit);
  }

  function tiles(target, items) {
    setHTML(target, items.map(item => html`<div class="tile">
      <p class="tile-label">${item.label}</p>
      <p class="tile-value${item.small ? ' small' : ''}">${item.value}</p>
      ${item.sub ? html`<p class="tile-sub">${item.sub}</p>` : ''}
    </div>`));
  }

  /* ---- Page chrome: top bar, data bar, recipe card, footer -------------------- */
  const TOPBAR = `<nav class="topbar" aria-label="Cookbook">
    <a href="../../index.html">&larr; All dashboards</a>
    <span class="book">Chronotek MCP Dashboard Cookbook</span>
  </nav>`;
  const DATABAR = `<section class="databar" aria-label="Data source">
    <span class="badge" id="data-badge">Loading</span>
    <span class="meta" id="data-meta"></span>
    <span class="actions">
      <button class="btn" type="button" data-action="load-json">Load your JSON</button>
      <button class="btn" type="button" data-action="reset" hidden>Back to sample</button>
    </span>
  </section>
  <p class="datanote" id="data-note" hidden></p>
  <div class="banner" id="data-error" role="alert" hidden></div>
  <input type="file" id="json-file" accept=".json,application/json" hidden>`;
  const FOOT = `<footer class="foot">
    <p>Read-only by design. The Chronotek Analytics connector cannot change, approve, or delete anything, and this page only displays the data it is given.</p>
    <p class="cta">This is a starter you run yourself. <a href="https://chronotek.com?utm_source=github&amp;utm_medium=cookbook">Chronotek Analytics</a> is this class of dashboard maintained, live, and supported.</p>
  </footer>`;

  function buildRecipe(section) {
    const prompt = section.querySelector('#recipe-prompt');
    const steps = document.createElement('div');
    steps.innerHTML = String(html`<p class="eyebrow">The recipe</p>
      <h2>Use your own data</h2>
      <p class="reads"><strong>Reads:</strong> ${section.dataset.reads || 'Chronotek time and attendance data'}</p>
      <ol>
        <li>
          <p class="step-title">Copy the prompt</p>
          <p class="step-body">It asks your assistant for exactly the data this dashboard reads, in the shape it expects.</p>
          <div data-slot="prompt"></div>
          <div class="step-actions">
            <button class="btn" type="button" data-action="copy-prompt">Copy prompt</button>
            <span class="said" id="copy-said" role="status"></span>
          </div>
        </li>
        <li>
          <p class="step-title">Ask your assistant</p>
          <p class="step-body">Paste it into ChatGPT or Claude with the Chronotek connector added, then save the JSON it returns as a file. The connector only reads.</p>
        </li>
        <li>
          <p class="step-title">Load the file</p>
          <p class="step-body">Pick the file, or drop it anywhere on this page. It is read in your browser and sent nowhere.</p>
          <div class="step-actions"><button class="btn primary" type="button" data-action="load-json">Load your JSON</button></div>
        </li>
      </ol>`);
    steps.querySelector('[data-slot="prompt"]').replaceWith(prompt);
    section.append(...steps.childNodes);
  }

  function showError(title, problems, hint) {
    const shown = problems.slice(0, 6);
    setHTML('#data-error', html`<strong>${title}</strong>
      ${shown.length ? html`<ul>${shown.map(problem => html`<li>${problem}</li>`)}</ul>` : ''}
      ${problems.length > shown.length ? html`<p>and ${problems.length - shown.length} more of the same kind.</p>` : ''}
      ${hint ? html`<p>${hint}</p>` : ''}`);
    $('#data-error').hidden = false;
  }

  /* ---- Loading and drawing ------------------------------------------------------ */
  function draw() {
    const { dash, data, source } = state;
    const fromFile = source.kind === 'file';
    const own = data.sample !== true; // sample files say so themselves, however they were loaded
    const badge = $('#data-badge');
    badge.textContent = own ? 'Your data' : 'Sample data';
    badge.classList.toggle('own', own);
    $('#data-meta').textContent = [fromFile ? source.name : null, data.company, data.period].filter(Boolean).join(' \u00B7 ');
    $('#data-note').textContent = data.note || '';
    $('#data-note').hidden = !data.note;
    $('[data-action="reset"]').hidden = !fromFile;
    charts.splice(0).forEach(instance => instance.dispose());
    document.querySelectorAll('[data-more]').forEach(host => { host.hidden = true; }); // clip() brings back the ones still needed
    try {
      dash.render(data, api);
    } catch (error) {
      console.error(error);
      showError('The data loaded, but this dashboard could not draw it', [String(error.message || error)],
        'That usually means one field holds a value the dashboard did not expect. Compare your file with sample-data.json.');
    }
    state.firstDraw = false;
  }

  /** Checks a data object against the dashboard's contract, then draws it. Returns the list of problems. */
  function load(data, name) {
    const source = name ? { kind: 'file', name } : { kind: 'inline' };
    const problems = validate(data, state.dash.contract);
    if (!problems.length && state.dash.check) problems.push(...state.dash.check(data));
    if (problems.length) {
      showError(name ? `\u201C${name}\u201D does not match what this dashboard reads` : 'The data does not match what this dashboard reads',
        problems, 'Ask your assistant to fix those fields and keep the rest as it is. The dashboard still shows the last data that loaded.');
      return problems;
    }
    state.data = data;
    state.source = source;
    expanded.clear(); // new data starts with its long lists short again
    $('#data-error').hidden = true;
    draw();
    return problems;
  }

  async function loadDefault() {
    try {
      load(await state.dash.loadData());
    } catch (error) {
      const fromFolder = location.protocol === 'file:';
      $('#data-badge').textContent = 'No data yet';
      showError(
        fromFolder ? 'This page was opened straight from a folder, so the browser will not let it read sample-data.json'
          : 'The data for this dashboard could not be loaded',
        fromFolder ? [] : [String(error.message || error)],
        fromFolder ? 'Choose \u201CLoad your JSON\u201D and pick sample-data.json from this folder. Or serve the folder (python3 -m http.server) and open http://localhost:8000.'
          : 'Check that sample-data.json sits beside this page and holds valid JSON.');
    }
  }

  async function readFile(file) {
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (error) {
      showError(`\u201C${file.name}\u201D is not valid JSON`, [String(error.message || error)],
        'Ask your assistant to reply with only the JSON object and nothing around it, then save that reply as the file.');
      return;
    }
    load(parsed, file.name);
  }

  async function copyPrompt() {
    const node = $('#recipe-prompt');
    const said = $('#copy-said');
    try {
      await navigator.clipboard.writeText(node.textContent.trim());
      said.textContent = 'Copied. Paste it into your assistant.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      said.textContent = 'The prompt is selected. Press Ctrl+C or \u2318C to copy it.';
    }
  }

  function wire() {
    const picker = $('#json-file');
    const actions = {
      'load-json': () => picker.click(),
      'reset': () => loadDefault(),
      'copy-prompt': () => copyPrompt(),
    };
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-action]');
      if (button && actions[button.dataset.action]) actions[button.dataset.action]();
      const more = event.target.closest('[data-more-toggle]');
      if (more) {
        const id = more.dataset.moreToggle;
        if (!expanded.delete(id)) expanded.add(id);
        redraw();
      }
    });
    picker.addEventListener('change', () => {
      if (picker.files[0]) readFile(picker.files[0]);
      picker.value = '';
    });

    const carriesFiles = event => [...(event.dataTransfer?.types || [])].includes('Files');
    document.addEventListener('dragover', event => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      document.body.classList.add('dropping');
    });
    document.addEventListener('dragleave', event => {
      if (!event.relatedTarget) document.body.classList.remove('dropping');
    });
    document.addEventListener('drop', event => {
      if (!carriesFiles(event)) return;
      event.preventDefault();
      document.body.classList.remove('dropping');
      if (event.dataTransfer.files[0]) readFile(event.dataTransfer.files[0]);
    });

    // Redraw when the layout width or the color scheme changes, so charts fit and match.
    let timer;
    state.width = innerWidth;
    addEventListener('resize', () => {
      if (innerWidth === state.width) return;
      clearTimeout(timer);
      timer = setTimeout(() => { state.width = innerWidth; if (state.data) draw(); }, 150);
    });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (state.data) draw(); });
  }

  /** Starts a dashboard: { loadData, contract, check?, render }. */
  function boot(dash) {
    state.dash = dash;
    $('.wrap').insertAdjacentHTML('afterbegin', TOPBAR);
    $('.page-head').insertAdjacentHTML('afterend', DATABAR);
    if ($('#recipe')) buildRecipe($('#recipe'));
    $('.wrap').insertAdjacentHTML('beforeend', FOOT);
    wire();
    return loadDefault();
  }

  const redraw = () => { if (state.data) draw(); };
  const api = { html, esc, setHTML, fmt, sum, tokens, chart, axis, tooltip, tip, tiles, empty, clip, redraw, $ };
  return { ...api, validate, load, boot };
})();
