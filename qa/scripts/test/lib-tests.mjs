#!/usr/bin/env node
// Unit tests for QA CLI lib modules
// Run: node test/lib-tests.mjs

import { strict as assert } from 'assert';
import { mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, utimesSync } from 'fs';
import { join } from 'path';
import { createEvidenceMap, formatOutput, formatExcelOutput } from '../lib/evidence.js';
import { hostnameSlug, getAuthPath, loadStorageState, saveStorageState } from '../lib/auth.js';
import { getViewport, getViewportString } from '../lib/viewport.js';

const TEMP_DIR = join(import.meta.dirname, '.test-tmp');
let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL: ${name} - ${err.message}`);
  }
}

// Setup
if (existsSync(TEMP_DIR)) rmSync(TEMP_DIR, { recursive: true });
mkdirSync(TEMP_DIR, { recursive: true });

console.log('\n=== lib/evidence.js ===');

test('createEvidenceMap returns source and timestamp', () => {
  const ev = createEvidenceMap({ source: 'test' });
  assert.equal(ev.source, 'test');
  assert.equal(ev.version, '1.0');
  assert.ok(ev.timestamp);
});

test('createEvidenceMap includes screenshots when provided', () => {
  const ev = createEvidenceMap({
    screenshots: [{ path: '/tmp/s.png', url: 'http://x.com', description: 'test' }]
  });
  assert.equal(ev.screenshots.length, 1);
  assert.equal(ev.screenshots[0].viewport, '1280x720');
});

test('createEvidenceMap omits empty arrays', () => {
  const ev = createEvidenceMap({});
  assert.equal(ev.screenshots, undefined);
  assert.equal(ev.computed_styles, undefined);
  assert.equal(ev.dom_checks, undefined);
});

test('createEvidenceMap computed_styles match logic', () => {
  const ev = createEvidenceMap({
    computedStyles: [
      { selector: '.a', property: 'color', expected: 'red', actual: 'red' },
      { selector: '.b', property: 'color', expected: 'red', actual: 'blue' },
      { selector: '.c', property: 'color', actual: 'green' }
    ]
  });
  assert.equal(ev.computed_styles[0].match, true);
  assert.equal(ev.computed_styles[1].match, false);
  assert.equal(ev.computed_styles[2].match, true); // no expected = auto-pass
});

test('createEvidenceMap dom_checks string comparison', () => {
  const ev = createEvidenceMap({
    domChecks: [{ selector: '.x', check: 'count', expected: 5, actual: 5 }]
  });
  assert.equal(ev.dom_checks[0].match, true);
});

test('formatOutput wraps in evidence_map with browser_evidence key', () => {
  const out = JSON.parse(formatOutput('success', { source: 'test' }));
  assert.equal(out.status, 'success');
  assert.ok(out.evidence_map.browser_evidence);
  const inner = JSON.parse(out.evidence_map.browser_evidence);
  assert.equal(inner.source, 'test');
});

test('formatOutput sets partial_success when errors exist', () => {
  const out = JSON.parse(formatOutput('success', {}, ['error1']));
  assert.equal(out.status, 'partial_success');
  assert.deepEqual(out.errors, ['error1']);
});

test('formatExcelOutput includes excel_file_path', () => {
  const out = JSON.parse(formatExcelOutput('success', { sheets: ['S1'] }, '/tmp/f.xlsx'));
  assert.equal(out.evidence_map.excel_file_path, '/tmp/f.xlsx');
  assert.ok(out.evidence_map.excel_spec);
});

console.log('\n=== lib/auth.js ===');

test('hostnameSlug converts URL to safe slug', () => {
  assert.equal(hostnameSlug('https://demo.qa.example.com/login'), 'demo-qa-example-com');
  assert.equal(hostnameSlug('http://localhost:3000'), 'localhost-3000');
});

test('hostnameSlug handles non-URL strings', () => {
  const slug = hostnameSlug('not-a-url');
  assert.ok(slug.length > 0);
  assert.ok(!slug.includes('/'));
});

test('getAuthPath creates .qa-auth directory', () => {
  const path = getAuthPath(TEMP_DIR, 'https://example.com');
  assert.ok(path.includes('.qa-auth'));
  assert.ok(existsSync(join(TEMP_DIR, '.qa-auth')));
});

test('saveStorageState writes JSON file', () => {
  const state = { cookies: [{ name: 'sid', value: 'abc' }] };
  const path = saveStorageState(TEMP_DIR, 'https://app.test.com', state);
  assert.ok(existsSync(path));
  const loaded = JSON.parse(readFileSync(path, 'utf-8'));
  assert.deepEqual(loaded, state);
});

test('loadStorageState returns saved state within TTL', () => {
  const state = { cookies: [{ name: 'token', value: '123' }] };
  saveStorageState(TEMP_DIR, 'https://fresh.test.com', state);
  const loaded = loadStorageState(TEMP_DIR, 'https://fresh.test.com', 3600);
  assert.deepEqual(loaded, state);
});

test('loadStorageState returns null for expired state', () => {
  const state = { cookies: [] };
  const path = saveStorageState(TEMP_DIR, 'https://stale.test.com', state);
  // Backdate the file's mtime to 1 hour ago
  const past = new Date(Date.now() - 3600_000);
  utimesSync(path, past, past);
  const loaded = loadStorageState(TEMP_DIR, 'https://stale.test.com', 1800); // 30min TTL, file is 60min old
  assert.equal(loaded, null);
});

test('loadStorageState returns null for missing file', () => {
  const loaded = loadStorageState(TEMP_DIR, 'https://nonexistent.test.com');
  assert.equal(loaded, null);
});

console.log('\n=== lib/viewport.js ===');

test('getViewport returns default 1280x720', () => {
  delete process.env.VIEWPORT;
  const vp = getViewport();
  assert.equal(vp.width, 1280);
  assert.equal(vp.height, 720);
});

test('getViewport respects VIEWPORT env var', () => {
  process.env.VIEWPORT = '1920x1080';
  const vp = getViewport();
  assert.equal(vp.width, 1920);
  assert.equal(vp.height, 1080);
  delete process.env.VIEWPORT;
});

test('getViewport ignores invalid VIEWPORT', () => {
  process.env.VIEWPORT = 'invalid';
  const vp = getViewport();
  assert.equal(vp.width, 1280);
  delete process.env.VIEWPORT;
});

test('getViewportString returns WxH format', () => {
  delete process.env.VIEWPORT;
  assert.equal(getViewportString(), '1280x720');
});

// Cleanup
rmSync(TEMP_DIR, { recursive: true });

// Summary
console.log(`\n=== Results: ${passed} passed, ${failed} failed, ${passed + failed} total ===`);
process.exit(failed > 0 ? 1 : 0);
