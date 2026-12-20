#!/usr/bin/env node
/* Regenerates the gallery thumbnails in assets/screenshots/ from the live
   dashboards, in light and dark. Run it after changing how a dashboard looks:

     npm run screenshots */
import fs from 'node:fs';
import path from 'node:path';
import { launch, root, serveEchartsLocally, startServer } from './browser.mjs';
import { dashboards } from './sync.mjs';

// A narrow window keeps the type readable once the picture is shrunk into a gallery card.
const WIDTH = 760, HEIGHT = 442, SCALE = 1.5; // saved at 1140 x 663
const outDir = path.join(root, 'assets/screenshots');
fs.mkdirSync(outDir, { recursive: true });

const server = await startServer();
const browser = await launch();
try {
  for (const scheme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: WIDTH, height: 1400 }, deviceScaleFactor: SCALE, colorScheme: scheme, reducedMotion: 'reduce' });
    await serveEchartsLocally(context);
    const page = await context.newPage();
    for (const name of dashboards) {
      await page.goto(`${server.url}/examples/${name}/`);
      await page.waitForSelector('#data-badge:text("Sample data")');
      await page.waitForTimeout(300);
      // Frame the part that shows what the dashboard is: headline numbers and the main view.
      const top = await page.evaluate(() => Math.max(0, document.querySelector('main').getBoundingClientRect().top + scrollY - 14));
      const file = path.join(outDir, `${name}${scheme === 'dark' ? '-dark' : ''}.png`);
      await page.screenshot({ path: file, clip: { x: 0, y: top, width: WIDTH, height: HEIGHT } });
      console.log(path.relative(root, file));
    }
    await context.close();
  }
} finally {
  await browser.close();
  await server.close();
}
