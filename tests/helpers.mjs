/* Shared setup for the browser tests: one server and one browser per test
   file, a fresh page per test, and every console error collected. */
import fs from 'node:fs';
import path from 'node:path';
import { ECHARTS_CDN, echartsFile, launch, root, serveEchartsLocally, startServer } from '../tools/browser.mjs';
import { dashboards } from '../tools/sync.mjs';

export { dashboards, root };
export const MINUS = '\u2212';

let server;
let browser;
const contexts = [];

export async function start() {
  server = await startServer();
  browser = await launch();
  return server.url;
}

export async function stop() {
  await browser?.close();
  await server?.close();
}

/** Close the pages a test opened. Call from afterEach. */
export async function closePages() {
  await Promise.all(contexts.splice(0).map(context => context.close()));
}

/** Opens a path (or full URL) and returns { page, errors }. errors fills with page errors and console errors.
    echarts: true serves the chart library at once, 'slow' after a pause, false not at all. */
export async function open(target, { width = 1200, height = 900, dark = false, echarts = true, permissions, media, waitUntil = 'load' } = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, colorScheme: dark ? 'dark' : 'light', reducedMotion: 'reduce', permissions,
  });
  contexts.push(context);
  if (echarts === 'slow') {
    await context.route(ECHARTS_CDN, async route => {
      await new Promise(resolve => setTimeout(resolve, 1500));
      await route.fulfill({ path: echartsFile, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    });
  } else if (echarts) await serveEchartsLocally(context);
  else await context.route(ECHARTS_CDN, route => route.abort());
  const page = await context.newPage();
  if (media) await page.emulateMedia({ media });
  const errors = [];
  page.on('pageerror', error => errors.push(`pageerror: ${error.message}`));
  page.on('console', message => { if (message.type() === 'error') errors.push(`console: ${message.text()}`); });
  await page.goto(/^(https?|file):/.test(target) ? target : server.url + target, { waitUntil });
  return { page, errors };
}

/** Opens one dashboard and waits until its sample data and its chart (or the chart's stand-in message) are on screen. */
export async function openDashboard(name, options) {
  const opened = await open(`/examples/${name}/`, options);
  await sampleLoaded(opened.page);
  await opened.page.waitForFunction(() => document.readyState === 'complete' && !document.querySelector('#chart:empty'));
  return opened;
}

export const sampleLoaded = page => page.waitForFunction(() => document.querySelector('#data-badge')?.textContent === 'Sample data');
export const badge = page => page.textContent('#data-badge');
export const banner = async page => ((await page.isVisible('#data-error')) ? clean(await page.textContent('#data-error')) : '');
export const clean = text => text.replace(/\s+/g, ' ').trim();
/** Text of every match, whitespace collapsed. The small direction arrows beside signed numbers are dropped; their meaning is in the hidden "Over plan:" text. */
export const texts = (page, selector) => page.$$eval(selector, nodes =>
  nodes.map(node => node.textContent.replace(/[\u25B2\u25BC\u25CF]/g, '').replace(/\s+/g, ' ').trim()));
export const tileValues = page => texts(page, '.tile-value');
export const overflow = page => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

export const sample = name => JSON.parse(fs.readFileSync(path.join(root, 'examples', name, 'sample-data.json'), 'utf8'));

/** Loads a data object the way a person would: as a JSON file through the page's file input. */
export async function loadFile(page, data, name = 'mine.json') {
  const text = typeof data === 'string' ? data : JSON.stringify(data);
  await page.setInputFiles('#json-file', { name, mimeType: 'application/json', buffer: Buffer.from(text) });
  await page.waitForFunction(
    fileName => document.querySelector('#data-meta').textContent.includes(fileName) || !document.querySelector('#data-error').hidden,
    name);
}
