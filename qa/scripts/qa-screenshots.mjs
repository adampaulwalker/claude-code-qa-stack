#!/usr/bin/env node
// qa-screenshots.mjs - Batch screenshot N pages with auth
// Usage: node qa-screenshots.mjs --base-url https://app.example.com --paths /dashboard,/settings,/profile
//        [--project-dir .] [--output-dir ./qa-screenshots] [--full-page]
// Output: JSON to stdout with evidence_map format (screenshots array)

import { chromium } from 'playwright';
import { parseArgs } from 'util';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import { loadStorageState } from './lib/auth.js';
import { getViewport, getViewportString } from './lib/viewport.js';
import { createEvidenceMap, formatOutput } from './lib/evidence.js';

const { values: args } = parseArgs({
  options: {
    'base-url': { type: 'string' },
    paths: { type: 'string' },
    'project-dir': { type: 'string', default: '.' },
    'output-dir': { type: 'string', default: './qa-screenshots' },
    'full-page': { type: 'boolean', default: false },
    ttl: { type: 'string', default: '1800' },
  }
});

// Validate required args
if (!args['base-url'] || !args.paths) {
  console.error(JSON.stringify({ status: 'error', errors: ['Missing required args: --base-url and --paths'], evidence_map: {} }));
  process.exit(1);
}

const projectDir = args['project-dir'];
const outputDir = args['output-dir'];
const paths = args.paths.split(',').map(p => p.trim());
const baseUrl = args['base-url'].replace(/\/$/, '');

if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });

// Load auth state
const storageState = loadStorageState(projectDir, baseUrl, parseInt(args.ttl, 10));

const browser = await chromium.launch({ headless: true });
const viewport = getViewport();
const contextOpts = { viewport };
if (storageState) contextOpts.storageState = storageState;
const context = await browser.newContext(contextOpts);

const screenshots = [];
const errors = [];

for (const path of paths) {
  const url = `${baseUrl}${path}`;
  const slug = path.replace(/\//g, '_').replace(/^_/, '') || 'root';
  const filename = `${slug}.png`;
  const filepath = join(outputDir, filename);

  try {
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'networkidle', timeout: 15000 });
    await page.screenshot({ path: filepath, fullPage: args['full-page'] });
    screenshots.push({
      path: filepath,
      url,
      viewport: getViewportString(),
      description: `Screenshot of ${path}`
    });
    await page.close();
  } catch (err) {
    errors.push(`Failed to screenshot ${path}: ${err.message}`);
  }
}

await browser.close();

const evidence = createEvidenceMap({
  screenshots,
  viewportsTested: [getViewportString()],
  source: 'cli-screenshots'
});

console.log(formatOutput(errors.length ? 'partial_success' : 'success', evidence, errors));
if (errors.length && screenshots.length === 0) process.exit(1);
