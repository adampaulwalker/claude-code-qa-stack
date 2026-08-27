#!/usr/bin/env node
// qa-styles.mjs - Batch collect getComputedStyle() for design fidelity
// Usage: node qa-styles.mjs --url https://app.example.com/dashboard
//        --selectors '.header,.sidebar,.main-content'
//        --properties 'background-color,color,font-size,font-weight,padding,margin,border-radius,position'
//        [--expected '{"selector":".header","property":"background-color","expected":"rgb(255, 255, 255)"},...']
//        [--project-dir .]
// Output: JSON to stdout with evidence_map format (computed_styles array)

import { chromium } from 'playwright';
import { parseArgs } from 'util';
import { loadStorageState } from './lib/auth.js';
import { getViewport, getViewportString } from './lib/viewport.js';
import { createEvidenceMap, formatOutput } from './lib/evidence.js';

const { values: args } = parseArgs({
  options: {
    url: { type: 'string' },
    selectors: { type: 'string' },
    properties: { type: 'string', default: 'background-color,color,font-size,font-weight,padding,margin' },
    expected: { type: 'string', default: '' },
    'project-dir': { type: 'string', default: '.' },
    ttl: { type: 'string', default: '1800' },
  }
});

const projectDir = args['project-dir'];
const selectors = args.selectors.split(',').map(s => s.trim());
const properties = args.properties.split(',').map(p => p.trim());

// Parse expected values if provided
let expectedMap = [];
if (args.expected) {
  try {
    expectedMap = JSON.parse(args.expected);
    if (!Array.isArray(expectedMap)) expectedMap = [expectedMap];
  } catch { expectedMap = []; }
}

// Load auth state
const storageState = loadStorageState(projectDir, args.url, parseInt(args.ttl, 10));

const browser = await chromium.launch({ headless: true });
const viewport = getViewport();
const contextOpts = { viewport };
if (storageState) contextOpts.storageState = storageState;
const context = await browser.newContext(contextOpts);
const page = await context.newPage();

const computedStyles = [];
const errors = [];

try {
  await page.goto(args.url, { waitUntil: 'networkidle', timeout: 15000 });

  for (const selector of selectors) {
    for (const property of properties) {
      try {
        const actual = await page.evaluate(
          ({ sel, prop }) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            return window.getComputedStyle(el).getPropertyValue(prop);
          },
          { sel: selector, prop: property }
        );

        if (actual === null) {
          errors.push(`Element not found: ${selector}`);
          continue;
        }

        // Find expected value if provided
        const exp = expectedMap.find(e => e.selector === selector && e.property === property);

        computedStyles.push({
          selector,
          property,
          expected: exp ? exp.expected : '',
          actual,
          match: exp ? actual === exp.expected : true
        });
      } catch (err) {
        errors.push(`Failed ${selector}.${property}: ${err.message}`);
      }
    }
  }
} catch (err) {
  errors.push(`Page load failed: ${err.message}`);
} finally {
  await browser.close();
}

const evidence = createEvidenceMap({
  computedStyles,
  viewportsTested: [getViewportString()],
  source: 'cli-styles'
});

console.log(formatOutput(errors.length ? 'partial_success' : 'success', evidence, errors));
if (computedStyles.length === 0) process.exit(1);
