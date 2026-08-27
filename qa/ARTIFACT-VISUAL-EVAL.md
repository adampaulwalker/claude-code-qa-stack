# Artifact Visual Eval - Reference (`/qa --artifact-visual-eval`)

Detail for the SKILL.md mode section. Compares a GENERATED artifact (doc, deck, report, board pack) against one or more REFERENCE examples ("the filled examples") and loops until a full multi-agent vision round finds nothing new.

## The law

**THE FILLED EXAMPLES / THE IMAGE IS THE SPEC.** When the deliverable must "look like" a reference, the reference's rendered pixels outrank every transcript, measurement doc, contract paraphrase, and prompt derived from them. Every agent in the loop (renderer, vision comparer, fixer, verifier) must have first-hand eyes on the reference imagery - nobody works from prose about a design. When a written contract and the reference image disagree, the image wins and the discrepancy gets flagged.

## Step 1 - Render both sides to page images

No image, no claim. Render EVERY page of the generated artifact AND every page of the reference before any judgment.

**Local files (docx/pptx/xlsx/pdf):**

```bash
soffice --headless --convert-to pdf --outdir "$OUT" "$FILE"
pdftoppm -png -r 150 "$OUT/file.pdf" "$OUT/page"     # page-1.png, page-2.png, ...
```

- LibreOffice renders are INADMISSIBLE for native style chrome (PowerPoint table borders/banding, theme-font spacer rows). For deck style-layer checks, render with the native application (PowerPoint itself, or an exact-fidelity converter) before judging those details.
- 150 dpi for full pages; add 2x-zoom crops (`pdftoppm -r 300 -f N -l N` or crop with ImageMagick) for danger zones: table bottoms, last columns, footnotes, chart labels, whatever a fix claimed to change.

**Google Docs / Slides / Sheets:**

Export server-side via the Drive API - `files.export` with `mimeType=application/pdf` - then `pdftoppm` as above. Never screenshot-scroll the browser editor (pagination, zoom, and lazy rendering make screenshots non-canonical). Pattern:

```python
# Drive API v3, authenticated client
data = drive.files().export(fileId=FILE_ID, mimeType="application/pdf").execute()
open(f"{out}/doc.pdf", "wb").write(data)
# then: pdftoppm -png -r 150 doc.pdf page
```

Commit or save all renders to a run folder (e.g. `qa-runs/<date>-artifact-eval/`) so every downstream agent can Read them.

## Step 2 - Multi-agent vision fan-out

A single pass at pixel comparison is unreliable and drifts to "good enough". The look is multi-agent, not solo:

- Fan out **>=3 independent vision agents** (parallel subagents), assigned so every page pair is compared by at least 2 agents.
- Each agent Reads the generated page image AND the matching reference page image first-hand (never a description of them).
- Each agent returns findings in this schema:

```
page: <N>
element: <what - e.g. "revenue table, last column">
delta: <output-vs-reference difference, precisely located>
severity: CRITICAL | HIGH | MEDIUM | LOW
```

Agent prompt skeleton: "You are comparing a generated page against its reference. Read both images. Report every visual discrepancy - layout, geometry, color, font/weight, chart style, label placement, spacing, missing/extra elements - with page, element, delta, severity. The reference image is the spec. Do not report content-text differences you cannot see rendered."

## Step 3 - Consensus + synthesis

- **CONFIRMED defect = >=2 agents independently flag the same discrepancy.**
- Single-agent findings are "watch" - carry them to the next round; do not fix-churn on them.
- One synthesis pass dedupes all agent outputs into a single ranked list (one comprehensive list, one fix round - not defect-by-defect churn).

## Step 4 - Loop until dry

```
round:
  render both sides -> fan out >=3 vision agents -> synthesize
  if 0 CONFIRMED new defects -> DRY, stop
  else fix all CONFIRMED defects in ONE pass -> next round
```

- Always re-render and re-compare ALL pages each round (fixes cause regressions elsewhere).
- Stop on a clean ROUND, not a "feels low" find-rate.
- "Dry" clears the VISUAL layer only. Data/claims correctness needs its own structural checks (invariant tests over the functions that produce the numbers), plus a correctness reconcile; human eyes remain the release gate.

## Text-only model boundary (hard rule)

Text-only LLM review tools (a second model reviewing via a text API) have **no image capability**. They must NEVER be asked to judge pixels, layouts, colors, or "does this look right".

Correct division of labor:

| Check | Who |
|---|---|
| Pixel/layout/style comparison | Vision agents (this loop) |
| Structural cross-check of extracted text/numbers (totals reconcile, labels match, no sentinel leaks) | A text-only second-model review tool, if available, on EXTRACTED TEXT - otherwise do this pass yourself |
| Producer-function invariants | Property-based/invariant test harness |

Extract text from both artifacts (`pdftotext`, python-pptx/docx, Drive `files.export` as text) and hand THAT to the text reviewer for the structural pass. The two passes are complementary; neither substitutes for the other.
