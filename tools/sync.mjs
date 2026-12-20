#!/usr/bin/env node
/* Keeps every example self-contained.

   Each dashboard is one HTML file a person (or an AI assistant) can copy on its
   own, so the shared styles and script live inside each file rather than in a
   separate one. This tool stamps the canonical copies into place:

     kit/kit.css  ->  between  kit:css:start / kit:css:end   in each index.html (and the gallery page)
     kit/kit.js   ->  between  kit:js:start  / kit:js:end    in each index.html
     the prompt in each index.html (<pre id="recipe-prompt">)
                  ->  between  prompt:start  / prompt:end    in that example's README.md

   node tools/sync.mjs          write the changes
   node tools/sync.mjs --check  change nothing; exit 1 if anything is out of sync */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const checkOnly = process.argv.includes('--check');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

export const dashboards = fs.readdirSync(path.join(root, 'examples'))
  .filter(name => fs.existsSync(path.join(root, 'examples', name, 'index.html')))
  .sort();

function between(text, start, end, body, file) {
  const from = text.indexOf(start);
  const to = text.indexOf(end);
  if (from === -1 || to === -1 || to < from) throw new Error(`${file}: missing "${start}" ... "${end}" markers`);
  return text.slice(0, from + start.length) + '\n' + body.trimEnd() + '\n' + text.slice(to);
}

const decode = text => text
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

export function promptOf(htmlText, file) {
  const match = htmlText.match(/<pre id="recipe-prompt">([\s\S]*?)<\/pre>/);
  if (!match) throw new Error(`${file}: no <pre id="recipe-prompt"> found`);
  return decode(match[1]).trim();
}

function run() {
  const css = read('kit/kit.css');
  const js = read('kit/kit.js');
  const stale = [];

  for (const name of dashboards) {
    const htmlFile = `examples/${name}/index.html`;
    const before = read(htmlFile);
    let after = between(before, '/* kit:css:start */', '/* kit:css:end */', css, htmlFile);
    after = between(after, '/* kit:js:start */', '/* kit:js:end */', js, htmlFile);
    if (after !== before) {
      stale.push(htmlFile);
      if (!checkOnly) fs.writeFileSync(path.join(root, htmlFile), after);
    }

    const readmeFile = `examples/${name}/README.md`;
    const readmeBefore = read(readmeFile);
    const block = '```text\n' + promptOf(after, htmlFile) + '\n```';
    const readmeAfter = between(readmeBefore, '<!-- prompt:start -->', '<!-- prompt:end -->', block, readmeFile);
    if (readmeAfter !== readmeBefore) {
      stale.push(readmeFile);
      if (!checkOnly) fs.writeFileSync(path.join(root, readmeFile), readmeAfter);
    }
  }

  // The gallery page shares the look, not the behavior: styles only.
  const landingBefore = read('index.html');
  const landingAfter = between(landingBefore, '/* kit:css:start */', '/* kit:css:end */', css, 'index.html');
  if (landingAfter !== landingBefore) {
    stale.push('index.html');
    if (!checkOnly) fs.writeFileSync(path.join(root, 'index.html'), landingAfter);
  }

  if (!stale.length) return console.log(`In sync: ${dashboards.length} dashboards and the gallery page.`);
  if (checkOnly) {
    console.error(`Out of sync (run "npm run sync"):\n  ${stale.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`Updated:\n  ${stale.join('\n  ')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) run();
