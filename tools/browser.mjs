/* Shared plumbing for the tests and the screenshot tool: a static server for
   the repo, a headless browser, and a local stand-in for the ECharts CDN so
   neither depends on the network. */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const echartsFile = path.join(root, 'node_modules/echarts/dist/echarts.min.js');
export const ECHARTS_CDN = /^https:\/\/cdn\.jsdelivr\.net\/npm\/echarts@/;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.js': 'text/javascript',
  '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8',
};

/** Serves the repo the way GitHub Pages does. Returns { url, close }. */
export function startServer(directory = root) {
  const server = http.createServer((request, response) => {
    let pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname.endsWith('/')) pathname += 'index.html';
    const file = path.join(directory, pathname);
    if (!file.startsWith(directory) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      response.writeHead(404, { 'content-type': 'text/plain' });
      response.end('Not found');
      return;
    }
    response.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(response);
  });
  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => resolve({
      url: `http://127.0.0.1:${server.address().port}`,
      close: () => new Promise(done => server.close(done)),
    }));
  });
}

/** Launches Playwright's Chromium, or a Chrome already on this machine (CHROME_PATH wins). */
export async function launch() {
  const args = ['--disable-background-networking', '--disable-sync', '--no-first-run', '--disable-component-update'];
  if (process.env.CHROME_PATH) return chromium.launch({ executablePath: process.env.CHROME_PATH, args });
  try {
    return await chromium.launch({ args });
  } catch {
    const installed = [
      '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    ].find(candidate => fs.existsSync(candidate));
    if (!installed) {
      throw new Error('No browser found. Run "npx playwright install chromium", or set CHROME_PATH to a Chrome or Chromium binary.');
    }
    return chromium.launch({ executablePath: installed, args });
  }
}

/** Answers the pinned ECharts CDN request from node_modules, byte for byte. */
export async function serveEchartsLocally(context) {
  await context.route(ECHARTS_CDN, route => route.fulfill({
    path: echartsFile,
    contentType: 'text/javascript',
    headers: { 'access-control-allow-origin': '*' },
  }));
}
