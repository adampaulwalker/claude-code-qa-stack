---
name: visual-regression
description: Compare Figma designs to live browser screenshots using pixel-level diffing. Supports single-image comparison and multi-page spec-driven testing. Triggers on "visual regression", "compare to figma", "design fidelity check", "figma diff", "screenshot comparison".
---

# Visual Regression

Compare Figma designs to live browser screenshots using pixel-level diffing. Supports single-image comparison and multi-page spec-driven testing.

Triggers on: "visual regression", "compare to figma", "design fidelity check", "figma diff", "screenshot comparison", "/qa --visual".

## When To Use

- After a build, to verify the implementation matches the Figma design
- During QA, to check for visual regressions across multiple pages
- Before marking a component done, to compare against the design spec
- In CI/CD, to gate deployments on visual fidelity thresholds

## Prerequisites

- **A Figma MCP server** that can export node screenshots (provides `get_screenshot` or equivalent)
- **Playwright MCP** to capture live screenshots. Register it with:
  ```bash
  claude mcp add playwright -- npx @playwright/mcp@latest --browser chromium --isolated
  ```
  The `--isolated` flag gives each run a throwaway browser profile, so concurrent sessions never deadlock on a shared profile lock.
- **figma-diff.mjs** - the comparison engine, bundled with this skill at `scripts/figma-diff.mjs`
- Dependencies installed once: `cd ~/.claude/skills/visual-regression/scripts && npm install`

## Quick Usage

Single comparison:
```
/visual-regression <figma-url-or-node-id> <live-url>
```

Multi-page spec (pre-captured screenshots):
```bash
node ~/.claude/skills/visual-regression/scripts/figma-diff.mjs --spec visual-spec.json --output artifacts/visual
```

---

## Mode 1: Single Comparison

Compare one Figma design to one live screenshot.

### Step 1: Capture Figma Screenshot

Use the Figma MCP to get the design screenshot:

```
mcp__figma__get_screenshot({
  file_key: "<figma-file-key>",
  node_id: "<node-id>",
  format: "png",
  scale: 2
})
```

Save the result to a temp file: `/tmp/figma-screenshot.png`

**Important:** Extract the file key and node ID from the Figma URL:
- `figma.com/design/:fileKey/:fileName?node-id=:nodeId`
- Convert `-` to `:` in nodeId (e.g., `80261-8091` becomes `80261:8091`)

### Step 2: Capture Live Screenshot

Use Playwright MCP to screenshot the same component/page:

```
mcp__playwright__browser_navigate({ url: "<live-url>" })
mcp__playwright__browser_take_screenshot({
  fullPage: false,
  savePath: "/tmp/live-screenshot.png"
})
```

Or for a specific element:
```
mcp__playwright__browser_take_screenshot({
  selector: "[data-qa='hero-section']",
  savePath: "/tmp/live-screenshot.png"
})
```

**Important:** Match the viewport to the Figma frame dimensions. If the Figma frame is 1440x900, set the browser viewport accordingly.

### Step 3: Run Comparison

```bash
node ~/.claude/skills/visual-regression/scripts/figma-diff.mjs /tmp/figma-screenshot.png /tmp/live-screenshot.png \
  --threshold 0.02 \
  --pixel-threshold 0.1 \
  --output /tmp/design-diff.png \
  --json
```

### Step 4: Interpret Results

Parse the JSON output. Key fields:
- `pass`: boolean - whether the comparison passed the threshold
- `mismatchPercent`: string - percentage of pixels that differ
- `diffPath`: string - path to the diff image showing differences in red

If `pass` is false, read the diff image to identify where the design diverges.

---

## Mode 2: Multi-Page Spec Testing

Test multiple screens at once using a `visual-spec.json` configuration file. The agent captures all screenshots first (via Figma MCP and Playwright MCP), then figma-diff runs all comparisons in one pass.

### Step 1: Create a Visual Spec

Create a `visual-spec.json` file (see `visual-spec.schema.json` for the full schema):

```json
{
  "name": "My Project Visual QA",
  "screens": [
    {
      "name": "homepage",
      "url": "https://example.com",
      "figma": { "fileKey": "abc123", "nodeId": "1:2" },
      "viewport": { "width": 1440, "height": 900 },
      "threshold": 0.02,
      "waitFor": "networkidle",
      "ignore": [".timestamp"],
      "baselineSource": "figma"
    }
  ]
}
```

### Step 2: Capture Screenshots (Agent's Job)

The agent captures all screenshots before running the spec. For each screen:

1. **Reference (Figma):** Use Figma MCP `get_screenshot` with the screen's fileKey and nodeId
2. **Live:** Use Playwright MCP to navigate to the URL, wait for the specified condition, and screenshot

Save screenshots with consistent naming and add `screenshots` to each screen entry:

```json
{
  "name": "homepage",
  "url": "https://example.com",
  "figma": { "fileKey": "abc123", "nodeId": "1:2" },
  "screenshots": {
    "reference": "./captures/homepage-figma.png",
    "live": "./captures/homepage-live.png"
  }
}
```

Paths in `screenshots` can be absolute or relative to the spec file.

### Step 3: Run the Spec

```bash
node ~/.claude/skills/visual-regression/scripts/figma-diff.mjs --spec visual-spec.json --output artifacts/visual --json
```

This will:
1. Read the spec file
2. For each screen, compare the reference against the live screenshot
3. Generate diff images in `artifacts/visual/diffs/`
4. Write `visual_report.json` to the output directory
5. Exit with code 0 (all pass), 1 (any fail), or 2 (errors)

### Step 4: Review Results

The `visual_report.json` contains per-screen results:

```json
{
  "testSuiteName": "My Project Visual QA",
  "timestamp": "2026-03-27T12:00:00.000Z",
  "overallStatus": "FAILED",
  "summary": { "total": 4, "passed": 3, "failed": 1, "skipped": 0 },
  "testResults": [
    {
      "name": "homepage",
      "status": "FAILED",
      "url": "https://example.com",
      "figmaNodeId": "1:2",
      "pixelMismatchPercentage": 3.45,
      "threshold": 0.02,
      "diffImagePath": "artifacts/visual/diffs/homepage-diff.png",
      "liveScreenshotPath": "./captures/homepage-live.png",
      "referenceScreenshotPath": "./captures/homepage-figma.png",
      "error": null,
      "discrepancies": []
    }
  ]
}
```

---

## Baseline Management

Baselines are approved reference screenshots stored in `baselines/` next to the spec file. Use baselines when you want to track visual regressions against a known-good state rather than comparing to Figma every time.

### CLI Commands

```bash
# List all baselines
node ~/.claude/skills/visual-regression/scripts/figma-diff.mjs --baseline list

# Get a baseline path (returns the path or exits 1 if not found)
node ~/.claude/skills/visual-regression/scripts/figma-diff.mjs --baseline get homepage

# Approve a new baseline (copies the image into baselines/)
node ~/.claude/skills/visual-regression/scripts/figma-diff.mjs --baseline set homepage /tmp/live-screenshot.png
```

### Programmatic API

```javascript
import { managedBaseline } from '~/.claude/skills/visual-regression/scripts/figma-diff.mjs';

// Save a baseline
managedBaseline('homepage', 'set', '/tmp/approved-screenshot.png', {
  specPath: './visual-spec.json',
});

// Retrieve a baseline path (null if none exists)
const path = managedBaseline('homepage', 'get', null, {
  specPath: './visual-spec.json',
});

// List all baselines
const all = managedBaseline('', 'list', null, {
  specPath: './visual-spec.json',
});
// Returns: [{ testId: 'homepage', path: '/abs/path/baselines/homepage.png' }]
```

### Baseline Workflow

1. Run the spec to capture live screenshots
2. Review the results - if a screen looks correct, approve it as a baseline
3. Change the screen's `baselineSource` to `"live"` in the spec
4. Future runs compare against the stored baseline instead of re-fetching Figma

---

## Fix Loop Workflow

When visual tests fail, follow this loop to converge on the design:

```
1. RUN SPEC
   node figma-diff.mjs --spec visual-spec.json --output artifacts/visual --json

2. IDENTIFY DRIFT
   Read diff images in artifacts/visual/diffs/
   Each red pixel in the diff = a difference between reference and live

3. CLASSIFY ROOT CAUSE
   - Pixel drift (layout shift, wrong spacing) -> fix CSS positioning/spacing
   - CSS token mismatch (wrong color, font) -> fix design tokens
   - Content difference (text, data) -> mask with ignore selectors or fix content
   - Size mismatch -> adjust viewport or use --resize pad

4. FIX
   Apply CSS/layout fixes based on the diff analysis

5. RE-CAPTURE
   Re-take the live screenshot with Playwright

6. RE-RUN
   Run the spec again - repeat until all screens pass

7. APPROVE BASELINES (optional)
   If the design intentionally changed, approve new baselines
```

### Integration with a Design Contract

If you keep a design contract (e.g., a `CONTRACT.md` listing design tokens - colors, spacing, typography), the fix loop should also verify contract compliance:

1. Visual diff shows a color mismatch at 3.2%
2. Agent inspects the diff image - identifies a header with wrong background color
3. Agent checks the contract - confirms the correct token value
4. Fix: update the CSS to use the contract-defined token
5. Re-run both the contract checks and the visual spec

---

## Configuration Reference

### CLI Flags (Single Mode)

| Flag | Default | Description |
|------|---------|-------------|
| `--threshold` | 0.01 | Max allowed mismatch ratio (0.01 = 1%) |
| `--pixel-threshold` | 0.1 | Per-pixel color sensitivity. Lower = stricter |
| `--resize` | fail | Size mismatch handling: `fail`, `pad`, `nearest` |
| `--output` | diff.png | Where to save the diff image |
| `--json` | false | Output structured JSON instead of text |

### CLI Flags (Spec Mode)

| Flag | Default | Description |
|------|---------|-------------|
| `--spec` | (required) | Path to visual-spec.json |
| `--output` | artifacts/visual | Output directory for report and diffs |
| `--json` | false | Output structured JSON |
| `--threshold` | (per-screen) | Override threshold for all screens |
| `--pixel-threshold` | (per-screen) | Override pixel threshold for all screens |
| `--resize` | pad | Override resize mode for all screens |

### Threshold Guide

| Threshold | Use Case |
|-----------|----------|
| 0.001 | Pixel-perfect (component-level, no dynamic content) |
| 0.01 | Standard (full pages, minor rendering differences OK) |
| 0.02 | Relaxed (pages with some dynamic content masked) |
| 0.05 | Very relaxed (different fonts/rendering between Figma and browser expected) |

### Exit Codes

| Code | Meaning |
|------|---------|
| 0 | All comparisons passed (within threshold) |
| 1 | At least one comparison failed (exceeded threshold) |
| 2 | Error (missing files, invalid images, all screens skipped) |

---

## visual_report.json and CI Gate Integration

The `generateReport` function writes a `visual_report.json` that conforms to `visual-report.schema.json`. This report can be used as machine-readable evidence in any quality gate (a CI step, a merge checklist, or an agent orchestration layer):

```json
{
  "visual_qa_evidence": {
    "report_path": "artifacts/visual/visual_report.json",
    "overall_status": "PASSED",
    "screens_tested": 4,
    "screens_passed": 4,
    "screens_failed": 0,
    "max_mismatch_percentage": 0.87
  }
}
```

The `overallStatus` field in the report maps to gate decisions:
- `PASSED` - all screens within threshold, gate passes
- `FAILED` - at least one screen exceeds threshold, gate blocks

---

## Programmatic API Reference

### compareFigmaToLive(figmaPath, livePath, options)

Core comparison function. Unchanged from the original.

```javascript
import { compareFigmaToLive } from '~/.claude/skills/visual-regression/scripts/figma-diff.mjs';

const result = await compareFigmaToLive('/tmp/figma.png', '/tmp/live.png', {
  threshold: 0.01,
  pixelThreshold: 0.1,
  resize: 'fail',
  output: '/tmp/diff.png',
});

// result.pass, result.mismatchPercent, result.diffPath
```

### runVisualSpec(specPath, options)

Multi-page comparison. Reads a spec file and compares each screen.

```javascript
import { runVisualSpec } from '~/.claude/skills/visual-regression/scripts/figma-diff.mjs';

const results = await runVisualSpec('./visual-spec.json', {
  outputDir: 'artifacts/visual',
  // Optional overrides:
  // threshold: 0.02,
  // screenshots: { 'homepage': { reference: '/tmp/ref.png', live: '/tmp/live.png' } }
});
```

### generateReport(results, outputPath, options)

Writes a visual_report.json from runVisualSpec results.

```javascript
import { generateReport } from '~/.claude/skills/visual-regression/scripts/figma-diff.mjs';

const reportPath = generateReport(results, 'artifacts/visual', {
  specPath: './visual-spec.json',
  suiteName: 'My Suite', // optional override
});
```

### managedBaseline(testId, action, imagePath, options)

Baseline CRUD. Actions: `get`, `set`, `list`.

```javascript
import { managedBaseline } from '~/.claude/skills/visual-regression/scripts/figma-diff.mjs';

managedBaseline('homepage', 'set', '/tmp/live.png', { specPath: './visual-spec.json' });
const path = managedBaseline('homepage', 'get', null, { specPath: './visual-spec.json' });
const all = managedBaseline('', 'list', null, { specPath: './visual-spec.json' });
```

---

## End-to-End Example Workflow

Full workflow using Figma MCP + Playwright MCP + figma-diff:

```
1. SETUP SPEC
   Create visual-spec.json with all screens, Figma references, and thresholds

2. CAPTURE FIGMA REFERENCES
   For each screen in the spec:
     mcp__figma__get_screenshot({ file_key, node_id, format: "png", scale: 2 })
     Save to captures/<screen-name>-figma.png

3. CAPTURE LIVE SCREENSHOTS
   For each screen:
     mcp__playwright__browser_navigate({ url: screen.url })
     mcp__playwright__browser_wait_for({ state: screen.waitFor })
     mcp__playwright__browser_take_screenshot({ savePath: "captures/<name>-live.png" })

4. ADD SCREENSHOT PATHS TO SPEC
   Update each screen's screenshots.reference and screenshots.live fields

5. RUN COMPARISON
   node figma-diff.mjs --spec visual-spec.json --output artifacts/visual --json

6. REVIEW REPORT
   Read artifacts/visual/visual_report.json
   Inspect diff images in artifacts/visual/diffs/

7. FIX AND RE-TEST (if needed)
   Follow the Fix Loop Workflow above

8. APPROVE BASELINES (optional)
   node figma-diff.mjs --baseline set <screen-name> captures/<name>-live.png
```

---

## Tips

1. **Anti-aliasing:** The tool ignores anti-aliasing differences by default (`includeAA: false`). Font rendering between Figma (Skia) and browsers will always differ slightly.

2. **Dynamic content:** Use the `ignore` field in the spec to list CSS selectors of elements to mask before comparing (timestamps, avatars, ads). Alternatively, capture specific elements instead of full pages.

3. **Size mismatches:** In spec mode, the default resize is `pad` (extends the smaller image). For single mode, the default is `fail`. Use `--resize nearest` to resize the live image to match the Figma dimensions.

4. **Scale factor:** Figma MCP `get_screenshot` supports a `scale` parameter. Use `scale: 2` for retina and `scale: 1` for standard. Match this to the browser's deviceScaleFactor.

5. **Element-level comparison:** For best results, compare individual components rather than full pages. This reduces noise from layout shifts and dynamic content.

6. **Path resolution:** Screenshot paths in the spec are resolved relative to the spec file directory. Use relative paths to keep specs portable across machines.
