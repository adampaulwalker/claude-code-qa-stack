#!/usr/bin/env node

/**
 * figma-diff.mjs - Visual QA comparison engine.
 *
 * Single comparison mode:
 *   node figma-diff.mjs <figma.png> <live.png> [options]
 *
 * Multi-page spec mode:
 *   node figma-diff.mjs --spec visual-spec.json [--output artifacts/visual]
 *
 * Options (single mode):
 *   --threshold <n>        Max allowed mismatch ratio (0-1). Default: 0.01 (1%)
 *   --output <path>        Path for diff image. Default: diff.png
 *   --pixel-threshold <n>  Per-pixel color sensitivity (0-1). Default: 0.1
 *   --resize <mode>        How to handle size mismatch: "fail" (default), "pad", "nearest"
 *   --json                 Output JSON instead of human-readable text
 *
 * Options (spec mode):
 *   --spec <path>          Path to a visual-spec.json config file
 *   --output <path>        Output directory for report + diffs. Default: artifacts/visual
 *   --json                 Output JSON instead of human-readable text
 *
 * Exit codes:
 *   0 = pass (all comparisons within threshold)
 *   1 = fail (any comparison exceeds threshold)
 *   2 = error (file not found, invalid image, etc.)
 *
 * Importable:
 *   import { compareFigmaToLive, runVisualSpec, generateReport, managedBaseline } from './figma-diff.mjs';
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, join, isAbsolute } from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
import sharp from 'sharp';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Read and parse a JSON file. */
function loadJson(filePath) {
  return JSON.parse(readFileSync(filePath, 'utf-8'));
}

/** Create a directory tree recursively. */
function ensureDir(dirPath) {
  mkdirSync(dirPath, { recursive: true });
}

/** Convert any string into a safe filesystem/ID slug. */
function toSafeId(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Resolve a file path that may be absolute or relative.
 * Relative paths are resolved against the provided baseDir.
 */
function resolvePath(filePath, baseDir) {
  if (!filePath) return null;
  return isAbsolute(filePath) ? filePath : resolve(baseDir, filePath);
}

// ---------------------------------------------------------------------------
// Core comparison (unchanged API)
// ---------------------------------------------------------------------------

/**
 * Compare two screenshots and produce a diff image.
 *
 * @param {string} figmaPath - Path to Figma design screenshot (PNG)
 * @param {string} livePath - Path to live/Playwright screenshot (PNG)
 * @param {object} options
 * @param {string} [options.output='diff.png'] - Where to write the diff image
 * @param {number} [options.threshold=0.01] - Max allowed mismatch ratio (0-1)
 * @param {number} [options.pixelThreshold=0.1] - Per-pixel color sensitivity for pixelmatch (0-1)
 * @param {string} [options.resize='fail'] - Size mismatch handling: "fail", "pad", "nearest"
 * @returns {Promise<{pass: boolean, mismatchPixels: number, totalPixels: number, mismatchRatio: number, mismatchPercent: string, width: number, height: number, figmaOriginal: {width: number, height: number}, liveOriginal: {width: number, height: number}, diffPath: string}>}
 */
export async function compareFigmaToLive(figmaPath, livePath, options = {}) {
  const {
    output = 'diff.png',
    threshold = 0.01,
    pixelThreshold = 0.1,
    resize = 'fail',
  } = options;

  // Read and get metadata for both images
  const figmaMeta = await sharp(figmaPath).metadata();
  const liveMeta = await sharp(livePath).metadata();

  const figmaOriginal = { width: figmaMeta.width, height: figmaMeta.height };
  const liveOriginal = { width: liveMeta.width, height: liveMeta.height };

  let figmaBuffer, liveBuffer, width, height;

  const sameSize = figmaMeta.width === liveMeta.width && figmaMeta.height === liveMeta.height;

  if (sameSize) {
    // Ideal path - no transformation needed
    figmaBuffer = await sharp(figmaPath).ensureAlpha().raw().toBuffer();
    liveBuffer = await sharp(livePath).ensureAlpha().raw().toBuffer();
    width = figmaMeta.width;
    height = figmaMeta.height;
  } else if (resize === 'fail') {
    throw new SizeMismatchError(
      `Size mismatch: Figma is ${figmaMeta.width}x${figmaMeta.height}, ` +
      `live is ${liveMeta.width}x${liveMeta.height}. ` +
      `Use --resize pad or --resize nearest to handle this.`,
      figmaOriginal,
      liveOriginal
    );
  } else if (resize === 'pad') {
    // Pad both to the larger dimensions with white background
    width = Math.max(figmaMeta.width, liveMeta.width);
    height = Math.max(figmaMeta.height, liveMeta.height);

    figmaBuffer = await sharp(figmaPath)
      .ensureAlpha()
      .extend({
        top: 0, left: 0,
        bottom: height - figmaMeta.height,
        right: width - figmaMeta.width,
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      })
      .raw()
      .toBuffer();

    liveBuffer = await sharp(livePath)
      .ensureAlpha()
      .extend({
        top: 0, left: 0,
        bottom: height - liveMeta.height,
        right: width - liveMeta.width,
        background: { r: 255, g: 255, b: 255, alpha: 1 },
      })
      .raw()
      .toBuffer();
  } else if (resize === 'nearest') {
    // Resize live to match Figma dimensions using nearest-neighbor (no interpolation artifacts)
    width = figmaMeta.width;
    height = figmaMeta.height;

    figmaBuffer = await sharp(figmaPath).ensureAlpha().raw().toBuffer();
    liveBuffer = await sharp(livePath)
      .ensureAlpha()
      .resize(width, height, { kernel: 'nearest' })
      .raw()
      .toBuffer();
  } else {
    throw new Error(`Unknown resize mode: ${resize}. Use "fail", "pad", or "nearest".`);
  }

  // Run pixelmatch comparison
  const diff = new PNG({ width, height });
  const mismatchPixels = pixelmatch(
    new Uint8Array(figmaBuffer),
    new Uint8Array(liveBuffer),
    diff.data,
    width,
    height,
    {
      threshold: pixelThreshold,
      includeAA: false, // Ignore anti-aliasing differences
      alpha: 0.1,       // Blend original image into diff for context
    }
  );

  // Write diff image
  const diffPath = resolve(output);
  ensureDir(dirname(diffPath));
  writeFileSync(diffPath, PNG.sync.write(diff));

  const totalPixels = width * height;
  const mismatchRatio = totalPixels > 0 ? mismatchPixels / totalPixels : 0;
  const pass = mismatchRatio <= threshold;

  return {
    pass,
    mismatchPixels,
    totalPixels,
    mismatchRatio,
    mismatchPercent: (mismatchRatio * 100).toFixed(2),
    width,
    height,
    figmaOriginal,
    liveOriginal,
    diffPath,
  };
}

// ---------------------------------------------------------------------------
// Baseline management
// ---------------------------------------------------------------------------

/**
 * Compute the baselines directory for a given context.
 * Prefers explicit baselineDir, falls back to baselines/ relative to the spec file.
 */
function resolveBaselineDir(options = {}) {
  if (options.baselineDir) {
    return resolve(options.baselineDir);
  }
  if (options.specPath) {
    return resolve(dirname(options.specPath), 'baselines');
  }
  return resolve('baselines');
}

/**
 * Baseline CRUD for visual regression testing.
 *
 * @param {string} testId - Screen name / test identifier
 * @param {'get'|'set'|'list'} action - What to do
 * @param {string|null} imagePath - Source image path (required for 'set')
 * @param {object} [options]
 * @param {string} [options.baselineDir] - Explicit baselines directory
 * @param {string} [options.specPath] - Spec file path (baselines/ resolved relative to it)
 * @returns {string|null|Array<{testId: string, path: string}>}
 */
export function managedBaseline(testId, action, imagePath, options = {}) {
  const baselineDir = resolveBaselineDir(options);
  const safeId = toSafeId(testId);
  const baselinePath = resolve(baselineDir, `${safeId}.png`);

  if (action === 'list') {
    if (!existsSync(baselineDir)) {
      return [];
    }
    return readdirSync(baselineDir)
      .filter((entry) => entry.endsWith('.png'))
      .map((entry) => ({
        testId: entry.replace(/\.png$/, ''),
        path: resolve(baselineDir, entry),
      }));
  }

  if (action === 'get') {
    return existsSync(baselinePath) ? baselinePath : null;
  }

  if (action === 'set') {
    if (!imagePath) {
      throw new Error('managedBaseline "set" requires an imagePath argument');
    }
    if (!existsSync(imagePath)) {
      throw new Error(`Source image not found: ${imagePath}`);
    }
    ensureDir(baselineDir);
    copyFileSync(imagePath, baselinePath);
    return baselinePath;
  }

  throw new Error(`Unknown baseline action: "${action}". Use "get", "set", or "list".`);
}

// ---------------------------------------------------------------------------
// Multi-page spec runner
// ---------------------------------------------------------------------------

/**
 * Run a visual-spec.json test suite.
 *
 * This function does NOT capture screenshots. It expects the agent to have
 * already populated `screenshots.reference` and `screenshots.live` paths
 * in each screen entry (or passed them via options.screenshots map).
 *
 * @param {string} specPath - Path to visual-spec.json
 * @param {object} [options]
 * @param {string} [options.outputDir] - Output directory (default: artifacts/visual relative to spec)
 * @param {number} [options.threshold] - Override threshold for all screens
 * @param {number} [options.pixelThreshold] - Override pixel threshold for all screens
 * @param {string} [options.resize] - Override resize mode for all screens
 * @param {Record<string, {reference: string, live: string}>} [options.screenshots] - Map of screen name/id to screenshot paths
 * @returns {Promise<Array>} Per-screen results
 */
export async function runVisualSpec(specPath, options = {}) {
  const resolvedSpecPath = resolve(specPath);
  const specDir = dirname(resolvedSpecPath);
  const spec = loadJson(resolvedSpecPath);
  const screens = Array.isArray(spec.screens) ? spec.screens : [];

  if (screens.length === 0) {
    throw new Error('Visual spec contains no screens');
  }

  const outputDir = resolve(
    specDir,
    options.outputDir || join('artifacts', 'visual')
  );
  const diffDir = resolve(outputDir, 'diffs');
  ensureDir(diffDir);

  const results = [];

  for (let i = 0; i < screens.length; i += 1) {
    const screen = screens[i];
    const name = screen.name || `screen-${i + 1}`;
    const id = toSafeId(name) || `screen-${i + 1}`;

    // Screenshot paths: prefer screen.screenshots, then options.screenshots map
    const screenshotOverrides = options.screenshots?.[name] || options.screenshots?.[id] || {};
    const screenShots = screen.screenshots || {};

    // Resolve paths relative to the spec file directory
    const referencePath = resolvePath(
      screenshotOverrides.reference || screenShots.reference,
      specDir
    );
    const livePath = resolvePath(
      screenshotOverrides.live || screenShots.live,
      specDir
    );

    const baselineSource = screen.baselineSource || 'figma';
    const threshold = options.threshold ?? screen.threshold ?? 0.01;
    const pixelThreshold = options.pixelThreshold ?? screen.pixelThreshold ?? 0.1;
    const resize = options.resize ?? screen.resize ?? 'pad';
    const diffPath = resolve(diffDir, `${id}-diff.png`);
    const baselineOptions = { specPath: resolvedSpecPath };

    // Determine the reference image to compare against.
    // baselineSource controls the resolution strategy:
    //   "figma" (default) - use screenshots.reference first, fall back to managed baseline
    //   "live"            - use managed baseline first, fall back to screenshots.reference
    let actualReferencePath = null;
    let actualLivePath = livePath;
    let status = 'PASSED';
    let error = null;
    let comparison = null;

    try {
      if (baselineSource === 'live') {
        // Prefer managed baseline for live-baselined screens
        const baselinePath = managedBaseline(id, 'get', null, baselineOptions);
        if (baselinePath) {
          actualReferencePath = baselinePath;
        } else if (referencePath) {
          actualReferencePath = referencePath;
        } else {
          throw new Error(
            `No approved baseline for "${name}". ` +
            'Run: node figma-diff.mjs --baseline set ' + id + ' <approved-screenshot.png>'
          );
        }
      } else {
        // "figma" mode - prefer explicit reference, fall back to baseline
        if (referencePath) {
          actualReferencePath = referencePath;
        } else {
          const baselinePath = managedBaseline(id, 'get', null, baselineOptions);
          if (baselinePath) {
            actualReferencePath = baselinePath;
          } else {
            throw new Error(
              `No reference screenshot for "${name}". ` +
              'Provide screenshots.reference in the spec or approve a baseline first.'
            );
          }
        }
      }

      if (!actualLivePath) {
        throw new Error(
          `No live screenshot for "${name}". ` +
          'Provide screenshots.live in the spec or via options.screenshots.'
        );
      }

      // Verify files exist
      if (!existsSync(actualReferencePath)) {
        throw new Error(`Reference screenshot not found: ${actualReferencePath}`);
      }
      if (!existsSync(actualLivePath)) {
        throw new Error(`Live screenshot not found: ${actualLivePath}`);
      }

      comparison = await compareFigmaToLive(actualReferencePath, actualLivePath, {
        output: diffPath,
        threshold,
        pixelThreshold,
        resize,
      });
      status = comparison.pass ? 'PASSED' : 'FAILED';
    } catch (err) {
      status = 'SKIPPED';
      error = err.message;
    }

    results.push({
      name,
      status,
      url: screen.url || null,
      figmaNodeId: screen.figma?.nodeId || null,
      pixelMismatchPercentage: comparison ? parseFloat(comparison.mismatchPercent) : null,
      threshold,
      diffImagePath: status !== 'SKIPPED' ? diffPath : null,
      liveScreenshotPath: actualLivePath || null,
      referenceScreenshotPath: actualReferencePath || null,
      error: error || null,
      discrepancies: [],
    });
  }

  return results;
}

// ---------------------------------------------------------------------------
// Report generation
// ---------------------------------------------------------------------------

/**
 * Generate a visual_report.json from runVisualSpec results.
 *
 * Output format matches visual-report.schema.json and is compatible
 * with CPO MCP validate_output evidence.
 *
 * @param {Array} results - Results from runVisualSpec
 * @param {string} outputPath - Directory or file path for the report
 * @param {object} [options]
 * @param {string} [options.specPath] - Path to the spec file (for metadata)
 * @param {string} [options.suiteName] - Override test suite name
 * @returns {string} Path to the written report file
 */
export function generateReport(results, outputPath, options = {}) {
  const passed = results.filter((r) => r.status === 'PASSED').length;
  const failed = results.filter((r) => r.status === 'FAILED').length;
  const skipped = results.filter((r) => r.status === 'SKIPPED').length;
  const total = results.length;

  // FAILED if: any screen failed, OR all screens were skipped, OR any screen skipped
  // Rationale: a skipped screen means evidence is incomplete - cannot claim PASSED
  const overallStatus = failed > 0 || skipped > 0
    ? 'FAILED'
    : 'PASSED';

  // Derive suite name from spec if available
  let suiteName = options.suiteName || 'Visual QA';
  if (options.specPath) {
    try {
      const spec = loadJson(options.specPath);
      if (spec.name) suiteName = spec.name;
    } catch {
      // Fall back to default
    }
  }

  const report = {
    testSuiteName: suiteName,
    timestamp: new Date().toISOString(),
    overallStatus,
    summary: { total, passed, failed, skipped },
    testResults: results,
  };

  const resolvedOutput = resolve(outputPath);
  const reportPath = resolvedOutput.endsWith('.json')
    ? resolvedOutput
    : resolve(resolvedOutput, 'visual_report.json');

  ensureDir(dirname(reportPath));
  writeFileSync(reportPath, JSON.stringify(report, null, 2));
  return reportPath;
}

// ---------------------------------------------------------------------------
// Custom errors
// ---------------------------------------------------------------------------

/** Custom error for size mismatch (exit code 2, not 1) */
class SizeMismatchError extends Error {
  constructor(message, figmaSize, liveSize) {
    super(message);
    this.name = 'SizeMismatchError';
    this.figmaSize = figmaSize;
    this.liveSize = liveSize;
  }
}

// ---------------------------------------------------------------------------
// CLI entrypoint
// ---------------------------------------------------------------------------

const isMainModule = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);

if (isMainModule) {
  const args = process.argv.slice(2);

  // Parse CLI arguments
  const positional = [];
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      if (key === 'json') {
        flags.json = true;
      } else if (i + 1 < args.length) {
        flags[key] = args[++i];
      }
    } else {
      positional.push(args[i]);
    }
  }

  // ---------- Spec mode ----------
  if (flags.spec) {
    try {
      const results = await runVisualSpec(flags.spec, {
        outputDir: flags.output,
        threshold: flags.threshold ? parseFloat(flags.threshold) : undefined,
        pixelThreshold: flags['pixel-threshold'] ? parseFloat(flags['pixel-threshold']) : undefined,
        resize: flags.resize,
      });

      const reportPath = generateReport(
        results,
        flags.output || join(dirname(resolve(flags.spec)), 'artifacts', 'visual'),
        { specPath: resolve(flags.spec) }
      );

      if (flags.json) {
        console.log(JSON.stringify({ reportPath, results }, null, 2));
      } else {
        const passed = results.filter((r) => r.status === 'PASSED').length;
        const failed = results.filter((r) => r.status === 'FAILED').length;
        const skipped = results.filter((r) => r.status === 'SKIPPED').length;
        console.log(`Visual spec: ${passed} passed, ${failed} failed, ${skipped} skipped out of ${results.length} screens`);
        console.log(`Report: ${reportPath}`);

        // Print failures
        for (const r of results.filter((r) => r.status === 'FAILED')) {
          console.log(`  FAIL: ${r.name} - ${r.pixelMismatchPercentage}% mismatch (threshold: ${(r.threshold * 100).toFixed(1)}%)`);
        }
        for (const r of results.filter((r) => r.status === 'SKIPPED')) {
          console.log(`  SKIP: ${r.name} - ${r.error}`);
        }
      }

      const hasSkip = results.some((r) => r.status === 'SKIPPED');
      const hasFail = results.some((r) => r.status === 'FAILED');
      // Exit 2 if all skipped (nothing compared), 1 if any fail or skip, 0 if all pass
      const allSkipped = results.length > 0 && results.every((r) => r.status === 'SKIPPED');
      process.exit(allSkipped ? 2 : (hasFail || hasSkip) ? 1 : 0);
    } catch (err) {
      console.error(`Error: ${err.message}`);
      process.exit(2);
    }

  // ---------- Baseline management ----------
  } else if (flags.baseline) {
    try {
      const action = flags.baseline;
      const testId = positional[0];
      const imagePath = positional[1];

      if (action === 'list') {
        const baselines = managedBaseline('', 'list', null, {
          baselineDir: flags['baseline-dir'],
          specPath: flags.spec,
        });
        if (flags.json) {
          console.log(JSON.stringify(baselines, null, 2));
        } else {
          if (baselines.length === 0) {
            console.log('No baselines found.');
          } else {
            for (const b of baselines) {
              console.log(`  ${b.testId}: ${b.path}`);
            }
          }
        }
        process.exit(0);
      }

      if (!testId) {
        console.error('Usage: node figma-diff.mjs --baseline <get|set|list> [testId] [imagePath]');
        process.exit(2);
      }

      if (action === 'get') {
        const path = managedBaseline(testId, 'get', null, {
          baselineDir: flags['baseline-dir'],
          specPath: flags.spec,
        });
        if (path) {
          console.log(path);
        } else {
          console.error(`No baseline found for: ${testId}`);
          process.exit(1);
        }
      } else if (action === 'set') {
        if (!imagePath) {
          console.error('Usage: node figma-diff.mjs --baseline set <testId> <imagePath>');
          process.exit(2);
        }
        const saved = managedBaseline(testId, 'set', imagePath, {
          baselineDir: flags['baseline-dir'],
          specPath: flags.spec,
        });
        console.log(`Baseline saved: ${saved}`);
      } else {
        console.error(`Unknown baseline action: ${action}`);
        process.exit(2);
      }
    } catch (err) {
      console.error(`Error: ${err.message}`);
      process.exit(2);
    }

  // ---------- Single comparison mode (original) ----------
  } else {
    if (positional.length < 2) {
      console.error('Usage: node figma-diff.mjs <figma.png> <live.png> [options]');
      console.error('');
      console.error('Single comparison:');
      console.error('  --threshold <n>         Max mismatch ratio (0-1). Default: 0.01');
      console.error('  --pixel-threshold <n>   Per-pixel sensitivity (0-1). Default: 0.1');
      console.error('  --output <path>         Diff image output. Default: diff.png');
      console.error('  --resize <mode>         Size mismatch: fail|pad|nearest. Default: fail');
      console.error('  --json                  Output JSON');
      console.error('');
      console.error('Multi-page spec:');
      console.error('  node figma-diff.mjs --spec visual-spec.json [--output artifacts/visual] [--json]');
      console.error('');
      console.error('Baseline management:');
      console.error('  node figma-diff.mjs --baseline list');
      console.error('  node figma-diff.mjs --baseline get <testId>');
      console.error('  node figma-diff.mjs --baseline set <testId> <imagePath>');
      process.exit(2);
    }

    const [figmaPath, livePath] = positional;

    // Validate inputs exist
    if (!existsSync(figmaPath)) {
      console.error(`Error: Figma screenshot not found: ${figmaPath}`);
      process.exit(2);
    }
    if (!existsSync(livePath)) {
      console.error(`Error: Live screenshot not found: ${livePath}`);
      process.exit(2);
    }

    try {
      const result = await compareFigmaToLive(figmaPath, livePath, {
        output: flags.output || 'diff.png',
        threshold: parseFloat(flags.threshold || '0.01'),
        pixelThreshold: parseFloat(flags['pixel-threshold'] || '0.1'),
        resize: flags.resize || 'fail',
      });

      if (flags.json) {
        console.log(JSON.stringify(result, null, 2));
      } else {
        const status = result.pass ? 'PASS' : 'FAIL';
        console.log(`${status} - ${result.mismatchPercent}% mismatch (${result.mismatchPixels}/${result.totalPixels} pixels)`);
        console.log(`  Figma: ${result.figmaOriginal.width}x${result.figmaOriginal.height}`);
        console.log(`  Live:  ${result.liveOriginal.width}x${result.liveOriginal.height}`);
        console.log(`  Diff:  ${result.width}x${result.height} -> ${result.diffPath}`);
        if (!result.pass) {
          console.log(`  Threshold: ${(parseFloat(flags.threshold || '0.01') * 100).toFixed(1)}% allowed, ${result.mismatchPercent}% actual`);
        }
      }

      process.exit(result.pass ? 0 : 1);
    } catch (err) {
      if (err instanceof SizeMismatchError) {
        if (flags.json) {
          console.log(JSON.stringify({ error: err.message, figmaSize: err.figmaSize, liveSize: err.liveSize }));
        } else {
          console.error(`Error: ${err.message}`);
        }
        process.exit(2);
      }
      console.error(`Error: ${err.message}`);
      process.exit(2);
    }
  }
}
