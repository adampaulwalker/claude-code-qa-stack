#!/usr/bin/env node
// qa-login.mjs - Batched login + storageState save
// Usage: node qa-login.mjs --url https://app.example.com/login --username user --password pass
//        --username-selector '#email' --password-selector '#password'
//        --submit-selector 'button[type="submit"]' --post-login-path dashboard
//        [--project-dir .] [--ttl 1800]
// Output: JSON to stdout with evidence_map format

import { chromium } from 'playwright';
import { parseArgs } from 'util';
import { loadStorageState, saveStorageState, getAuthPath } from './lib/auth.js';
import { getViewport } from './lib/viewport.js';
import { createEvidenceMap, formatOutput } from './lib/evidence.js';

const { values: args } = parseArgs({
  options: {
    url: { type: 'string' },
    username: { type: 'string' },
    password: { type: 'string' },
    'username-selector': { type: 'string', default: '#email' },
    'password-selector': { type: 'string', default: '#password' },
    'submit-selector': { type: 'string', default: 'button[type="submit"]' },
    'post-login-path': { type: 'string', default: 'dashboard' },
    'project-dir': { type: 'string', default: '.' },
    ttl: { type: 'string', default: '1800' },
  }
});

const projectDir = args['project-dir'];
const ttl = parseInt(args.ttl, 10);

// Tier 1: Check for valid storageState
const existingState = loadStorageState(projectDir, args.url, ttl);
if (existingState) {
  console.log(JSON.stringify({
    status: 'success',
    auth: 'cached',
    storage_state_path: getAuthPath(projectDir, args.url),
    errors: []
  }));
  process.exit(0);
}

// Tier 2: Batched login
const browser = await chromium.launch({ headless: true });
const viewport = getViewport();
const context = await browser.newContext({ viewport });
const page = await context.newPage();
const errors = [];
const screenshots = [];

try {
  await page.goto(args.url, { waitUntil: 'networkidle', timeout: 15000 });
  await page.fill(args['username-selector'], args.username);
  await page.fill(args['password-selector'], args.password);
  await page.click(args['submit-selector']);
  await page.waitForURL(`**/${args['post-login-path']}`, { timeout: 15000 });

  // Save storageState
  const state = await context.storageState();
  const authPath = saveStorageState(projectDir, args.url, state);

  // Take post-login screenshot as evidence
  const screenshotPath = `${projectDir}/.qa-auth/post-login.png`;
  await page.screenshot({ path: screenshotPath, fullPage: false });
  screenshots.push({ path: screenshotPath, url: page.url(), description: 'Post-login dashboard' });

  const evidence = createEvidenceMap({ screenshots, source: 'cli-login' });
  console.log(formatOutput('success', evidence));
} catch (err) {
  errors.push(`Login failed: ${err.message}`);
  const evidence = createEvidenceMap({ source: 'cli-login' });
  console.error(JSON.stringify({ status: 'error', errors, evidence_map: {} }));
  process.exit(1);
} finally {
  await browser.close();
}
