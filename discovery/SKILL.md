---
name: discovery
description: Universal extraction engine. Extracts 100% of information from any source (code, Figma, specs, APIs, regulations) to create a binding contract before building. Prevents Claude from cutting corners by establishing a complete, traceable source of truth. Optionally compares source vs target for gap analysis.
allowed-tools:
  - Bash
  - Read
  - Write
  - Edit
  - Glob
  - Grep
  - Task
  - TaskCreate
  - TaskUpdate
  - TaskList
  - TaskGet
  - ToolSearch
  - AskUserQuestion
  - Skill
  - WebFetch
  - mcp__figma*
  - mcp__playwright*
  - mcp__playwright-1__*
  - mcp__playwright-2__*
  - mcp__playwright-3__*
  - mcp__playwright-4__*
  - mcp__chrome-devtools*
---

# Discovery

**Extract 100% of information from any source. Create a binding contract. Prevent drift before it starts.**

Claude cuts corners when replicating things. It forms a shallow understanding, starts building, and silently drops details. Discovery solves this by forcing a complete, exhaustive extraction of every element in a source system before any building begins. The output is a **binding contract** - a structured document that downstream skills (`/figma-build`, `/build`, `/documentation`) consume as their source of truth.

Source-agnostic. Works with any source type:

| Source Type | What Gets Extracted |
|---|---|
| Figma designs | Every element, state, token, interaction, annotation |
| Codebase (PHP, Python, etc.) | Fields, endpoints, permissions, validation, DB schema structure |
| API specification | Endpoints, parameters, schemas, auth, error codes |
| PRD / requirements doc | Requirements, acceptance criteria, business rules, user stories |
| Live application (URL) | Pages, forms, fields, actions, states, permissions per role |
| Live PHP application (hybrid crawler) | Pages, forms, fields, actions, states, permissions per role - extracted from rendered DOM + accessibility tree via hybrid crawler |
| AI-driven browser exploration | Dynamic states, polymorphic variants, multi-step flows, validation errors - discovered by LLM agent (Stagehand) |
| Database schema | Tables, columns, types, constraints, relationships (structural only) |
| Trigger / state machine extraction | State transitions, guards, side effects, audit trail from SQL triggers and stored procedures |
| Combinatorial dependency analysis | Business rules, API contracts, role visibility matrix, condition catalog, workflow map - the full possibility space from codebase logic |
| Spec generation (derivative) | JSON Schema, OpenAPI, UI capability matrix - formal specs generated from extracted catalogs |
| BDD scenario generation (derivative) | Gherkin acceptance scenarios from business rules and workflow maps |
| Process mining preparation | Auditable event catalog, XES templates, gap analysis - from trigger and schema data |
| Regulatory / compliance doc | Rules, controls, evidence requirements, audit trail |
| User feedback / tickets | Feature requests, bug reports, workflow descriptions |

**Optional: Comparison mode.** After extraction, discovery can compare the contract against a target system to produce a gap report. This is useful for migrations, audits, and parity checks - but it's not the primary purpose. Extraction is.

### Strategy Composition (Layered Extraction)

For maximum coverage, strategies layer on each other. Each layer catches what the previous layer missed. The contract is the union of all layers.

```
Layer 1: Static analysis (source artifacts - codebase, database schema, Figma, API spec, PRD)
  → Captures: fields, endpoints, types, constraints, permissions, design elements, tokens
  → Misses: dynamic states, runtime behavior, conditional UI

Layer 2: Deterministic browser crawl (Playwright)
  → Captures: rendered UI, form fields, role-based visibility, navigation
  → Misses: states behind multi-step flows, polymorphic variants, error states

Layer 3: AI-driven exploration (Stagehand)
  → Captures: dynamic states, type switching, validation errors, workflow sequences
  → Misses: full combinatorial space, business rule edge cases

Layer 4: Combinatorial dependency analysis (a.k.a. trickle-down)
  → Captures: every conditional branch, every dropdown→field dependency, every role×element combination
  → Misses: runtime-only behavior, data-driven states not visible in code, environment-specific config

Layer 5: Trigger/state machine extraction
  → Captures: backend enforcement rules, audit trail, state transitions, guard conditions
  → Identifies: gaps where triggers are missing (audit blind spots)

Layer 6: Derivative specs (JSON Schema, OpenAPI, BDD, process mining)
  → Formalizes extracted data into machine-readable contracts
  → These ARE the success criteria that downstream /qa and /contract-verify enforce
```

**Not every project needs all 6 layers.** Use the minimum set that achieves the required coverage:

| Project Type | Recommended Layers |
|---|---|
| Figma → code | 1 (Figma extraction with 11 rules + interaction contracts) |
| API spec → implementation | 1 (spec parse) + 6 (OpenAPI diff) |
| Legacy app → modern rebuild | 1 + 2 + 4 + 5 + 6 (full stack) |
| Legacy app → modern rebuild (complex) | All 6 layers |
| Compliance audit | 1 + 5 + 6 (focus on trigger coverage + BDD) |
| Quick feature check | 2 only (browser crawl) |

**The contract is the union of all layers.** When layers disagree, the highest-confidence source wins:
1. `code-level` (Layer 1, 4, 5) - from reading source code directly
2. `cross-verified` (Layer 3 confirming Layer 2) - AI + deterministic agree
3. `browser-only` (Layer 2) - saw it in the DOM but no code reference
4. `ai-explored` (Layer 3) - LLM agent discovered it
5. `inferred` - pattern-based guess (flag for manual review)

## When To Use

**Extraction (primary):**
- Before building anything from a source - extract first, build second
- When you need Claude to replicate something faithfully (design, codebase, spec)
- When prior AI-generated work had drift or missing elements
- When the source is complex enough that Claude would cut corners without a contract
- Before starting a `/figma-build` or `/build` pipeline

**Comparison (optional add-on):**
- Migrating from one system to another and need to know what's missing
- Auditing an implementation against a spec or design
- Before starting build work to understand the full scope of gaps

## When NOT To Use

- Simple "is feature X built?" checks
- Building features - use `/build` (which may invoke discovery itself)
- Writing specs - use `/documentation`
- Testing known criteria - use `/qa`
- Quick prototyping where drift tolerance is high

## Iron Laws

**100% extraction or nothing. Discovery exists to prevent downstream P0 bugs.**

| Excuse | Reality | Correct Action |
|--------|---------|----------------|
| "I extracted the main elements, the rest are minor" | Minor elements become P0 bugs downstream. Discovery exists to prevent this. | 100% extraction. If the source has it, the contract has it. |
| "The source is too complex, I'll approximate" | Approximation is fabrication with a better name. | Extract exactly. Flag unknowns as UNVERIFIED. |
| "I'll refine the contract during build" | Contracts don't get refined during build, they get ignored. Discovery is the only chance. | Seal the contract before build starts. |
| "This field is empty in the source, skip it" | Empty is data. Empty fields stay empty in the contract. | Extract empty fields explicitly. Never omit. |

## Triggers

- "discovery", "discover", "run discovery"
- "extract everything from...", "full extraction"
- "create a contract from...", "contract"
- "what exists in...", "inventory"
- "compare [source] against [target]"
- "/discovery"

## Usage

```
/discovery <source>                                  # Extract only (default)
/discovery <source> --compare <target>               # Extract + compare
/discovery <source> --tier deep                      # Deep: all checks + adversarial
/discovery <source> --tier quick                     # Quick: extract only, minimal audit
/discovery <source> --scope <module>                 # Scoped to one module
/discovery <source> --verify-only                    # Skip extraction, verify existing contract
/discovery <source> --inventory                      # Force full corpus inventory (Layer 3) regardless of size
```

### Examples

```
/discovery figma.com/file/abc123                            # Extract everything from Figma
/discovery src/legacy/admin/contacts.php                    # Extract from legacy codebase
/discovery api-spec.yaml                                    # Extract from API spec
/discovery PRD-001.md                                       # Extract from requirements
/discovery figma.com/file/abc123 --compare https://staging.myapp.com   # Extract + compare
/discovery src/legacy/ --compare src/modern/ --scope companies         # Codebase migration audit
```

---

## Figma Documentation Workflow (8-Step Process)

This workflow is the recommended sequence for Figma design extraction. Follow it exactly.

**Step 1: Map the tree.**
Call `get_metadata` with the file key. Walk every page and top-level frame. Record every component set, variant, and nested instance. If the tree is truncated, recurse into child frames.

**Step 2: Extract leaf components.**
For each leaf component identified in Step 1, run the per-node extraction bundle:
`get_design_context` -> `get_screenshot` -> `get_variable_defs` -> REST `/v1/files/:key/nodes?ids=NODE&depth=2&geometry=paths` -> REST `/v1/images/:key?ids=NODE`

**Step 3: Hydrate every field.**
For each node, capture ALL properties from the field hydration list (layout 22, visual 11, design-system 6, behavioral 7, annotations 3, text 4). Use "N/A" for inapplicable fields, never omit.

**Step 4: Capture design-system bindings.**
Call `get_variable_defs` for the file. Map every variable to its consuming nodes. Call `get_code_connect_map` if Code Connect is configured. Record `pluginData` via `?plugin_data=shared`.

**Step 5: Capture behavioral intent.**
For every interactive element: extract `reactions[]`, `constraints`, `transitionNodeID`, `overflowDirection`, `layoutPositioning`, `componentPropertyDefinitions`. Document click behavior, hover states, scroll behavior, and conditional visibility.

**Step 6: Run adversarial review.**
For every element: document negative constraints (what MUST NOT be present). For every domain term: create semantic definition with exhaustive Includes/Excludes. Classify every gap as Bucket A (extractable) or Bucket B (outside scope) with justification.

**Step 7: Reconcile MCP vs REST.**
Compare MCP output against REST API output for each node. Where they disagree, REST wins. Flag and document every discrepancy.

**Step 8: Produce the contract.**
Generate CONTRACT.md with all 10 required sections. Include machine-readable element schema. Run the Contract Integrity Audit (Phase 1.9). If you have a second-model review tool available, validate via multi-model consensus; otherwise have a fresh agent audit the contract.

### Figma Extraction Prompt

Use this prompt (or an adaptation of it) when extracting from Figma. It encodes the key principles:

```
You are performing a Figma design extraction. Your goal is 100% fidelity - every property, every state, every interaction must be captured.

Rules:
1. Extract EVERYTHING. Lines, dividers, 1% opacity elements - if it's in Figma, it's in the contract.
2. Use BOTH MCP and REST API for every node. MCP gives structure, REST gives exact values. REST wins on conflicts.
3. Capture ALL behavioral properties: reactions[], constraints, transitions, overflow, layoutPositioning, componentPropertyDefinitions.
4. For every interactive element: document what it DOES (click, hover, scroll), not just what it LOOKS like.
5. For every styled element: document what it MUST NOT have (no border, no shadow, no hover state).
6. For every domain term: provide exhaustive enumeration (Includes: [...], Excludes: [...]).
7. For every icon/image: record the Figma node ID and export format. NEVER fabricate assets.
8. Use exact values from the REST API. NEVER approximate, round, or use defaults.
9. When a property is unknown, write "UNKNOWN: [description]" - never guess.
10. The output contract must be self-sufficient. A developer should NEVER need to open Figma.
```

---

## Tiered Approach

| Tier | Phases Run | Extraction Depth | Comparison | When To Use |
|---|---|---|---|---|
| **Quick** | Scope → Extract | Inventory only, minimal audit | No | Initial scoping, "what's roughly in here?" |
| **Standard** | Scope → Extract → Canonicalize → Audit | Full extraction with contract | Optional | Pre-build planning, creating binding contracts |
| **Deep** | All phases | Full extraction + adversarial review | Optional | Critical sources, compliance, final sign-off |

Default to **Standard** unless the user requests otherwise. Escalate to Deep when:
- The source handles sensitive data (financial, PII, compliance)
- Prior extraction on the same source missed items (trust is low)
- The contract will feed a high-stakes build

---

## Core Principle: Extraction Before Everything

The #1 lesson from prior failures: **Claude forms a shallow understanding and starts building.** The result is drift - missing fields, wrong defaults, dropped states, silent failures.

Discovery enforces a hard rule: **nothing proceeds until extraction is complete.** No building happens, no criteria are written, no code is generated until the full inventory of the source is done and audited. This is non-negotiable.

### The Four Layers of Truth (Figma Extraction)

Every Figma extraction must capture information from ALL four layers. Missing any layer produces drift.

| Layer | What It Contains | How To Capture | Maps To |
|-------|-----------------|----------------|---------|
| **1. Visual** | What you SEE - screenshots, rendered appearance | `get_screenshot` (MCP), `/v1/images/:key` (REST) | Design tokens, element specs in CONTRACT.md |
| **2. Structural** | What EXISTS - full node tree with all properties | `get_design_context` (MCP), `/v1/files/:key/nodes` (REST), `reactions[]`, `constraints`, `componentPropertyDefinitions` | Component inventory, field hydration, behavioral bindings |
| **3. Design-System** | What's SHARED - variables, Code Connect, annotations, pluginData | `get_variable_defs` (MCP), `/v1/files/:key/variables/local` (REST), `get_code_connect_map` (MCP), `?plugin_data=shared` | Design tokens section, Code Connect mappings |
| **4. Agent Behavior** | What CLAUDE DOES with the data - SKILL.md rules, CLAUDE.md structure, hooks | This skill file, project CLAUDE.md, validation hooks | Extraction rules, contract structure, QA integration |

**Layer 2 (structural) with behavioral properties is the critical gap.** One prior project captured Layers 1 and 3 well (99% visual accuracy, good token extraction) but Layer 2 was incomplete - `reactions[]`, `constraints`, `componentPropertyDefinitions`, and `overflowDirection` were never queried. This caused 40% of the 69 feedback items.

**Layer 4 (agent behavior) ensures the extracted data flows correctly** into CLAUDE.md, downstream skills, and validation gates. Without Layer 4, the contract may be complete but the build process doesn't enforce it.

### The 90/10 Rule (from Figma experience)

| Category | % of Drift | Solution |
|----------|-----------|----------|
| **Extraction-fixable** | ~90% | Rigorous extraction that captures EVERYTHING |
| **Silent gaps** | ~10% | Pre-flight identification + platform-specific checklists |

Most drift isn't caused by context window limits or tool failures. It's caused by allowing Claude to filter, assume, or approximate instead of extracting exhaustively.

---

## The Pipeline

```
EXTRACTION MODE (default):

Phase -1: SCOPE ─────────── define boundaries, access
  └── Output: Scope Document

Phase 0: EXTRACT ──────── exhaustive inventory of source (BLOCKING)
  └── Output: Raw Inventory ── HARD GATE: nothing proceeds until complete

Phase 1: CANONICALIZE ── semantic disambiguation + canonical IDs
  └── Output: Canonical Feature List (CFL)

Phase 1.5: AUDIT ──────── verify extraction completeness
  └── Output: Audit Result ── HARD GATE: contract not valid until audit passes

Phase 1.75: API VERIFY ── resolve approximate values via REST API [Figma only]
  └── Output: Updated contract values (zero TODOs, zero approximates)

Phase 1.85: MODEL AUDIT ── independent multi-model audit [Deep/high-stakes]
  └── Output: Cross-model validation, P0-P3 findings

Phase 1.9: INTEGRITY ──── Contract Integrity Loop (blocking gate) [Standard + Deep]
  └── Output: PASS verdict ── HARD GATE: 0 missing, 0 fabricated, provenance < 5%
  └── Recursive: Fingerprint → Check → Fix → Re-check → until PASS

Phase 2: CONTRACT ─────── produce binding contract for downstream skills
  └── Output: Discovery Contract (final deliverable)


COMPARISON MODE (optional, append --compare <target>):

Phase 3: TARGET EXTRACT ── extract target system (same as Phase 0)
Phase 4: MAP ──────────── 1:1 mapping + gap identification
Phase 5: VERIFY ────────── multi-dimensional verification [Standard + Deep]
Phase 6: ADVERSARIAL ──── independent review [Deep tier only]
Phase 7: TRIAGE ────────── prioritize for action

  └── Output: Discovery Report with Gap Matrix
```

### Parallelization Rules

| Action | Safe to parallelize? |
|---|---|
| Phase 0 extraction agents (different areas of same source) | YES |
| Phase 0 across different modules | YES |
| Phase 1 within a module | NO - needs all Phase 0 data |
| Phase 3 (target extraction) alongside Phase 0 (source) | YES - independent |
| Comparison phases within a module | NO - strictly sequential |

**Critical rule:** Extraction agents are NOT background tasks that run alongside later phases. They are the foundation. Nothing proceeds until they complete.

---

## Phase -1: SCOPE

Define boundaries before any extraction begins.

### Required Inputs

1. **Source definition** - what are we extracting from? (file paths, URLs, Figma links)
2. **Module boundaries** - what's in scope, what's excluded
3. **Credentials & access** - Figma tokens, test accounts, API keys
4. **Tier selection** - Quick, Standard, or Deep
5. **Downstream intent** - what skill will consume this contract? (`/figma-build`, `/build`, `/documentation`)

For comparison mode, also:
6. **Target definition** - what are we comparing against?
7. **Data fixtures** - test records for verification
8. **Source of truth hierarchy** - when sources disagree, which wins?

### Prerequisites (Figma Sources)

These are HARD STOPS. If any prerequisite fails, extraction CANNOT proceed. Do not attempt to work around them.

| Prerequisite | How to Verify | If Missing |
|-------------|---------------|------------|
| **Figma MCP connectivity** | `ToolSearch: "+figma"` returns tools; call `get_metadata` on target file | STOP. Configure Figma MCP at `mcp.figma.com/mcp` in `.mcp.json`. Cannot extract without MCP. |
| **Figma REST API token** | `curl -s -H "X-Figma-Token: $TOKEN" https://api.figma.com/v1/me` returns user info | STOP. Generate token at Figma > Settings > Account > Personal Access Tokens. Cannot verify properties without REST API. |
| **Token freshness** | Token returns valid response (not 403/401). Test with actual file access, not just `/me`. | STOP. Token may be expired or revoked. Generate new token before proceeding. |
| **Code Connect (optional)** | `npm list @figma/code-connect` in target project | WARN. Extraction proceeds but component-to-code mapping will be manual. Requires Org/Enterprise plan + Dev/Full seat. |

**Why these are hard stops:** In a prior project, the Figma MCP tools failed to load mid-session and the REST token expired. The extraction fell back to screenshot interpretation, producing a contract that was 99% visually accurate but 0% behaviorally complete. The resulting 69 feedback items cost more to fix than the original extraction.

### Access Verification

Before Phase 0, confirm:
```
□ Can read all source files/URLs
□ Figma MCP tools are loaded and responsive (if Figma source) - HARD STOP
□ Figma REST API token is valid and returns data for target file (if Figma source) - HARD STOP
□ Figma token is not near expiry (if Figma source) - test with a live API call (Lesson 17)
□ API endpoints are reachable (if API source)
□ Can log into app with test credentials (if live app source)
```

If any HARD STOP check fails, **stop and resolve before Phase 0**. Do not proceed with degraded extraction.

### Scope Document Output

Write to `{output_dir}/scope.md`:
```markdown
## Scope
- Source: {type + location}
- Module: {name or "all"}
- Tier: {Quick | Standard | Deep}
- Downstream: {/figma-build | /build | /documentation | standalone}
- Credentials: {roles available}
- Exclusions: {what's explicitly out of scope}
- Date: {YYYY-MM-DD}
```

---

## Phase 0: EXTRACT

The goal is a **complete, raw inventory** of every item in the source. Not a comparison, not a summary - everything that exists.

### Step 0.1: Identify Source Type

Determine what kind of source you're working with and select the appropriate extraction strategy:

| Source Type | Extraction Strategy | Key Artifacts |
|---|---|---|
| **Figma / Design File** | 11 Extraction Rules + REST API | Elements, states, tokens, interactions, annotations |
| **Codebase** | Parse source files directly | Fields, endpoints, permissions, triggers, validation, DB schema |
| **Codebase (deep)** | Combinatorial dependency analysis | Business rules, API contracts, role visibility matrix, condition catalog, workflow map |
| **API Specification** | Parse spec document | Endpoints, parameters, schemas, auth, error codes |
| **PRD / Requirements Doc** | Structured requirement extraction | Requirements, acceptance criteria, user stories, business rules |
| **Live Application (URL)** | Browser crawl via Playwright | Pages, forms, fields, actions, states, permissions |
| **Live Application (AI)** | LLM-driven browser agent (Stagehand) | Dynamic states, polymorphic variants, validation errors, multi-step flows |
| **Live PHP Application (Hybrid Crawler)** | DOM + a11y tree extraction via hybrid crawler | Pages, forms, fields, actions, states, permissions per role |
| **Database Schema** | Parse DDL/migrations/triggers | Tables, columns, types, constraints, relationships |
| **Database Triggers** | State machine extraction from SQL | State transitions, guards, side effects, audit gaps |
| **Regulatory / Compliance Doc** | Rule extraction with evidence mapping | Rules, controls, evidence requirements |
| **Derivative: Specs** (Phase 2+) | Generate from extracted catalogs | JSON Schema, OpenAPI, UI capability matrix |
| **Derivative: BDD** (Phase 2+) | Generate from business rules + workflows | Gherkin feature files with acceptance scenarios |
| **Derivative: Process Mining** (Phase 2+) | Catalog from triggers + schema | Event catalog, XES template, readiness report |

### Step 0.2: Source Extraction

Launch extraction agents appropriate to the source type. **All agents must complete before proceeding.**

---

#### For Figma Sources

**MANDATORY: Component-Sized Extraction with Dual MCP + REST Output.**

Do NOT extract entire frames as monolithic blocks. Instead:
1. **Map the tree first** using `get_metadata` (MCP) to get the full component hierarchy
2. **Extract leaf components individually** - each component gets its own per-node extraction bundle
3. **Both MCP AND REST API outputs are required** for every node - MCP gives fast structural overview, REST gives exact property values. Neither alone is sufficient.
4. **Reconcile differences** - when MCP and REST disagree, REST wins (it's the authoritative source)

**Use the Figma REST API over the MCP when possible.** The REST API provides more raw data, has no plan-tier call limits, and gives full access to the document tree.

| | REST API | MCP |
|--|----------|-----|
| **Data depth** | Full raw node tree with every property | Pre-processed CSS-like specs |
| **Rate limits** | 30 req/min per token (manageable with batching) | Plan-tier call limits (can be very low) |
| **Variables** | Full access via `/v1/files/:key/variables/local` | `get_variable_defs` (same data, extra abstraction) |
| **Image export** | `/v1/images/:key` at any scale/format | `get_screenshot` (limited) |

**Setup:** Generate a Personal Access Token from `Figma > Settings > Account > Personal Access Tokens`.

**Key endpoints:**
- `GET /v1/files/:key?depth=N` - File tree structure
- `GET /v1/files/:key/nodes?ids=X,Y,Z` - Full node properties
- `GET /v1/files/:key/styles` - All published styles
- `GET /v1/files/:key/variables/local` - All local variables
- `GET /v1/images/:key?ids=X,Y,Z&format=svg` - Export node images

**Efficient extraction pattern:**
1. Get full file tree at depth 2-3 in ONE call (save locally as JSON)
2. Parse the JSON locally to identify all frames and sections
3. Batch node ID requests (up to 50 IDs per call) for detailed properties
4. Space calls to respect 30 req/min rate limit

**REST API verification queries (run AFTER MCP extraction, before contract):**

The MCP gives you a fast first pass but often returns approximate or missing values. After Phase 0 extraction via MCP, use targeted REST API queries to verify and fill gaps:

```bash
# Pattern: query specific nodes at depth 6-8 with Python inline parser
curl -s -H "X-Figma-Token: $TOKEN" \
  "https://api.figma.com/v1/files/$KEY/nodes?ids=$NODE_IDS&depth=8" \
| python3 -c "
import json, sys
data = json.load(sys.stdin)
# Parse and extract specific properties
"
```

**What the REST API catches that MCP misses:**

**Visual Properties (MCP returns approximate values):**

| Gap Type | MCP Behavior | REST API Fix |
|----------|-------------|-------------|
| Line heights | Returns "normal" | Returns computed `lineHeightPx` (e.g., 14.52px for 12px Inter) |
| Flag/icon sizes | May report wrong scale | Returns exact `absoluteBoundingBox` width/height |
| Column positions | Approximate or missing | Returns exact x positions from text node bounds |
| Overlay fills | Describes as "semi-transparent" | Returns exact fill colors with opacity per layer |
| Divider positions | Often skipped | Returns all LINE/VECTOR nodes with exact coordinates |
| Multi-fill elements | Reports single color | Returns full fills array (bottom-to-top stacking order) |
| Font weights | Sometimes inaccurate | Returns exact `fontWeight` from style object |
| Blur values | Generic "blur" | Returns exact `BACKGROUND_BLUR` radius value |
| Corner radii | Single `border-radius` | Returns per-corner values (`rectangleCornerRadii` array) |
| Stroke alignment | Often omitted | Returns `strokeAlign` (INSIDE/OUTSIDE/CENTER) and `strokeDashes` |
| Auto-layout | Partially captured | Returns `layoutMode`, `itemSpacing`, `paddingLeft/Right/Top/Bottom`, `primaryAxisAlignItems` |
| Text overflow | Not captured | Returns `textAutoResize`, `textTruncation`, paragraph spacing, mixed-style ranges (`styleOverrideTable`) |

**Behavioral Properties (MCP does NOT capture these - REST API is the ONLY source):**

| Gap Type | MCP Behavior | REST API Fix |
|----------|-------------|-------------|
| Reactions/interactions | Not captured | Returns `reactions[]` with trigger type, action type, transition details |
| Constraints | Not captured | Returns `constraints.horizontal` and `constraints.vertical` (LEFT, RIGHT, CENTER, LEFT_RIGHT, SCALE) |
| Transitions | Not captured | Returns `transitionNodeID`, `transitionDuration`, `transitionEasing` |
| Overflow direction | Not captured | Returns `overflowDirection` (NONE, HORIZONTAL_SCROLLING, VERTICAL_SCROLLING, HORIZONTAL_AND_VERTICAL_SCROLLING) |
| Component property defs | Partial | Returns full `componentPropertyDefinitions` with types, defaults, variant options |
| Layout positioning | Not captured | Returns `layoutPositioning` (AUTO vs ABSOLUTE) - determines auto-layout participation |
| Plugin data | Not captured | Returns `pluginData` via `?plugin_data=shared` - contains developer annotations |

**These behavioral properties are the #1 source of design drift.** In a prior project, 40% of the 69 stakeholder feedback items traced to behavioral information that existed in Figma but was never extracted because the MCP doesn't return it and the REST API queries were scoped too narrowly (visual-only).

**Key technique: frame-relative coordinates.**
The API returns `absoluteBoundingBox` (global canvas position). Convert to frame-relative by subtracting the frame's own x/y:
```python
frame_x = frame_ab.get('x', 0)
rel_x = node_ab.get('x', 0) - frame_x  # position within the frame
```

##### The 11 Figma Extraction Rules

These rules prevent 90% of drift. They are non-negotiable when extracting from Figma.

| # | Rule | Description |
|---|------|-------------|
| 1 | **Extract Everything** | Lines, dividers, low-opacity elements - if visible, extract it. DO NOT filter anything as "decorative" or "unimportant." |
| 2 | **Capture All Layers** | Every layer in visual stacking order with opacity and blend mode |
| 3 | **Container + Content** | Extract BOTH outer and inner dimensions. Formula: innerSize = outerSize - (padding x 2) |
| 4 | **Preserve Formulas** | Keep calc() expressions exactly as-is. DO NOT convert center-offset to absolute pixels |
| 5 | **Full Traceability** | Every value needs a Figma node ID and property path |
| 6 | **No Assumptions** | Write "UNKNOWN: [what]", never guess. DO NOT use defaults or approximate |
| 7 | **Flag Platform Gaps** | Still extract the value, add "PLATFORM_GAP: [description]" |
| 8 | **Capture State Variants** | Extract ALL states: default, hover, pressed, disabled, focus, loading |
| 9 | **Semantic Intent** | Mark what element IS (button, heading, input), not just appearance. Include accessibility labels |
| 10 | **Responsive Behavior** | Document sizing (fixed/fill/hug), constraints, breakpoints |
| 11 | **Unit Precision** | Full precision from Figma (149.5, not 150). Preserve percentages. Document rounding policy |

##### Explicit Field Hydration List

For every Figma node extracted, capture ALL properties in these categories. Do not skip any category. If a property is not applicable, write "N/A" - never omit silently.

**Layout Properties (22):**
`x`, `y`, `width`, `height`, `absoluteBoundingBox`, `relativeTransform`, `layoutMode` (NONE/HORIZONTAL/VERTICAL), `layoutWrap` (NO_WRAP/WRAP), `primaryAxisSizingMode`, `counterAxisSizingMode`, `primaryAxisAlignItems`, `counterAxisAlignItems`, `paddingLeft`, `paddingRight`, `paddingTop`, `paddingBottom`, `itemSpacing`, `counterAxisSpacing`, `layoutGrow`, `layoutAlign`, `minWidth/maxWidth`, `minHeight/maxHeight`

**Visual Properties (11):**
`fills[]` (full array, bottom-to-top stacking), `strokes[]`, `strokeWeight`, `strokeAlign` (INSIDE/OUTSIDE/CENTER), `strokeDashes`, `effects[]` (shadows, blurs), `opacity`, `blendMode`, `cornerRadius`, `rectangleCornerRadii[]` (per-corner), `clipsContent`

**Design-System Properties (6):**
`styles` (references to shared styles), `componentId`, `componentSetId`, `componentProperties`, `componentPropertyDefinitions`, `boundVariables` (design token bindings)

**Behavioral Properties (7) - THE CRITICAL GAP:**
`reactions[]` (each entry contains trigger.type + action.type + action.navigation/transitionNodeID + transition details), `transitionDuration` (from reactions[].action), `transitionEasing` (from reactions[].action), `constraints` (horizontal + vertical), `overflowDirection`, `layoutPositioning` (AUTO/ABSOLUTE), `componentPropertyDefinitions` (cross-listed with Design-System; counted once in the 53-property total)

**Annotation Properties (3):**
`name`, `annotations[]` (developer handoff notes), `pluginData` (via `?plugin_data=shared` query parameter)

**Text Properties (4):**
`textAutoResize` (NONE/WIDTH_AND_HEIGHT/HEIGHT/TRUNCATE), `openTypeFeatures`, `textCase` (ORIGINAL/UPPER/LOWER/TITLE), `listSpacing`

##### Table Extraction Checklist

Tables are the #1 source of extraction gaps. Every table in the Figma design MUST be verified against this checklist:

```
□ 1. Header row: font, weight, size, color, background, padding, border-bottom
□ 2. Column widths: exact px from divider-to-divider (not text bounding box)
□ 3. Sort indicators: icon type, position, active/inactive states, click behavior
□ 4. Cell padding: top, right, bottom, left for both header and body cells
□ 5. Grid lines: horizontal rules, vertical dividers, color, weight, style
□ 6. Alternate row styling: odd/even background colors (or "none" if not present)
□ 7. Frozen/sticky headers: scroll behavior, shadow on scroll, z-index
□ 8. Cell text overflow: truncation with ellipsis, tooltip on hover, wrap behavior
□ 9. Column resize handles: if present, cursor style, min/max widths
□ 10. Empty state: what renders when table has no data
```

**Why this matters:** In a prior project, table grid lines, sticky headers, and cell text overflow were all missed because the extraction treated tables as flat containers instead of structured data components.

##### Composite Component Traversal

When a Figma component contains nested child components (e.g., a table row containing badge components, a card containing button components), the extraction MUST recursively descend into each child:

1. **Identify composite components** - any component that contains instances of other components
2. **Extract the parent** with its layout properties (spacing, padding, alignment)
3. **For each child component instance:**
   - Extract the child's own properties using the same per-node bundle
   - Record which variant of the child is used in this context
   - Document any property overrides applied at the instance level
4. **Map parent-child relationships** in the contract (which children appear in which parent, in what order)

**Per-node extraction bundle** (run for EVERY node, including nested children):
```
Step 1: get_design_context(nodeId) → structural overview
Step 2: get_screenshot(nodeId) → visual reference
Step 3: get_variable_defs() → design token bindings for this node
Step 4: REST /v1/files/:key/nodes?ids=nodeId&depth=2&geometry=paths → full property tree
Step 5: REST /v1/images/:key?ids=nodeId&format=svg → vector export (if applicable)
```

**get_metadata recursion for large frames:** When `get_metadata` returns a truncated tree (common for frames with 100+ children), recurse:
1. Call `get_metadata` on the parent frame
2. Identify all child node IDs from the truncated response
3. Batch-request child nodes via REST API (up to 50 IDs per call)
4. For any children that are themselves containers with children, recurse again
5. Continue until all leaf nodes are captured

##### Figma Extraction Agents

Launch parallel agents:

```
Agent 1: Component inventory - every component and variant
  Extract: component name, all properties and types, variant combinations,
           states (default, hover, focus, active, disabled, error, loading, empty),
           slot/placeholder content, responsive breakpoints

Agent 2: Page/frame inventory - every frame in the file
  Extract: frame name, all child elements with types (button, input, text,
           image, icon, container), layout structure, annotations/developer notes,
           handoff specifications (spacing, sizing)

Agent 3: Interaction inventory - every prototype connection
  Extract: trigger element → action type → destination frame, animation type,
           conditional logic, overlay/modal behavior, scroll interactions,
           state changes on interaction

Agent 4: Design tokens - colors, typography, spacing, effects
  Extract: token name, value, usage context, component bindings

Agent 5: Behavioral extraction - every interactive element's full behavior
  Extract per element:
  - VARIANTS: all variant property values from componentPropertyDefinitions
  - REACTIONS: every reactions[] entry with trigger type, action type, transition
  - CONSTRAINTS: horizontal + vertical constraint mode
  - NEGATIVE CONSTRAINTS: for every styled element, document what MUST NOT be
    present (no border, no shadow, no hover state, no wrapper element)
  - OVERFLOW: overflowDirection for every container
  - CONDITIONAL VISIBILITY: elements that show/hide based on variant or interaction state
  - DATA BINDING: what data populates this element (static text, dynamic value, computed)

  This agent prevents the #1 drift source: behavioral intent missing from extraction.
  In one real project, 40% of design drift was caused by missing behavioral information
  that Agent 5 would have captured.
```

##### Code Connect Integration

Code Connect bridges Figma components to codebase implementations. When available, it provides authoritative component-to-code mappings.

**Prerequisites:**
- Organization or Enterprise Figma plan
- Dev or Full seat license
- `npm install @figma/code-connect` in the target project

**When to use:** If the target codebase already has Code Connect configured, use `get_code_connect_map` (MCP) to retrieve component-to-code mappings. This provides:
- Exact property mapping: `figma.boolean()`, `figma.enum()`, `figma.instance()`, `figma.string()`
- Children mapping: `figma.children()`, `figma.slot()`
- Nested props: `figma.nestedProps()`
- Text extraction: `figma.textContent()`
- Class mapping: `figma.className()`
- Variant restrictions: `variant: { Type: 'Primary' }`

**How to integrate with extraction:**
1. Call `get_code_connect_map` during Agent 1 (component inventory)
2. For each component with a Code Connect mapping, record the mapping in the contract
3. Use the mapping to validate that extracted properties match the codebase expectations
4. Flag any components WITHOUT Code Connect mappings as requiring manual verification

**If Code Connect is not available:** Document this in the contract as a gap. The extraction proceeds without it, but component-to-code traceability will rely on manual mapping.

##### Design Rules Bootstrap

At the start of Figma extraction (before Agents 1-5 run), bootstrap design system rules:

```
Step 1: Call create_design_system_rules (MCP) with the file key
        This auto-generates rules from the file's design system (colors, typography, spacing)
Step 2: Store the generated rules alongside the contract
Step 3: Use the rules as a validation checklist during extraction
        (every extracted token should match a generated rule)
Step 4: Flag any extracted values that don't match any rule as potential detached styles
```

This step catches inconsistent token usage early and ensures the extraction captures the file's actual design system, not individual hardcoded values.

##### Figma Element Output Format

For each element, extract:

```json
{
  "node_id": "1285:862",
  "type": "container",
  "name": "begin_button",
  "semantic_role": "button",
  "interaction": "clickable",
  "accessibility_label": "Begin session",
  "states": {
    "default": {
      "background": { "type": "gradient", "gradient": "linear-gradient(135deg, #3A3A3A 0%, #1A1A1A 100%)" },
      "border": { "width": 1, "color": "rgba(255,255,255,0.1)" },
      "effects": [
        { "type": "innerShadow", "color": "rgba(0,0,0,0.25)", "offset": {"x": 0, "y": 2}, "blur": 4,
          "platform_gap": "Flutter/RN cannot render inner shadows natively" }
      ]
    },
    "hover": { "background": { "type": "gradient", "gradient": "linear-gradient(135deg, #4A4A4A 0%, #2A2A2A 100%)" } },
    "pressed": { "background": { "type": "gradient", "gradient": "linear-gradient(135deg, #2A2A2A 0%, #1A1A1A 100%)" }, "transform": {"scale": 0.98} }
  },
  "properties": {
    "outer_dimensions": {"width": 50, "height": 50},
    "inner_dimensions": {"width": 34, "height": 34},
    "padding": 8,
    "border_radius": 25
  },
  "sizing": { "width": "fixed", "height": "fixed" }
}
```

For text elements, also extract:
```json
{
  "typography": {
    "font_family": "Gilroy",
    "font_weight": 400,
    "font_size": 18,
    "line_height": { "value": 25.2, "unit": "px", "as_multiplier": 1.4 },
    "letter_spacing": { "value": 0, "unit": "px", "as_percentage": "0%" },
    "text_align": "center",
    "vertical_align": "top",
    "text_decoration": "none",
    "text_transform": "none"
  }
}
```

For vector elements, also extract:
```json
{
  "stroke": { "color": "#FFFFFF", "width": 2, "align": "center", "cap": "round", "join": "round" },
  "fill": { "color": "#FFFFFF", "rule": "evenodd" }
}
```

##### Common Figma Extraction Mistakes

| Mistake | Why It Happens | Correct Approach |
|---------|----------------|------------------|
| Skipping lines/dividers | Seems decorative | Extract as `type: "line"` with exact dimensions |
| Missing gradient overlays | Only extracted top layer | List ALL fills in stacking order |
| Wrong container size | Used content size | Extract BOTH outer and inner dimensions |
| Hardcoded positions | Converted calc() to pixels | Keep formulas as-is with offset values |
| Missing low-opacity elements | Assumed invisible | Extract everything >= 1% opacity |
| Assumed font weights | "Looks bold" | Extract exact weight from Figma (400, 500, 600) |
| Missing hover states | Only extracted default | Check for component variants |
| No semantic roles | Only visual properties | Mark what element IS (button, heading) |

##### Figma Silent Gaps

These are cases where Claude will write code that compiles but doesn't match Figma. No error, no warning:

| Gap | What Happens | Platform |
|-----|--------------|----------|
| **Font files** | MCP returns font names, not files. Code falls back silently | All |
| **Inner shadows** | No native support. Claude skips or uses workaround | All |
| **Text rendering** | Line height, kerning, baseline differ | All |
| **Vector strokes** | Stroke alignment (inside/outside) not supported | All |
| **Blend modes** | Requires special handling, often skipped | Flutter, RN |
| **Backdrop blur** | Limited support, may not match radius | RN, SwiftUI |
| **Auto-layout** | "Hug content", constraints don't map 1:1 | All |
| **Masking/clipping** | Complex masks may not translate | All |

These cannot be fixed by extraction rules alone. They require:
1. Pre-flight identification (know what Figma specifies that platform can't do)
2. Explicit documentation (PLATFORM_GAP tracking in the contract)
3. Human decision (accept difference, workaround, or redesign)

##### Figma Extraction Verification

After extraction, answer:
1. **Element count**: How many total elements extracted? Does it match Figma's node count?
2. **Skipped elements**: Did you skip anything? If yes, why?
3. **Unknown values**: Any UNKNOWN entries? List them.
4. **Platform gaps**: Any PLATFORM_GAP items? List them.
5. **State variants**: All states captured for interactive elements?
6. **Semantic roles**: All elements have semantic_role?
7. **Completeness**: Anything in Figma you couldn't fully capture?
8. **Behavioral bindings**: Every interactive element has click action, hover state, and data binding documented?
9. **Negative constraints**: Every styled element has explicit "MUST NOT" list?
10. **Asset registry**: Every icon/illustration has Figma node ID and export format?

##### Visual Comparison Step

After extraction is complete, perform a visual comparison to catch any drift between the extracted contract and the actual Figma design:

1. **Capture Figma screenshots** via `get_screenshot` (MCP) or `/v1/images/:key` (REST API) for every screen/frame extracted
2. **Store screenshots** alongside the contract in `discovery/screenshots/`
3. **Cross-reference** each screenshot against the extracted element specifications
4. **Flag discrepancies** where visual inspection suggests the extraction missed an element, color, or layout detail
5. **Document** any discrepancies as Bucket A gaps (return to extraction) or Bucket B (design limitation)

This is a manual verification step during extraction. The automated pixel-diff comparison is handled by `/qa --mode design-fidelity` during the build phase.

##### Figma File Quality Checklist

Before deep extraction, assess the Figma file's structural quality. Poor file quality increases extraction errors and produces unreliable contracts.

```
□ Auto-layout used consistently (vs absolute positioning)
□ Design tokens named and organized (not hardcoded hex values)
□ Components used consistently (not detached instances)
□ No detached styles (all colors/typography reference shared styles)
□ Variants organized in component sets (not duplicated components)
□ Frames named meaningfully (not "Frame 1", "Group 2")
□ Annotations/developer notes present for interactive elements
□ Prototype connections exist for key user flows
```

**If the file fails 3+ checks:** Flag to the user before proceeding. The extraction will be less reliable, and the contract should be marked with `file_quality: low` to signal downstream skills that extra verification is needed.

**Recommendation to client/designer:** Use Figma's built-in "Design quality" checks and the `create_design_system_rules` MCP tool to establish bootstrapped rules before extraction begins.

##### Figma Drift Taxonomy

Track drift causes to improve future extractions:

| Category | Example | Which Rule Prevents It |
|----------|---------|----------------------|
| **Filtered** | Skipped "decorative" line | Rule 1: Extract everything |
| **Layering** | Missed gradient overlay | Rule 2: All layers |
| **Sizing** | Container vs content confusion | Rule 3: Both dimensions |
| **Formula** | Converted calc() to pixels | Rule 4: Preserve formulas |
| **Assumption** | Guessed missing value | Rule 6: Write UNKNOWN |
| **State** | Missing hover style | Rule 8: All states |
| **Semantic** | No button role | Rule 9: Semantic intent |
| **Platform** | Inner shadow skipped | Rule 7 + pre-flight |
| **Text** | Wrong line height | Rule 11 + text details |
| **Vector** | Wrong stroke align | Rule 11 + vector details |

---

#### For Codebase Sources

Launch parallel agents per source area:

```
Agent 1: Form fields - every input, select, checkbox, radio, toggle, file upload
  Extract: field name, type, label, required?, default value, validation rules,
           conditional visibility, permission gate, section/grouping,
           create-vs-edit behavior differences

Agent 2: List/table columns - every column definition
  Extract: column key, header label, sortable?, filterable?, permission gate,
           hidden-by-default?, renderer type, data source, export inclusion

Agent 3: Detail view - tabs, sections, actions, display fields
  Extract: tab name, permission gate, content type (real data vs placeholder),
           action buttons with handlers (real vs no-op), display fields,
           conditional visibility, lazy-loading behavior

Agent 4: API endpoints - every route, parameter, response field
  Extract: method, path, parameters, request body fields, response fields,
           auth requirements, error handling, field transforms (renames,
           inversions, default values applied during transform)

Agent 5: Database/triggers - schema, audit columns, constraints
  Extract: table, column, type, nullable?, default, trigger conditions,
           audit fields, stored procedures, computed columns

Agent 6: Permissions - every access control check
  Extract: permission key, check type (field, tab, action, CRUD),
           module, visibility vs editability, role requirements
```

---

#### For API Specification Sources

```
Agent 1: Endpoint inventory
  Extract: path, method, parameters (path, query, header, body),
           request schema with all fields, response schema with all fields,
           auth requirements, rate limits, deprecation status,
           error response schemas

Agent 2: Schema inventory
  Extract: model name, all fields with types, required/optional,
           relationships (refs), validation constraints, enums with values,
           discriminated unions, nullable fields

Cross-reference: If the API is live, make sample requests to verify
spec matches reality. Flag discrepancies as SPEC-DRIFT.
```

---

#### For PRD / Requirements Doc Sources

```
Agent 1: Requirement extraction
  Extract: Every SHALL/MUST/SHOULD/WILL statement, acceptance criteria,
           user stories, business rules, constraints, assumptions

Agent 2: Data model extraction
  Extract: Entities mentioned, fields per entity, relationships,
           validation rules described in prose, data types implied

Agent 3: Workflow extraction
  Extract: User flows described, state transitions, conditional paths,
           error scenarios, edge cases mentioned

PARSING RULES:
- "SHALL" and "MUST" = mandatory requirement → CFL entry
- "SHOULD" = important but not blocking → CFL entry with note
- "MAY" = optional → CFL entry with note "optional per spec"
- If ambiguous, flag with confidence: low and include original text
```

---

#### For Live Application Sources (URL)

```
Agent 1: Page crawl - navigate every route
  Extract: URL, page title, visible elements (a11y snapshot),
           forms with all fields, buttons, links, navigation structure,
           loading states, empty states, error states

Agent 2: Form field extraction - interact with every form
  Extract: field name, type, label, required marker, placeholder,
           options (for selects/dropdowns), validation messages,
           default values, conditional fields

Agent 3: Role-based crawl - repeat Agent 1+2 with different credentials
  Extract: per-role diff (what's visible, editable, hidden, disabled)

NOTE: Browser-only extraction is less complete than code-level.
Flag ALL items with confidence: browser-only.
```

---

#### For Live PHP Applications (Hybrid Crawler)

```
Agent 1: Authenticated page crawl - navigate every route per role
  Extract: URL, page title, rendered DOM elements, accessibility tree,
           forms with all fields, buttons, links, navigation structure,
           loading states, empty states, error states
  Method: Chrome DevTools MCP or Playwright with session cookies

Agent 2: Form field extraction - interact with every form
  Extract: field name, type, label, required marker, placeholder,
           options (for selects/dropdowns), validation messages,
           default values, conditional fields, server-side validation errors
  Method: Submit forms with invalid data to trigger server validation

Agent 3: Role-based diff - repeat Agent 1+2 per role (admin, user, guest)
  Extract: per-role diff (what's visible, editable, hidden, disabled),
           menu items, permission-gated actions, role-specific workflows

Agent 4: PHP source correlation (optional, if codebase available)
  Extract: Controller-to-route mapping, Blade template field names,
           validation rules from FormRequest classes, DB column types
  Method: Cross-reference DOM extraction with PHP source for confidence upgrade

NOTE: Hybrid approach combines browser extraction with optional source analysis.
Items verified against source code get confidence: code-level.
Items from DOM-only get confidence: browser-only.
```

---

#### For Regulatory / Compliance Sources

```
Agent 1: Rule extraction
  Extract: Rule ID (section number), rule text, applicability conditions,
           evidence requirements, penalties for non-compliance

Agent 2: Control mapping
  Extract: System behavior satisfying each rule, evidence artifacts,
           frequency of required checks (one-time, periodic, continuous)
```

---

#### For AI-Driven Browser Exploration (Stagehand / LLM Agent)

Use when the deterministic crawler (Playwright) has already run but missed dynamic states - polymorphic type variants, multi-step flows, validation error states, role-dependent UI variations. The LLM agent explores the app like a human tester, discovering states the crawl-by-route approach can't reach.

**When to use:** After a Playwright crawl shows < 80% coverage, or when the source app has:
- Polymorphic entities (e.g., a "contacts" table that renders differently for 5 types)
- Multi-step workflows where step N depends on step N-1 state
- AG Grid or framework-level barriers that block direct DOM extraction
- Form states that only appear after specific sequences (create → validation error → fix → save)

**Tool:** `@browserbasehq/stagehand` v3 (or equivalent LLM-driven browser agent)

**Configuration:**
- `env: "LOCAL"` (no cloud subscription needed)
- `modelProvider: "anthropic"` with Opus or Sonnet model
- Reuse existing auth module from Playwright crawler

```
Agent 1: Module exploration - per module, AI-navigated
  For each module:
  1. Navigate to list page, use observe() to understand available actions
  2. Attempt add form - use extract() with Zod schema to capture all fields
  3. If add form reachable: try type switching (polymorphic variants), validation errors (submit empty)
  4. Attempt edit form via direct URL probing (try IDs 1,2,3,5,10 if list navigation blocked)
  5. Capture every unique state as screenshot + field inventory
  Extract: fields_visible, fields_hidden, validation_errors, polymorphic_variants, workflow_states

Agent 2: Delta analysis - compare Stagehand discoveries against existing inventory
  Extract: new states not in source-inventory, confirmed states, unreachable states
  Method: Cross-reference by module + field name against source-inventory.json (or project equivalent)
```

**Output per module:**
```json
{
  "module": "MODULE_CODE",
  "states_discovered": [
    {
      "state_id": "MODULE-STATE-001",
      "description": "Description of state",
      "url": "/path",
      "fields_visible": [],
      "fields_hidden": [],
      "validation_errors": [],
      "screenshot": "path/to/screenshot.png"
    }
  ],
  "new_states_vs_inventory": [],
  "errors_encountered": []
}
```

**Key patterns:**
- Track `addFormReached` (boolean) - if add form returns 404 or has < 3 fields, skip dependent steps (type switching, validation errors)
- Use `extract()` with Zod schemas including `.default([])` for lenient parsing - the LLM may not find all fields
- Order modules by gap potential (most polymorphic / complex first)
- Set reasonable timeouts (30s navigation, 60s extraction) - LLM interactions are slower than deterministic
- On error: log and continue to next step/module (graceful degradation)

**Confidence:** Items discovered by Stagehand alone get `confidence: ai-explored`. Items that match existing inventory get upgraded to `confidence: cross-verified`.

---

#### For Trigger / State Machine Extraction (SQL / Database Logic)

Parse database triggers, stored procedures, and event-driven logic into structured state machines. Goes beyond the basic "Database schema" strategy (which captures tables/columns/types) to extract the behavioral layer - what happens when data changes.

**When to use:** When the source system uses database triggers for:
- Audit logging (INSERT INTO audit_logs on every change)
- Field-level change tracking (OLD.value != NEW.value guards)
- State transition enforcement (status changes)
- Record limit enforcement (BEFORE INSERT checks)
- Cascading side effects (UPDATE related tables)

```
Agent 1: Trigger parser - parse all CREATE TRIGGER statements
  Extract per trigger:
  - trigger_name, table, timing (BEFORE/AFTER), event (INSERT/UPDATE/DELETE)
  - fields_tracked (every OLD.x != NEW.x comparison)
  - guards (IF conditions with their actions)
  - side_effects (INSERT INTO audit_logs, UPDATE other_table, etc.)
  - state_transitions (from → to mappings based on status/state field changes)
  - audit_column_names (SET audit_col_name = 'field_name' assignments)

Agent 2: State machine generator - per entity
  From trigger data, build:
  - State diagram (Mermaid notation) showing all states and transitions
  - Guard conditions on each transition
  - Side effects triggered by each transition
  - Fields tracked for audit logging

Agent 3: Gap analysis - cross-reference triggers vs workflows
  Identify:
  - Tables with NO triggers (audit blind spots)
  - Workflow steps with no trigger coverage
  - INSERT events not logged (only UPDATE)
  - Tables with BEFORE INSERT limit-check triggers (application layer must handle SQLSTATE 45000)
```

**Output:**
```
state-machines/
├── all-triggers.json          # Structured trigger data
├── {entity}.md                # Per-entity state machine with Mermaid diagram
└── workflow-trigger-gaps.md   # Gap analysis
```

**Resolution statuses for gaps:** ACCEPTED (by design), NEEDS-WORKFLOW (document as new workflow), NEEDS-TRIGGER (backend team must add), BACKEND-BUG (unintended gap), REACT-HANDLE (frontend must handle the constraint).

---

#### For Combinatorial Dependency Analysis (a.k.a. Trickle-Down)

The most thorough extraction strategy. Reads the codebase to build a complete combinatorial map of every possible state the application can be in - every dropdown option, every conditional branch, every role-dependent visibility rule, every validation constraint. Then walks every combination to determine the full possibility space.

**When to use:** When the source is a full-stack codebase and you need:
- 100% coverage of conditional UI (fields that show/hide based on other fields)
- Complete role-based visibility matrix (what each role can see/edit/hide per element)
- Full business rule catalog (validation rules, interdependencies, side effects)
- Complete API contract set (every endpoint with error codes, guards, side effects)
- Cross-module workflow documentation

This strategy builds on the basic "Codebase" extraction (which captures fields, endpoints, permissions) by analyzing the LOGIC - the if/else trees, the switch statements, the role checks, the validation chains.

**The key insight:** A dropdown with 5 options that controls which fields appear below it creates 5 distinct UI states. A form with 3 such dropdowns creates up to 5 x 5 x 5 = 125 possible states. The dependency analysis maps this hierarchy and uses equivalence classing and dependency-graph traversal to identify the distinct states that matter, rather than just capturing the default state.

**Pruning strategy:** Full cartesian enumeration is infeasible for large apps. Instead:
- Build the dependency graph first (which selectors control which fields)
- Use equivalence classes (options that produce identical downstream effects are one class)
- Prioritize paths with distinct downstream effects over exhaustive option enumeration
- For N > 50 distinct states per module, sample representative paths and flag the remainder as `coverage: bounded-sample`

```
Agent 1: Business Rules Catalog
  Read: Controller logic, form validation rules, model constraints
  Extract per module:
  - rule_type (validation, interdependency, side_effect, constraint)
  - condition (the IF/WHEN clause)
  - effect (what happens - show/hide field, error message, cascade)
  - validation_message (user-facing error text)
  - source (file:line reference)
  Output: BUSINESS-RULES-CATALOG.json

Agent 2: API Contracts
  Read: Route definitions, controller methods, middleware, error handlers
  Extract per route:
  - method, path, parameters, request/response fields
  - error_responses (every possible error code + message)
  - guards (permission checks, role requirements)
  - side_effects (what else changes when this endpoint is called)
  - returns_json flag, content_type
  Output: API-CONTRACTS.json

Agent 3: Role Visibility Matrix
  Read: Constructor access guards, middleware, view conditionals, multi-role crawl data
  Extract per element:
  - element_id, module, element_type
  - per_role: { visible | editable | hidden | disabled }
  - Must have ZERO unknowns - every element x role combination explicitly mapped
  Output: ROLE-VISIBILITY-MATRIX.json

Agent 4: Condition Catalog
  Read: View templates (conditionals in Blade/Twig/PHP/JSX), controller if-blocks
  Extract per condition:
  - id, module, condition_type (show/hide, enable/disable, value-dependent)
  - trigger (what data state activates this condition)
  - affected_elements (which UI elements change)
  - source_verified (boolean - was this checked against raw source code?)
  Output: CONDITION-CATALOG.json

Agent 5: Workflow Map
  Read: Full source inventory, API contracts, trigger data
  Extract per workflow:
  - workflow_id (W1, W2, etc.), name, description
  - steps (ordered sequence with module, action, side_effects, trigger_coverage)
  - cross-module transitions (where control passes between modules)
  - guard conditions at each step
  Output: WORKFLOW-MAP.md
```

**Hierarchy mapping technique (the "trickle-down"):**

For each module, build the UI dependency tree:
```
1. Find top-level selectors (dropdowns, radio groups, type fields)
2. For each option in selector A:
   a. What fields appear/hide? (condition catalog)
   b. What validation rules change? (business rules catalog)
   c. What API endpoint changes? (API contracts)
   d. Do sub-selectors appear? If yes, recurse.
3. Cross-reference with role visibility (some options may be role-gated)
4. Walk the full tree: every leaf is a unique UI state
```

**Quality gate:** The combinatorial catalog is complete when:
- ROLE-VISIBILITY-MATRIX unknowns < 5% of total element x role combinations (aim for 0%, accept < 5% with STATE-UNKNOWN flags)
- CONDITION-CATALOG has representative conditions source-verified against raw code (target: 20%+ of conditions spot-checked, scale with project size)
- BUSINESS-RULES-CATALOG covers all modules that have validation or interdependency logic
- API-CONTRACTS covers all routes from source inventory
- WORKFLOW-MAP covers all cross-module flows identified in the source

**Confidence:** Items from combinatorial analysis get `confidence: code-level` when source-verified, `confidence: static-analysis` when inferred from code patterns.

---

#### For Spec Generation from Contracts

After extraction produces the binding contract and catalogs, generate formal specifications that serve as machine-readable truth for downstream build and QA. This is NOT a separate extraction - it transforms already-extracted data into standard formats.

**When to use:** After combinatorial catalog analysis or database schema extraction is complete, and you need:
- JSON Schema for each entity (for form validation, API payload validation)
- OpenAPI spec (for API documentation and code generation)
- UI Capability Matrix (for per-element, per-role, per-condition build specs)

```
Agent 1: JSON Schema generation
  Read: db-schema-audit.json (or equivalent entity catalog), ROLE-VISIBILITY-MATRIX
  Generate per entity:
  - JSON Schema with type mappings (MySQL→JSON Schema, Postgres→JSON Schema, etc.)
  - Handle polymorphic tables with oneOf + discriminator
  - Handle EAV (entity-attribute-value) patterns as additionalProperties
  - Add x-ui-visibility extensions from role matrix
  - Add validation keywords from business rules catalog
  Output: specs/schemas/{Entity}.schema.json + _index.json

Agent 2: OpenAPI spec generation
  Read: API-CONTRACTS.json, schema index
  Generate:
  - OpenAPI 3.x with all routes as paths
  - $ref links to generated JSON Schemas for request/response bodies
  - x-discriminator-value for polymorphic endpoints
  - Permission guards as security requirements
  - Error responses from API contracts
  Output: specs/openapi.yaml

Agent 3: UI Capability Matrix generation
  Read: CONDITION-CATALOG.json, ROLE-VISIBILITY-MATRIX.json
  Generate:
  - Per element: which roles see/edit/hidden, which conditions affect it
  - Cross-referenced: element x condition x role = complete capability surface
  Output: specs/ui-capability-matrix.json
```

**These specs become part of the contract** - they're derivative artifacts that downstream skills consume directly. The JSON Schemas feed form builders, the OpenAPI feeds API integration, the capability matrix feeds per-module build prompts.

---

#### For BDD Scenario Generation from Business Rules

Generate Gherkin (Given/When/Then) acceptance scenarios from the business rules catalog and workflow map. These become the success criteria that `/qa` tests against.

**When to use:** After BUSINESS-RULES-CATALOG and WORKFLOW-MAP are complete.

```
Agent 1: Rule-to-scenario generator
  Read: BUSINESS-RULES-CATALOG.json
  Generate per rule:
  - Given (the precondition/context from rule.condition)
  - When (the action from rule.rule_type - infer: validation→submit, interdependency→change field, side_effect→trigger)
  - Then (the expected outcome from rule.effect or rule.validation_message)
  - Tags (@module, @rule_type, @priority)
  Output: bdd/{module}.feature

Agent 2: Workflow-to-scenario generator
  Read: WORKFLOW-MAP.md
  Generate per workflow:
  - Multi-step scenarios following the workflow sequence
  - Cross-module transitions as scenario boundaries
  - Guard conditions as Given clauses
  Output: bdd/workflows.feature
```

**Gherkin hygiene rules:**
- Tags must be alphanumeric + hyphens only (no spaces, parens, special chars)
- Deduplicate scenario names within a feature file
- Then steps must assert observable outcomes (not internal state)
- Every scenario must have at least one Given, one When, one Then

**These feature files serve dual purpose:**
1. Human-readable acceptance criteria for `/documentation` PRDs
2. Machine-executable test definitions for future Playwright BDD runners

---

#### For Process Mining Preparation (Audit Trail Analysis)

Catalog every auditable event in the system and prepare extraction tooling for when live data access is available. This is a static analysis phase - no live DB queries needed.

**When to use:** When the source system has:
- Audit log tables (audit_logs, activity_log, event_log, etc.)
- Database triggers that log changes
- Event sourcing patterns
- Compliance requirements for change tracking

```
Agent 1: Event catalog
  Read: Trigger data (all-triggers.json), database schema
  Catalog per event type:
  - event_name, table, trigger (AFTER INSERT/UPDATE/DELETE)
  - fields_tracked (which columns are audit-logged)
  - tables_with_triggers vs tables_without_triggers (gap identification)
  Output: process-mining/event-catalog.json

Agent 2: XES template generator
  Generate SQL queries that would extract audit logs into XES format:
  - Map audit_log.type → XES concept:name
  - Map audit_log.created_at → XES time:timestamp
  - Map audit_log.table_id → XES case:id
  - Handle type-remapping (e.g., "Event Submission" → actual entity type)
  Output: process-mining/xes-template.sql

Agent 3: Readiness report
  Document:
  - What data is available for mining
  - What's missing (gap tables, unlogged events)
  - Estimated XES volume
  - Recommended tools (ProM, Disco, pm4py)
  - Action items for when DB access is granted
  Output: process-mining/readiness-report.md
```

**Value:** Even without live DB access, the event catalog identifies audit blind spots (tables with zero logging) that are compliance risks. These feed into the trigger gap analysis and inform which backend changes are needed.

---

### Step 0.2b: Interaction Contract Extraction (Cross-Cutting)

**This step runs alongside or after any source-type extraction above. It applies to ALL source types.**

The core problem: Claude extracts elements (a dropdown, a button, a tab) but treats them as static visual artifacts. It sees a dropdown and builds a dropdown that renders - but doesn't wire up the behavior. The dropdown options aren't populated, selecting an option doesn't show/hide dependent fields, the empty state isn't handled, and the error state doesn't exist. The build compiles. It looks right in a screenshot. But nothing works.

This happens because extraction captures WHAT exists (a select element with class "type-selector") but not WHAT IT DOES (selecting "facility" shows 3 address fields, hides 2 company fields, enables the "parent company" lookup, and changes the save endpoint). The interaction contract closes this gap.

**Every interactive element in the inventory must have an interaction contract.** If the contract can't be fully populated from the source, the gaps are explicitly flagged as STATE-UNKNOWN - which becomes a success criterion that must be resolved before build.

#### What counts as an interactive element

Any element where user action changes application state:

| Element Type | Why It Needs a Contract |
|---|---|
| Dropdown / Select | Selecting an option may show/hide fields, change validation, alter API payload |
| Multi-select / Chips | Selection of multiple values, add/remove behavior, max limits |
| Autocomplete / Typeahead | Async search, debounce, minimum characters, result selection, create-new option |
| Date/Time picker | Format, min/max bounds, timezone handling, range selection |
| Button / Action | Clicking triggers navigation, modal, API call, state change, or side effect |
| Tab / Accordion | Switching loads content, may lazy-load, may have permission gates |
| Toggle / Checkbox | Enables/disables dependent elements, changes form state |
| Link / Navigation | Navigates to another view, may pass context/parameters |
| Modal / Dialog | Open/close triggers, overlay behavior, escape-to-close, focus trapping |
| Form submission | Validates, calls API, handles success/error, may redirect |
| Search / Filter | Filters list data, may debounce, may have empty-state handling |
| Pagination / Infinite scroll | Page size, load-more behavior, total count display, URL state |
| Drag-and-drop | Reorders items, may trigger save, may have constraints |
| File upload | Accepts specific types, validates size, shows progress, handles error |
| Inline edit | Click-to-edit behavior, save-on-blur or explicit save, cancel/revert |

#### Interaction contract schema

For each interactive element, extract or infer:

```json
{
  "element_id": "companies.form.type_selector",
  "interaction_type": "dropdown",
  "interaction_contract": {
    "trigger": "on_change",
    "options": ["company", "facility", "brand", "partner_org", "contact"],
    "options_source": "static | api_endpoint | parent_field_dependent | computed | permission_gated | feature_flag | cached_config",
    "default_value": "company",
    "states": {
      "default": { "description": "Shows company fields", "downstream_fields_visible": ["company_name", "tax_id"] },
      "selected_facility": { "description": "Shows facility fields", "downstream_fields_visible": ["facility_name", "address", "parent_company"] },
      "empty": { "description": "No selection - show placeholder, disable save button" },
      "disabled": { "description": "When editing existing record, type is locked", "condition": "edit mode" },
      "error": { "description": "Required field not selected on submit", "validation_message": "Type is required" },
      "loading": "STATE-UNKNOWN: Are options loaded async?"
    },
    "downstream_effects": [
      { "action": "show_fields", "target": ["company_name", "tax_id"], "when": "value == 'company'" },
      { "action": "hide_fields", "target": ["facility_name", "address"], "when": "value == 'company'" },
      { "action": "change_endpoint", "target": "/api/companies/save", "when": "value == 'company'" }
    ],
    "state_unknown_gaps": [
      "What happens when switching type on an existing record with saved data?",
      "Does the loading state show a spinner in the dropdown?"
    ]
  }
}
```

#### The 5 required states for every interactive element

Every interactive element MUST have these states documented. If a state can't be determined from the source, flag it explicitly.

| State | What to extract | If missing from source |
|---|---|---|
| **Default** | What the user sees before interacting | Must always be determinable - if not, extraction is incomplete |
| **Active / In-use** | What happens during and after interaction (click result, selected state, expanded content) | Flag as `STATE-UNKNOWN: click behavior undocumented` |
| **Empty** | What shows when there's no data (empty list, no selection, blank form) | Flag as `STATE-UNKNOWN: empty state not defined` |
| **Error** | What shows on validation failure, API error, timeout | Flag as `STATE-UNKNOWN: error handling undocumented` |
| **Disabled** | When and why the element becomes non-interactive | Flag as `STATE-UNKNOWN: disable conditions unknown` or `N/A` if always enabled |

Optional but valuable states (extract if available, flag as STATE-UNKNOWN if unclear):
- **Loading** - async content loading indicator
- **Hover** - visual feedback on mouse-over
- **Focus** - keyboard navigation / accessibility state
- **Permission-gated** - different behavior per role

#### STATE-UNKNOWN handling

`STATE-UNKNOWN` is NOT a failure - it's an honest gap that becomes part of the contract. The key rule: **a STATE-UNKNOWN in the contract is infinitely better than Claude guessing.**

When a state is unknown:

1. **Flag it explicitly** in the interaction contract with a description of what's missing
2. **Add it to the success criteria** - it becomes a trackable item that must be resolved before the module is accepted (not necessarily before build starts):
   a. Resolve it before build by finding the answer (from another source, from the client, from testing the live app)
   b. OR during build: implement a reasonable default AND document the assumption explicitly so QA can verify the assumption is acceptable
   c. OR escalate as DESIGN-DECISION for the product owner to resolve
3. **Never silently omit it** - an undocumented state that isn't flagged will be silently dropped in the build

**Resolution timing:** STATE-UNKNOWN items do NOT block build start. They block build *acceptance*. The build can proceed with documented assumptions, but `/contract-verify` will flag any STATE-UNKNOWN that was neither resolved nor explicitly accepted as a design decision.

STATE-UNKNOWN items are counted in the contract summary. A contract with many STATE-UNKNOWN items is still valid - it just needs more resolution before build starts.

#### Source-specific interaction extraction

**From Figma:**
- Check component variants for state coverage (hover, pressed, disabled, error)
- Check prototype connections for click behavior
- Check annotations/developer notes for behavioral specs
- Many states will be STATE-UNKNOWN in Figma (empty states, error states, loading states are often not designed). This is expected - flag them.

**From codebase:**
- Read event handlers (onClick, onChange, onSubmit) for the full behavior chain
- Read conditional rendering blocks for state-dependent UI
- Read API calls triggered by interactions
- Read validation logic for error states
- Codebase should have fewer STATE-UNKNOWN items since the behavior IS the code

**From live app (Playwright/Stagehand):**
- Click/interact with every interactive element and capture before/after states
- Submit forms with invalid data to discover error states
- Navigate with different roles to find permission-gated behavior
- Try empty states (empty lists, no search results, cleared filters)
- Browser testing captures the most states but can't explain WHY (needs code correlation)

**From PRD/spec:**
- Extract behavioral descriptions directly
- Many states will be STATE-UNKNOWN (specs often describe happy path only). Flag the gaps.

#### Integration with downstream skills

The interaction contract feeds directly into:

| Downstream | How It Uses Interaction Contracts |
|---|---|
| `/documentation` | Each STATE-UNKNOWN becomes a question in the PRD. Each resolved state becomes a success criterion (SC-NNN). |
| `/build` | Builder must implement every state in the contract. STATE-UNKNOWN items must be resolved or flagged as assumptions. |
| `/qa` | Tests every state transition: click dropdown → verify fields appear. Tests error states. Tests empty states. |
| `/contract-verify` | Checks that every interaction contract state has evidence of implementation. STATE-UNKNOWN items without resolution are flagged. |

#### Interaction contract completeness gate

After extraction, verify:

```
□ Every interactive element has an interaction_contract
□ Every contract has all 5 required states (or explicit STATE-UNKNOWN flags)
□ STATE-UNKNOWN count is documented in the contract summary
□ Downstream effects are traced (dropdown → field visibility → API change)
□ No element is listed as "static" that actually has interactive behavior
```

**Common failure mode:** An element is extracted as a form field (`type: "select"`) but has NO interaction_contract. This means the builder will render a `<select>` element with no options, no onChange handler, and no downstream effects. The build will compile. It will look like a dropdown. It won't do anything. The interaction contract prevents this by requiring the behavioral specification alongside the structural one.

---

### Step 0.2c: Behavioral Intent Extraction

For every extracted element, document the behavioral intent that connects visual structure to runtime behavior. This captures the minimum spec builders need to wire UI correctly. Without this, elements render visually but do nothing.

For each element, record:
- **Data binding:** `static` (hardcoded in design) or `dynamic` (driven by a signal, API response, computed value, permission, or feature flag). If dynamic, name the exact source variable or endpoint.
- **Click behavior:** What action fires on click/tap. If none, state "not interactive" explicitly. Do not leave blank.
- **State transitions:** What states change and what downstream elements are affected (e.g., filter change triggers grid re-render and progress bar recalculation).

**Contract format (append to each screen section):**

```markdown
#### Behavioral Bindings

| Element | Binding | Source | Click Action | State Changes |
|---------|---------|--------|-------------|---------------|
| "in [Category]" text | Dynamic | selectedCategory signal | N/A | Updates when category filter changes |
| Country flag (row) | Interactive | countryId | Removes country from filter | Row removed, progress bars recalculate |
| Status dropdown | Interactive | viewMode signal | Toggles filter mode | Grid re-renders with filtered data |
| "Last updated on..." | Dynamic | API response metadata | Not interactive | Updates on data refresh |
| Column header | Static | N/A | Not interactive | None |
```

**Completeness check:** Every element from the CFL must appear in the Behavioral Bindings table. Elements with no dynamic behavior or interactivity must be listed as `Static | N/A | Not interactive | None`. Any CFL element missing from this table is a gap.

### Step 0.2d: Asset Integrity Registry

Every icon, illustration, and custom asset must be tracked with its Figma node ID. No assets may be fabricated or substituted during build. This prevents builders from inventing approximate icons that look similar but don't match the design.

**Contract format (append to each screen section):**

```markdown
#### Asset Registry

| Asset | Figma Node ID | Type | Location | Hash |
|-------|--------------|------|----------|------|
| Warning triangle | 81226:XXXXX | SVG | Filter banner | (SHA256 of extracted SVG) |
| Clock icon | 80684:XXXXX | SVG | Last Updated bar | (SHA256 of extracted SVG) |
```

**Enforcement rules:**
- If a required asset lacks a Figma node ID, extraction is INCOMPLETE. Do not proceed.
- If an asset appears in the built output but not in the registry, it is a fabrication failure.
- SVG assets should be extracted from Figma during extraction and stored in the project's `public/icons/` directory.
- Asset hashes (SHA256 of SVG content) should be recorded when available for tamper detection.
- During build verification, compare built asset against registry hash. Mismatch = failure.

---

### Step 0.3: Extraction Error Handling

If any agent fails or times out:
1. Log the failure in `extraction-log.md` with the specific error
2. Retry once with increased timeout
3. If retry fails, flag as `EXTRACTION-INCOMPLETE` and ask user whether to proceed with partial data or resolve the blocker
4. Do NOT silently proceed with incomplete extraction

### Step 0.4: Extraction Completeness Check

Before proceeding, verify the inventory is complete:

```
CHECKLIST:
□ All extraction agents have finished (no agents still running)
□ Inventory: N items extracted
  - Breakdown by category (forms: X, columns: Y, tabs: Z, etc.)
□ No agent reported errors or incomplete results
□ Cross-reference: agents covering overlapping areas agree on counts
□ Spot check: manually verify 3-5 items exist in the actual source
□ All items have required metadata (name, category, source location)
```

**HARD GATE:** If any agent is still running or any check fails, DO NOT PROCEED.

### Step 0.5: Proof-of-Extraction Requirement

Every inventory item must include verifiable evidence that it was extracted from the actual source, not hallucinated or assumed.

| Evidence Type | Example | Acceptable? |
|---|---|---|
| File path + line number | `src/controllers/UserController.php:142` | Yes |
| Figma node ID | `node-id=1234:5678` | Yes |
| Page URL + CSS selector | `https://app.example.com/users` → `form#edit-user` | Yes |
| Screenshot with annotation | Screenshot showing the field in context | Yes |
| "I know this exists" | No source reference provided | **NO** |
| Copied from similar module | Assumed based on pattern from another module | **NO** |

**Rules:**
- If an item cannot be traced to a specific source location, it must be flagged as `confidence: inferred` and marked for manual verification
- Items with `confidence: inferred` exceeding 5% of total inventory trigger a **HARD STOP** - re-extract before proceeding
- Never pad the inventory with assumed items to hit a count target

### Step 0.6: Raw Inventory Output

Write to `{output_dir}/source-inventory.md`:

Each inventory item must include:
- **Raw ID** (temporary, e.g., `S-001`)
- **Name** (as found in source)
- **Category** (form-field, list-column, tab, action, permission, endpoint, etc.)
- **Source file and line** (or Figma frame, or spec section, or page URL)
- **Full context** (what section it's in, conditional logic, etc.)
- **Confidence** (`code-level` | `browser-only` | `inferred` | `low`)

---

## Phase 1: CANONICALIZE

Transform the raw inventory into a disambiguated Canonical Feature List (CFL).

### Step 1.1: Name Collision Detection

Scan the inventory for items with identical or similar names:

```
Types of collisions:
- EXACT: Same name, different locations ("Notes" field vs "Notes" tab)
- SIMILAR: Close names ("note" vs "notes" vs "note_reason")
- RENAMED: Same data, different names ("url" vs "website")
- SPLIT: One item → multiple sub-items
- MERGED: Multiple items → one combined item
```

### Step 1.2: Feature Signature Assignment

For items with name collisions or complex behavior, assign a **feature signature**:

| Dimension | Example Values |
|---|---|
| **UI Location** | form > Basic Info, detail > Notes tab, list > column 8 |
| **Element Type** | text input, rich text editor, textarea, toggle, file upload |
| **Backing Endpoint** | POST /api/Companies/update (field: note) |
| **Persistence Model** | Inline save, auto-save, separate button |
| **Data Type** | string, JSON array, file binary, rich HTML |
| **Behavior** | Read-only, editable, conditional, permission-gated |

**Rule:** If two items share a name but differ in ANY dimension, they are distinct features with separate canonical IDs.

**When ambiguous:** Flag with `needs-human-review` and present via `AskUserQuestion` before assigning IDs. Do not guess.

### Step 1.3: Canonical ID Assignment

```
Format: {module}.{category}.{descriptive_name}

Examples:
  companies.form.company_name
  companies.form.first_met_notes
  companies.detail.notes_tab_tinymce
  companies.list.inspector_column
  companies.permission.send_mail_btn
  companies.api.update
```

### Step 1.4: CFL Output

Write to `{output_dir}/canonical-feature-list.md`:

Each CFL entry:

```markdown
### {canonical_id}

- **Name:** {human-readable name}
- **Category:** {form-field | list-column | detail-tab | action | permission | endpoint | ...}
- **Confidence:** {code-level | browser-only | inferred | low}
- **Source Location:** {file:line or Figma frame or spec section}
- **Signature:** {UI location, element type, endpoint, persistence, data type, behavior}
- **Disambiguation:** {why this is distinct from similar items, if applicable}
- **States:** {list of states if interactive element}
- **Create vs Edit:** {behavioral differences, if applicable}
```

**HARD GATE:** CFL must be complete before Phase 1.5:

```
CHECKLIST:
□ Every inventory item has a CFL entry
□ All name collisions resolved with distinct IDs
□ Feature signatures on all ambiguous items
□ No items flagged needs-human-review remain unresolved
□ Count check: inventory items = total CFL entries
```

---

## Phase 1.5: AUDIT

Verify extraction completeness before producing the contract.

### Element Count Verification

For each source area:

| Area | Source Elements | Extracted Elements | Match? |
|------|----------------|-------------------|--------|
| Screen 1 | ___ | ___ | [ ] |
| Screen 2 | ___ | ___ | [ ] |

Difference of 1-2: Check for invisible/locked layers.
Difference of 3+: Extraction is incomplete, re-run.

### Spot Check (10 Random Items)

Pick 10 items from the CFL and verify against the actual source:

| CFL ID | Property | Extracted Value | Source Value | Match? |
|--------|----------|-----------------|-------------|--------|
| ... | ... | ... | ... | [ ] |

Values must be EXACT, not "close enough."

### Unknown Values Check

| Element | Property | Why Unknown | Resolution |
|---------|----------|-------------|------------|
| ___ | ___ | ___ | [ ] Query source [ ] Ask human [ ] TODO |

0 unknowns is ideal. Any unknown MUST be resolved or flagged before the contract is produced. For Figma sources: unknowns flagged as "resolve via REST API" may proceed to Phase 1.75 rather than blocking here.

### Cross-Source Consistency (if multiple source areas)

Elements appearing across areas should have consistent properties.

### Source Reconciliation (MANDATORY when multiple source types)

> **Cross-ref:** This audit step verifies reconciliation was done correctly. For the output format used in the finished CONTRACT.md, see **Section 11: Reconciled Specifications** in the Required Doc Sections table below.

When a contract draws from multiple sources (Figma + ADO user stories, Figma + data exports, spec docs + live API), raw values from each source MUST be reconciled into a single synthesized spec per element before the contract is finalized. The contract must contain **decisions, not inputs to decisions.**

**Why this exists:** In one prior project, Figma showed Trial Status at 156px (placeholder data: "Completed"). ADO said "column widths accommodate content." The semantic definitions listed 7 possible values, the longest being "Active, not recruiting" (~200px rendered). These three facts lived in separate contract sections. At build time, the builder grabbed the Figma number (most specific), and the badge overflowed. The hierarchy rule existed but was never applied because the conflict was never detected.

**Reconciliation process for every dimension that depends on content:**

1. **Enumerate all possible values** from semantic definitions or data exports
2. **Measure the longest value** at the specified font/size/weight + padding
3. **Compare against the Figma measurement**
4. **If Figma is insufficient:** record the data-derived measurement as the final spec. Note the Figma measurement and why it lost.
5. **If Figma is sufficient:** record the Figma measurement as the final spec. Note the data validation that confirmed it.

**Reconciled spec format (embed directly in the element's section):**

```
Width: 200px
- Figma: 156px (placeholder "Completed" visible in mockup)
- User story: "column widths accommodate content" (tracker #37383)
- Data: longest value "Active, not recruiting" = 160px text + 10px badge pad + 24px cell pad = 194px → 200px
- Resolution: user story wins per hierarchy. Figma insufficient for real data.
```

**Applies to:** column widths, cell heights, badge containers, tooltip widths, modal dimensions - anything where content length varies and Figma shows only one example.

**Audit gate addition:** The Phase 1.5 audit must verify that every content-dependent dimension has been validated against the full value enumeration. A dimension derived solely from Figma divider positions without data validation is a Bucket A gap (extractable but missed).

### Adversarial Gap Classification (Bucket A vs Bucket B)

Every gap identified during audit MUST be classified into exactly one bucket:

| Bucket | Definition | Action |
|--------|-----------|--------|
| **Bucket A: Extractable** | The information exists in Figma and SHOULD have been captured | Return to extraction - this is a failure |
| **Bucket B: Outside Scope** | The information does not exist in Figma (design decision, platform limitation, runtime behavior) | Document as "Developer Decision Required" with clear ownership |

**The adversarial rule:** Reviewers MUST justify Bucket B classification. The default assumption is Bucket A (extractable). To classify as Bucket B, the reviewer must provide evidence that the information genuinely does not exist in the Figma file (e.g., "no hover variant exists for this component", "no prototype connection exists for this button").

This prevents the common failure mode where gaps are dismissed as "outside Figma scope" when they were actually extractable but missed. In a prior project, 40% of design drift was caused by behavioral information that existed in Figma (reactions, constraints, variant states) but was classified as "design decisions" because the extraction didn't look for it.

### Audit Gate

```
□ Element count matches for ALL areas
□ Spot check passed (10/10 match)
□ All platform gaps documented
□ All unknown values resolved or flagged
□ Cross-source consistency verified
□ Content-dependent dimensions validated against full value enumeration (Source Reconciliation)
□ Behavioral Bindings table present for every screen (Lesson 16)
□ Semantic Definitions table present with exhaustive Includes/Excludes (Lesson 16)
□ Negative Constraints table present for every screen (Lesson 16)
□ Asset Registry present with Figma node IDs for every icon/illustration (Lesson 16)
□ All gaps classified as Bucket A or Bucket B with justification
□ Bucket B items have evidence that info does not exist in Figma

Result: [ ] PASS - proceed to Phase 1.75 (Figma) or Phase 2 (other sources)
        [ ] FAIL - return to extraction
Note: "PASS with REST API TODOs" is valid for Figma sources - Phase 1.75 resolves them.
Note: Missing Behavioral Bindings, Semantic Definitions, or Negative Constraints is a HARD FAIL regardless of other checks (Lesson 16).
Note: Any Bucket A gap is a HARD FAIL - return to extraction to fill it.
```

---

## Phase 1.75: REST API VERIFICATION (Figma sources only)

After audit passes, run targeted Figma REST API queries to resolve any remaining approximate values, unknowns, or items the MCP couldn't fully capture. This phase bridges the gap between MCP extraction (fast but lossy) and pixel-perfect accuracy.

### When to Run

- Figma source with MCP-based extraction
- Any audit unknowns or approximate values flagged
- Contract requires pixel-perfect fidelity

### What to Verify

Query specific node IDs at depth 6-8 to get exact values:

**Visual Properties:**
1. **Typography**: Get `lineHeightPx`, `lineHeightUnit` for every text size/weight combo. Replace "normal" with computed px.
2. **Positions**: Get `absoluteBoundingBox` for elements with approximate positions. Convert to frame-relative coordinates.
3. **Fills**: Get full `fills` array for overlays, highlights, multi-layer elements. Document stacking order.
4. **Dividers**: Find all LINE/VECTOR nodes to get exact column/row boundaries.
5. **Icon/flag sizes**: Get exact bounding box dimensions (MCP often reports wrong scale context).
6. **Effects**: Get blur radius, shadow offsets, opacity from `effects` array.
7. **Font weights**: Verify from `style.fontWeight` (MCP sometimes infers "Medium" when actual is "Regular").

**Behavioral Properties (CRITICAL - these are the #1 source of design drift):**
8. **Reactions**: Get `reactions[]` array for every interactive element - trigger type (ON_CLICK, ON_HOVER, ON_PRESS, ON_DRAG, MOUSE_ENTER, MOUSE_LEAVE, MOUSE_UP, MOUSE_DOWN), action type (NAVIGATE, OVERLAY, SWAP, BACK, CLOSE, URL, NODE), transition details.
9. **Constraints**: Get `constraints.horizontal` (LEFT, RIGHT, CENTER, LEFT_RIGHT, SCALE) and `constraints.vertical` for every element. These determine responsive behavior.
10. **Transitions**: Get `transitionNodeID`, `transitionDuration`, `transitionEasing` for prototype connections.
11. **Overflow**: Get `overflowDirection` (NONE, HORIZONTAL_SCROLLING, VERTICAL_SCROLLING, HORIZONTAL_AND_VERTICAL_SCROLLING) for containers.
12. **Component Property Definitions**: Get `componentPropertyDefinitions` for every component - maps variant names to types and default values.
13. **Layout Positioning**: Get `layoutPositioning` (AUTO, ABSOLUTE) - determines if element participates in auto-layout flow.
14. **Interaction details**: Get full `interactions` array including conditional logic, variable bindings, and expression-based actions.

### Verification Output

Update the contract directly. For each resolved value:
- Replace approximate with exact
- Add source node ID as comment
- Remove TODO/UNKNOWN flags

### Gate

```
□ Zero TODO markers remain in contract
□ Zero approximate (~) values remain
□ Zero "implied" or "default" values remain
□ All line heights have computed px values
□ All positions are exact (not approximate)
```

---

## Phase 1.85: MULTI-MODEL AUDIT (Deep tier, or when contract is high-stakes)

After REST API verification, run an independent audit of the contract. If you have a second-model review tool available (a way to send a prompt to one or more other LLMs), use it for cross-model consensus - it catches cross-reference inconsistencies, missing states, and gaps that a single-model review misses. If you don't, run the same audit prompt in a fresh agent/session with no memory of the extraction; that preserves the independence even without model diversity.

### When to Run

- Deep tier extractions
- High-stakes contracts (pixel-perfect requirements, outcome-based pricing)
- After significant contract revisions

### How to Run

Send this prompt to your second-model review tool (or a fresh independent agent):

```
"You are auditing a Figma design extraction contract for completeness and accuracy. This contract will be the SOLE source of truth for developers building [N] dashboard screens. They should NEVER need to go back to Figma.

Your job: Find any gaps, inconsistencies, missing values, or items that would force a developer to guess or check Figma. Be adversarial. Think like a developer trying to build pixel-perfect screens from this contract alone.

Audit dimensions:
1. Value completeness: Every visual property (color, font, size, weight, spacing, position, border, shadow, opacity, radius) must have an explicit value. Flag any '-', 'varies', 'default', or missing cells.
2. State coverage: Interactive elements need all states (default, hover, active, disabled, focused, empty, loading, error). Flag missing states.
3. Cross-reference consistency: Values referenced in one section must match where they appear in other sections. Flag contradictions.
4. Typography completeness: Every text element needs font-family, weight, size, line-height, color. Flag incomplete specs.
5. Layout completeness: Every container needs position, dimensions, padding, overflow. Flag ambiguous layouts.
6. Interaction specs: Clickable elements need cursor, hover state, click behavior. Modals need open/close triggers. Flag missing interactions.
7. Data-driven elements: Tables need column definitions, sort behavior, pagination, empty states. Flag missing data handling.
8. Responsive/overflow: Scrollable areas need scroll direction, scrollbar styling, overflow behavior.
9. Asset completeness: Icons, flags, images - are they all specified?
10. Developer decision gaps: Items marked as 'developer decisions' - enough defaults to build?

For each finding, rate severity: P0 (blocks build), P1 (will guess wrong), P2 (reasonable default exists), P3 (nice-to-have).

Files to review: discovery/CONTRACT.md, discovery/canonical-feature-list.md, discovery/audit-result.md, discovery/ADVERSARIAL-REVIEW.md"
```

### Audit Dimensions (include in prompt)

1. Value completeness (every property has explicit hex/px/weight)
2. State coverage (default, hover, active, disabled, focused, empty, loading, error)
3. Cross-reference consistency (values match across sections)
4. Typography completeness (font-family, weight, size, line-height, color)
5. Layout completeness (position, dimensions, padding, overflow)
6. Interaction specs (cursor, hover, click, transitions)
7. Data-driven elements (sort, pagination, empty states)
8. Responsive/overflow (scroll direction, sticky headers)
9. Asset completeness (icons, flags, images)
10. Developer decision gaps (enough defaults to build?)

### Severity Rating

- P0: Cannot build without this
- P1: Can build but will guess wrong
- P2: Minor, reasonable default exists
- P3: Nice-to-have

### Handling Results

- **P0/P1 findings about extraction values**: Fix immediately with REST API queries
- **P0/P1 findings about missing states/interactions**: These are typically design decisions not in Figma. Document as "Developer Decisions Required" in contract with clear ownership
- **P2/P3 findings**: Note but don't block contract completion
- **Cross-reference contradictions**: Fix immediately (these are extraction errors)

### Key Learning: Distinguish Extraction Gaps from Design Gaps

Auditing models will flag "missing hover states" and "missing loading states" as P0. These are valid findings but are NOT extraction failures - they represent design decisions that don't exist in Figma. The correct response is to document them as developer decisions in the contract, not to attempt re-extraction.

---

## Phase 1.9: CONTRACT INTEGRITY AUDIT (Mandatory for Standard + Deep)

**The recursive validation loop that ensures the contract is a 100% complete, 0% fabricated reflection of the source.**

This is the equivalent of the QA loop for builds - but applied to the contract itself. The contract cannot proceed to downstream skills until this gate passes. The check itself is simple enough to run with a small comparison script or a dedicated checker agent; if you have an orchestration layer with validation gates, wire it in there so the gate is enforced automatically.

### Why This Exists

The extraction agent (Claude) consistently:
1. Claims completeness but silently drops items (fields, states, business logic)
2. Fabricates items that don't exist in the source (hallucinated fields/behaviors)
3. Summarizes instead of extracting (loses detail)
4. Stops early when extraction is tedious or repetitive

Phase 1.5 (audit) catches some of this via spot checks, but it relies on the same agent that did the extraction. Phase 1.9 introduces an **independent validation loop** with a separate fingerprinting agent.

### The Contract Integrity Loop

```
┌──────────────────────────────────────────────────┐
│                                                  │
│  ┌─────────┐    ┌─────────────┐    ┌──────────┐ │
│  │ Phase A │───>│  Phase B    │───>│ Phase C  │ │
│  │FINGERPRINT│  │BIDIRECTIONAL│    │  FIX     │ │
│  │(independent│  │ CHECK      │    │  LOOP    │─┘
│  │ agent)    │  │             │    │          │
│  └─────────┘    └─────────────┘    └──────────┘
│                                         │
│  EXIT when: MISSING=0, FABRICATED=0,    │
│  PROVENANCE fail rate < 5%              │
└─────────────────────────────────────────┘
```

### Phase A: Independent Source Fingerprint

A **separate agent** (not the extractor) reads the source and produces a lightweight inventory. This is NOT a full extraction - it's a quick identification pass.

**Critical rule:** The fingerprinting agent must NOT see the contract. It reads the source independently.

**Cross-model fingerprinting (recommended):** Use a different LLM model for fingerprinting than was used for extraction. This prevents shared blind spots. If you have a tool that can route a prompt to another model family, use it here; otherwise use a fresh agent with no context from the extraction.

**Deterministic fingerprinting (preferred for structured sources):** For sources with machine-readable structure, use deterministic tools instead of LLMs:

| Source Type | Deterministic Fingerprint Method |
|---|---|
| Codebase (PHP/Python/JS) | AST parser, grep for form fields, route definitions, DB columns |
| API Specification (OpenAPI) | Parse the spec document - endpoints and schemas are enumerable |
| Database schema | Parse DDL/migrations - tables, columns, constraints are enumerable |
| Figma | Figma REST API node tree - every node has a unique ID |
| Live app | Playwright crawl with accessibility snapshot - every element is enumerable |
| PRD / text document | LLM fingerprint (no deterministic parser available) |

**Fingerprint output format:**

```json
[
  {
    "item_type": "field",
    "name": "company_name",
    "source_ref": "companies.php:42",
    "category": "form-field",
    "module": "companies"
  },
  {
    "item_type": "endpoint",
    "name": "POST /api/companies/update",
    "source_ref": "routes.php:128",
    "category": "api-route",
    "module": "companies"
  }
]
```

Each item needs only: type, name, source reference, category. No behavioral details needed - that's the contract's job.

**Fingerprint agent prompt template:**

```
You are auditing a source system for completeness. Read the source material
and produce a flat inventory of EVERY identifiable item. Do NOT summarize.
Do NOT skip items that seem repetitive. List each one individually.

For each item, record:
- item_type: field/endpoint/column/permission/state/rule/tab/action/trigger
- name: the item's name or label as it appears in the source
- source_ref: exact location (file:line, node_id, URL, section heading)
- category: form-field/list-column/api-route/validation-rule/permission/etc.
- module: which module or section this belongs to

Output as JSON array. No prose, no explanations, just the inventory.

Source: {source_description}
{source_content_or_access_instructions}
```

### Phase B: Bidirectional Completeness Check

Compare the fingerprint against the contract items (with a comparison script, a checker agent, or your orchestration tool's validation gate). Inputs:

```
{
  fingerprint_items: [...],      // From Phase A
  contract_items: [...],         // Extracted from contract.json/CFL
  iteration: 1,                  // Increments each loop
  source_hash: "sha256..."      // Optional drift detection
}
```

The check performs:
1. **Forward check:** For each fingerprint item, find matching contract entry. Unmatched = MISSING.
2. **Reverse check:** For each contract entry, find matching fingerprint item. Unmatched = FABRICATED.
3. **Provenance check:** For a sample of matched items, verify source_ref is real (progressive: 20% -> 40% -> 60% -> 100%).

**Three-tier matching strategy:**
1. **Exact:** item_type + normalized name + source_ref (highest confidence)
2. **Structural:** item_type + category + normalized name (handles line number changes)
3. **Fuzzy:** item_type + word overlap >= 50% (handles renames, abbreviations)

**Verdicts:**
- `PASS`: 0 missing, 0 fabricated, provenance < 5% fail rate
- `FAIL`: Missing > 0 or fabricated > 0 (fixable)
- `NEEDS_REEXTRACTION`: Provenance fail rate > 5% with >= 5 checks (source refs unreliable)

### Phase C: Recursive Fix Loop

If the check returns FAIL:

1. **For MISSING items:** The extraction agent receives the specific missing items with their source locations and must add them to the contract.
2. **For FABRICATED items:** The extraction agent must remove items that don't exist in the source, or provide evidence that the fingerprint missed them (in which case, re-fingerprint that section).
3. **Re-run Phase A + B** with `iteration` incremented.

**Loop controls:**
- Maximum 5 iterations. If not converging after 3, escalate to an independent multi-model audit.
- Each iteration progressively tightens provenance sampling (20% -> 40% -> 60% -> 100%).
- If the loop is not converging (gap count not decreasing), escalate immediately.
- `NEEDS_REEXTRACTION` verdict triggers a full re-extraction with a different agent.

**Escalation (iteration > 3 or not converging):** send this prompt to a second-model review tool if you have one, or to a fresh independent agent otherwise:

```
"Audit this discovery contract against its source. The automated
integrity loop has failed to converge after {N} iterations. Remaining gaps:
{list of MISSING and FABRICATED items}.

Source: {source_description}
Contract: {contract_summary}

For each gap: Is it genuinely missing from the contract, or is it a
matching/categorization issue? For each fabricated item: Does it exist
in the source under a different name or structure?"
```

### Anti-Gaming Measures

1. **Agent independence:** Fingerprinter never sees the contract. Extractor never sees the fingerprint.
2. **Cross-model diversity:** Use different LLM models for fingerprinting vs extraction.
3. **Progressive provenance:** Sample size increases each iteration - can't predict which refs get checked.
4. **Convergence tracking:** Track gap counts across iterations (a simple log works). No improvement = escalation.
5. **Source hashing:** If the source changes between extraction and fingerprinting, the hash comparison detects drift.
6. **Failure accounting:** Track repeated failures; after 3 failed loops on the same contract, treat it as a process problem, not a retry problem.

### When to Skip Phase 1.9

- **Quick tier:** Skip entirely (quick tier is for rough scoping, not binding contracts)
- **Derivative sources:** Specs generated from already-validated catalogs (JSON Schema from validated business rules)
- **Trivial sources:** Sources with fewer than 10 items (spot check is sufficient)

For all other cases, Phase 1.9 is **mandatory**. The contract is not valid until the integrity check returns `PASS`.

---

## Phase 1.95: HOLDOUT SCENARIO GENERATION (Standard + Deep)

After the contract is validated and sealed, generate holdout scenarios that the builder agent will NEVER see. These are the "test set" in the ML train/test split analogy - the builder gets the spec (training data), but QA gets the holdout scenarios (test data).

### What Are Holdout Scenarios?

Plain-English Given/When/Then acceptance scenarios stored somewhere the builder agent cannot read - an orchestration server's memory, a coordinator-held document, or a location the builder is explicitly forbidden to open (and never inside the builder's working directory). Only QA and verifier agents can retrieve them. The builder must implement correctly from the spec alone - it cannot see what it will be tested against.

### Generation Rules

1. Read the sealed CONTRACT.md acceptance criteria
2. Select criteria for holdout coverage:
   - **All P0 criteria** MUST have at least one holdout scenario
   - **50% of P1 criteria** should have holdout coverage
   - Focus on behaviors **easy to fake**: visual claims, data correctness, edge cases
   - Skip trivially verifiable things (file exists, dependency installed)
3. For each selected criterion, create a scenario:
   - **name**: Descriptive but NOT a copy of the acceptance criterion text
   - **description**: Paraphrased (not verbatim from contract)
   - **priority**: P0/P1/P2 matching the source criterion
   - **steps**: Given/When/Then in plain English
   - **expected_behavior**: What the QA evaluator checks
   - **failure_message_template**: One-line symptom (e.g., "Login form does not validate email format")
4. Persist them in the builder-inaccessible holdout store
5. **NEVER write holdout scenario content to any file the builder can read**
6. **NEVER include holdout content in discovery-findings.json**
7. Note in output: "N holdout scenarios registered (not disclosed to builder)"

### Example

From acceptance criterion: "The sticky header must remain visible when scrolling past 500px"

```
Holdout scenario:
  name: "Header scroll persistence"
  priority: P0
  steps:
    - given: "the page is loaded with content taller than the viewport"
    - when: "the user scrolls down past the fold"
    - then: "the navigation bar stays anchored at the top of the viewport"
  expected_behavior: "Navigation bar has position:sticky or position:fixed and is visible at scroll position > 500px"
  failure_message_template: "Navigation bar not visible after scrolling"
```

### When to Skip Phase 1.95

- **Quick tier**: Skip (quick tier contracts are not binding)
- **Fewer than 5 acceptance criteria**: Skip (insufficient coverage benefit)
- **Non-UI work** (API-only, database, CLI): Skip unless there are behavioral criteria

---

## Phase 2: CONTRACT

Produce the binding contract that downstream skills consume.

### Contract Schema

The contract is a structured document that contains:

```
{output_dir}/
├── scope.md                    # What was extracted and why
├── source-inventory.md         # Raw extraction output
├── canonical-feature-list.md   # Disambiguated, canonical items
├── audit-result.md             # Extraction audit results
├── CONTRACT.md                 # Human-readable summary
└── contract.json               # Machine-readable contract (optional)
```

**CONTRACT.md structure:**

```markdown
# Discovery Contract

## Source
- Type: {Figma | Codebase | API Spec | PRD | Live App | ...}
- Location: {path or URL}
- Extraction Date: {YYYY-MM-DD}
- Tier: {Quick | Standard | Deep}

## Summary
- Total items: {N}
- Categories: {breakdown}
- Platform gaps: {count}
- Unknown values: {count}
- Confidence: {overall assessment}

## Contract Rules
1. Every value in downstream code MUST trace to a CFL entry
2. If a value is not in this contract, it is flagged as TODO - never guessed
3. Platform gaps are documented, not silently worked around
4. This contract is the source of truth until re-extracted

## Items
{Full CFL entries - each entry includes the complete element specification,
 not just metadata. For Figma sources, this means all properties, states,
 dimensions, colors, typography, and layout data per element.}

## Screen Specifications (if Figma or UI source)
{Per-screen layout data: element hierarchy, positioning, spacing, navigation
 connections, responsive behavior. Each screen references its child CFL entries.}

## Interaction Graph (if Figma or UI source)
{Prototype connections: trigger element → action → destination, animations,
 overlay/modal behavior, state transitions on interaction.}

## Platform Gaps
{All PLATFORM_GAP items with decisions}

## Design Tokens (if Figma source)
{Colors, typography, spacing, shadows, animations - with node IDs}

## Assets (if Figma source)
{All images, icons, illustrations with node IDs and local file paths.
 Assets should be downloaded during extraction and paths recorded here.}

## Semantic Definitions
{Every domain-specific term used in labels, filters, tooltips, or headings must be
 defined with exhaustive enumeration. This prevents builders from approximating
 meanings. If a term appears in the UI, its definition must appear here.}

| Term | Definition | Includes | Excludes |
|------|-----------|----------|----------|
| "Active Regions" | Count of regions with a live rollout | Fully Live, Limited Rollout | Approved, Under Review, Rejected, Withdrawn |
| "Live Only" | Filter showing only live regions | Fully Live, Limited Rollout | Approved, Under Review, Rejected, Withdrawn |

{The Includes and Excludes columns must be exhaustive. Every possible value in the
 domain must appear in exactly one column. If a value is ambiguous, resolve it during
 extraction - do not leave it for the builder to decide.}

## Negative Constraints
{For every visual element, explicitly state what MUST NOT be present. The extraction
 model is additive by default ("what exists"). Negative constraints prevent builders
 from adding borders, shadows, hover states, or wrappers that aren't in the design.}

| Element | MUST NOT have |
|---------|--------------|
| Clock icon (Last Updated) | border, outline, background, box-shadow, hover state, cursor:pointer, button wrapper |
| Date text in cells | Format other than specified (e.g., no ISO dates if contract says "MMM d, yyyy") |
| Any icon | Fabricated/invented SVG - must use exact Figma asset from Asset Registry |

{Every element with visual styling should have negative constraints. Common things to
 constrain: borders, shadows, backgrounds, hover/focus states, cursor types, wrapper
 elements, font weights, and format variations.}
```

**Critical:** The contract must carry the full element specifications (dimensions, colors, states, layout), not just metadata references. Downstream build skills read values directly from the contract - they do not go back to the source.

### 10 Required Doc Sections

Every Figma discovery contract MUST contain these sections. If any section is missing, the contract is not ready for build.

| # | Section | Contents |
|---|---------|----------|
| 1 | **Identity** | Source file key, extraction date, tier, page/frame scope |
| 2 | **Design Tokens** | Colors, typography, spacing, shadows, radii - with variable names and node IDs |
| 3 | **Component Inventory** | Every component with all variants, states, and property definitions |
| 4 | **Screen Specifications** | Per-screen layout: element hierarchy, positioning, spacing, responsive behavior |
| 5 | **Interaction Graph** | Prototype connections, transitions, overlays, scroll behavior, hover/focus states |
| 6 | **Behavioral Bindings** | Per-element: data binding rules, click behavior, state transitions, conditional visibility |
| 7 | **Semantic Definitions** | Every domain term with exhaustive Includes/Excludes enumeration |
| 8 | **Negative Constraints** | Per-element: what MUST NOT be present (borders, shadows, hover states, wrappers) |
| 9 | **Asset Registry** | Every icon/illustration with Figma node ID, export format, per-context variants |
| 10 | **Open Gaps / Assumptions** | Unresolved items, developer decisions required, platform gaps, design gaps |
| 11 | **Reconciled Specifications** | Per-element synthesized specs when multiple sources exist (Figma + ADO + data). See below. |

### Section 11: Reconciled Specifications (MANDATORY for multi-source contracts)

> **Cross-ref:** The reconciliation process and verification checklist live in **Phase 1.5: Source Reconciliation** above. This section defines the output format for the finished CONTRACT.md.

When a contract draws from multiple sources (Figma + user stories, Figma + data exports, spec + live API), every element that appears in more than one source gets a **synthesized spec block** - not separate raw values from each source.

**The principle:** The contract contains decisions, not inputs to decisions. A builder reading the contract should never need to reconcile two conflicting values. That work must be done during discovery.

**Required format for every content-dependent element:**

```markdown
### Status Column
- **Width: 200px**
- Figma: 156px (mockup showed "Completed" placeholder)
- User story: "column widths accommodate content" (tracker #37383)
- Data enumeration: longest value "Active, not recruiting" = 160px text + 10px badge pad + 24px cell pad = 194px, rounded to 200px
- **Resolution: User story wins per hierarchy rule. Figma insufficient for real data.**

### Rating Badge - Region A
- **Tier: Yellow (Moderate)**
- Figma: shows yellow badge
- Data export: "Moderate" in the Region A row
- Semantic definition: "Moderate" maps to Yellow tier
- **Resolution: All sources agree. No conflict.**
```

**What triggers a reconciled spec:**
- Any dimension derived from content (widths, heights, container sizes)
- Any value that appears in both Figma and a data source
- Any behavior described in both user stories and Figma interactions
- Any styling that could differ between Figma placeholder data and real data

**Figma assumptions callout:** Every pixel value from Figma must note what data was visible in the mockup. When real data is longer/wider than the mockup data, that's a known risk resolved in the contract, not discovered during QA.

**Audit gate:** Phase 1.5 must verify that every content-dependent dimension has a reconciled spec. A dimension from Figma alone without data validation is a Bucket A gap.

### CONTRACT.md Required Schema (Machine-Readable)

For downstream automation (QA design-fidelity mode, any design-fidelity gate), the contract MUST include a machine-readable element specification section. Each element follows this schema:

```json
{
  "element_id": "string - unique ID (e.g., PIPE-TBL-HDR-001)",
  "figma_node_id": "string - Figma node ID (e.g., 1285:862)",
  "element_type": "string - semantic type (button, table-header, badge, icon, input, text)",
  "properties": {
    "color": "#hex or rgba()",
    "background": "#hex or rgba() or gradient",
    "font_family": "string",
    "font_size": "number (px)",
    "font_weight": "number (100-900)",
    "line_height": "number (px, computed)",
    "letter_spacing": "number (px)",
    "padding": "string (top right bottom left)",
    "margin": "string (top right bottom left)",
    "border": "string (width style color) or 'none'",
    "border_radius": "number (px) or per-corner array",
    "width": "number or 'auto' or 'fill'",
    "height": "number or 'auto' or 'hug'",
    "box_shadow": "string or 'none'",
    "opacity": "number (0-1)",
    "overflow": "string (visible, hidden, scroll, auto)",
    "position": "string (static, relative, sticky, fixed)",
    "cursor": "string (pointer, default, not-allowed)"
  },
  "states": {
    "default": {},
    "hover": {},
    "active": {},
    "disabled": {},
    "focused": {},
    "loading": {},
    "empty": {},
    "error": {}
  },
  "negative_constraints": ["string - what MUST NOT be present"],
  "behavioral_binding": {
    "data_source": "string - what data populates this element",
    "click_action": "string or null",
    "state_transitions": ["string - condition -> new state"],
    "conditional_visibility": "string or null"
  },
  "source_node_id": "string - Figma node ID for traceability"
}
```

This schema enables:
- `/qa --mode design-fidelity` to compare computed CSS against expected values
- Any design-fidelity gate to validate build output against contract specs
- Automated drift detection between contract and implementation

### QA Design Fidelity Integration (Phase 2 placeholder)

After the contract is produced, downstream QA can run design fidelity checks:

```
/qa --mode design-fidelity --contract {output_dir}/CONTRACT.md
```

This mode (implemented in the QA skill) compares built CSS computed styles against the CONTRACT.md element specifications. Thresholds:
- Colors: exact match (hex comparison)
- Spacing/dimensions: +/-1px tolerance
- Typography: exact match (+/-0.5px line-height)
- Screenshots: >5% pixel diff triggers FAIL

The contract's machine-readable schema (above) is the input format for this comparison. If the contract lacks the schema section, design-fidelity mode cannot run.

### Contract Completeness Requirements

A contract is not valid unless ALL of the following are true:
- Every source item has a CFL entry
- Every CFL entry has a confidence level
- All platform gaps are documented
- All unknowns are resolved or explicitly flagged
- Audit has passed
- **Every CFL element has a Behavioral Bindings entry** (Step 0.2c)
- **Every icon/illustration has an Asset Registry entry with Figma node ID** (Step 0.2d)
- **Every domain-specific term has a Semantic Definition with exhaustive Includes/Excludes**
- **Every styled element has Negative Constraints documenting what MUST NOT be present**

### Recursive Contract Completeness Loop

**This is mandatory. No contract may proceed to build without passing this loop.**

After the contract is produced, run a verification pass against ALL completeness requirements above. This is the "document and verify" pattern - the contract equivalent of the QA zero-bug convergence loop.

**Loop procedure:**

```
Iteration 0: Produce initial contract
  │
  ▼
Verify: Check all completeness requirements
  │
  ├── gaps == 0 → CONTRACT COMPLETE → proceed to build
  │
  └── gaps > 0 → Document gaps with counts
        │
        ▼
      Fill: Go back to extraction/definition steps and fill each gap
        │
        ▼
      Re-verify: Check all completeness requirements again
        │
        ├── gaps == 0 → CONTRACT COMPLETE → proceed to build
        │
        └── gaps > 0 → Loop continues (increment iteration counter)
```

**Per-iteration tracking (append to contract):**

```markdown
### Contract Completeness Log

| Iteration | Gaps Found | Gaps Filled | Remaining | Categories |
|-----------|-----------|-------------|-----------|------------|
| 0 | 8 | 0 | 8 | 3 behavioral, 2 semantic, 2 negative, 1 asset |
| 1 | 8 | 7 | 1 | 1 asset (Figma node ID pending lookup) |
| 2 | 1 | 1 | 0 | COMPLETE |
```

**Gap categories to check:**
1. **Behavioral gaps:** CFL elements missing from Behavioral Bindings table
2. **Semantic gaps:** Domain terms used in UI without Semantic Definition entry
3. **Negative constraint gaps:** Styled elements without MUST NOT constraints
4. **Asset gaps:** Icons/illustrations without Asset Registry entry or Figma node ID
5. **Specification gaps:** Missing dimensions, colors, typography, or states
6. **Interaction gaps:** Interactive elements without interaction_contract

**Convergence rules:**
- Maximum 5 iterations. If gaps remain after 5 iterations, escalate to user.
- Each iteration must reduce gap count. If gap count does not decrease, something is structurally wrong - stop and investigate.
- The loop MUST reach 0 gaps before any downstream skill (/build, /figma-build, /documentation) consumes the contract.
- Gap count and iteration log are permanent artifacts in the contract for audit trail.

### Downstream Consumption

| Downstream Skill | What It Reads From Contract |
|---|---|
| `/figma-build` | Design tokens, element specs, states, platform gaps, assets |
| `/build` | Fields, endpoints, permissions, validation rules, business logic |
| `/documentation` | Requirements, acceptance criteria, workflows, data models |

---

## Phase 2.5: DOCUMENTATION LAYERS (Source of Truth Stack)

After the contract is produced, generate navigation documentation that helps agents and humans orient themselves in the corpus. This implements a 3-layer progressive disclosure pattern - each layer adds detail for increasingly complex projects.

### Why This Exists

Discovery produces a CONTRACT.md and potentially dozens of supporting artifacts (catalogs, fixtures, specs, BDD scenarios, state machines). On a small project, the contract IS the navigation. On a large project (100+ artifacts), agents waste significant time figuring out where things are - re-reading the wrong files, missing key catalogs, or failing to find verification evidence. These layers solve that.

The core insight: **documentation complexity should scale with project complexity, not be one-size-fits-all.**

### Layer 1: Source of Truth Stack (ALWAYS generated)

A compact routing table added to the project's `CLAUDE.md`. Six rows, six categories. Answers: "Before any decision, what are the authoritative sources and where do they live?"

**This layer is generated for EVERY discovery run, regardless of project size.** Even a 5-page project benefits from knowing where its requirements, design, data, specs, implementation, and quality evidence live.

**Action:** After Phase 2 produces the contract, append or update the project's `CLAUDE.md` with:

```markdown
## Source of Truth Stack

Every decision, feedback review, and design comparison must be traceable to an authoritative source.

| Category | Source | Location | Contents |
|----------|--------|----------|----------|
| **Requirements** | {requirement source} | {path or URL} | {summary} |
| **Design** | {design source} | {path or URL} | {summary} |
| **Data** | {test data / fixtures} | {path} | {summary} |
| **Specifications** | Discovery CONTRACT.md | {output_dir}/CONTRACT.md | {element count, route count, scenario count} |
| **Implementation** | {target codebase} | {path} | {summary} |
| **Quality** | {verification evidence} | {path} | {summary} |
```

**Population rules:**
- Requirements: Pull from Phase -1 scope (what triggered this discovery - PRDs, tickets, client feedback)
- Design: Figma file keys, legacy app URLs, or "N/A" if code-only extraction
- Data: Golden fixtures path if generated, sample data files if provided
- Specifications: Always points to CONTRACT.md + any catalogs generated (business rules, API contracts, etc.)
- Implementation: Target codebase path (if known at discovery time, otherwise "TBD - pending build")
- Quality: Enforcement/verification paths if comparison mode ran, otherwise "TBD - pending QA"

**Orchestration integration (if available):** If your agent workflow has an orchestration layer that carries project context, register the Source of Truth Stack there too (contract path, CLAUDE.md path, catalog paths, and headline metrics like element/route/module counts) so downstream agents can find the authoritative sources without re-discovering them.

### Layer 2: Agent Knowledge Map (CONDITIONAL - 15+ contract files)

A standalone navigation guide that answers: "I need to know X about this project - which file do I read?"

**Generate when:** The discovery output directory contains 15 or more files, OR the project has multiple modules, OR the user requests it.

**Skip when:** The discovery produced fewer than 15 files and covers a single module. In this case, CONTRACT.md itself is the map.

**Action:** Generate `{output_dir}/AGENT-KNOWLEDGE-MAP.md` with:

```markdown
# {Project Name} - Agent Knowledge Map

{One paragraph: what this project is and what was extracted.}

## Quick Lookup Guide

| I need to know... | Read this file |
|---|---|
| {common question 1} | {file path} |
| {common question 2} | {file path} |
| ... | ... |

## Directory Structure

{Annotated tree of output_dir with one-line descriptions per file.}

## Module Codes (if multi-module)

| Code | Module | Elements | Status |
|------|--------|----------|--------|
| ... | ... | ... | ... |

## How to Use This Corpus

### To verify a specific element:
1. {step}
2. {step}

### To build a module:
1. {step}
2. {step}

### Element ID Convention
{Explain the ID scheme used in this contract.}
```

**Population rules:**
- Quick Lookup: One row per major artifact type produced (inventory, catalogs, fixtures, BDD, schemas, etc.)
- Directory Structure: Auto-generated from actual output directory contents
- Module Codes: From CFL module groupings
- How-to guides: Tailored to project type (Figma project gets "to verify a design element", codebase project gets "to verify a UI element", etc.)

### Layer 3: Corpus Inventory (CONDITIONAL - 50+ artifacts OR `--inventory` flag)

A detailed file catalog with types, sizes, line counts, and descriptions for every artifact.

**Generate when:** The total artifact count (across all discovery output directories) exceeds 50 files, OR the user explicitly requests it with `--inventory`, OR the project involves a legacy migration with multiple extraction layers.

**Skip when:** Artifact count is below 50 and no explicit request. The Knowledge Map's directory structure provides sufficient navigation for smaller projects.

**Action:** Generate `{output_dir}/CORPUS-INVENTORY.md` with:

```markdown
# {Project Name} - Corpus Inventory

**Generated:** {date}
**Total Files:** {count}
**Total Size:** {size}

## Location 1: {path}

| File | Type | Size | Lines | Purpose |
|------|------|------|-------|---------|
| ... | ... | ... | ... | ... |

## Key Statistics

| Dimension | Value |
|-----------|-------|
| Total elements | {N} |
| API routes | {N} |
| ... | ... |
```

**Population rules:**
- Auto-generated by scanning the output directories
- File sizes and line counts from filesystem metadata
- Purpose column inferred from file names and discovery phase that produced them
- Group by output directory location

### Conditional Generation Summary

| Layer | Artifact | Condition | Cost to Generate |
|-------|----------|-----------|-----------------|
| 1. Source of Truth Stack | Update to CLAUDE.md | **ALWAYS** | ~30 seconds |
| 2. Agent Knowledge Map | `AGENT-KNOWLEDGE-MAP.md` | 15+ files OR multi-module OR requested | ~2 minutes |
| 3. Corpus Inventory | `CORPUS-INVENTORY.md` | 50+ artifacts OR `--inventory` flag OR legacy migration | ~3 minutes |

### Integration with Downstream Skills

| Downstream Skill | Layer 1 | Layer 2 | Layer 3 |
|-----------------|---------|---------|---------|
| `/build` | Reads Source of Truth Stack to find specs | Uses Knowledge Map to locate module-specific files | N/A |
| `/documentation` | Reads Source of Truth Stack to find requirements | Uses Knowledge Map for cross-references | N/A |
| `/qa` | Reads Source of Truth Stack to find quality evidence | Uses Knowledge Map to find BDD scenarios and fixtures | N/A |
| `/contract-verify` | Reads Source of Truth Stack to find enforcement files | Uses Knowledge Map to locate per-module verification | May reference Inventory for completeness audit |
| Orchestration layer (if any) | Layer 1 pushed as project context | Linked from project context | N/A |

---

## Comparison Mode (Phases 3-7)

**These phases only run when `--compare <target>` is specified.**

### Phase 3: TARGET EXTRACT

Same as Phase 0 but for the target system. Use the appropriate extraction strategy for the target type.

Output: `{output_dir}/target-inventory.md`

### Phase 4: MAP

Create the gap matrix.

#### 1:1 Mapping

For every CFL entry, determine:

| Mapping Type | Meaning |
|---|---|
| **1:1 Match** | Source item maps to target item |
| **1:N Split** | Source item split into multiple target items |
| **N:1 Merge** | Multiple source items merged into one target |
| **Renamed** | Same feature, different name |
| **Restructured** | Same data, different UI structure |
| **Source Only** | In source, not in target (gap) |
| **Target Only** | In target, not in source (orphan) |

#### Gap Categorization

| Category | Definition |
|---|---|
| **MISSING** | In source, not in target at all |
| **HIDDEN** | In target code but not rendered in UI |
| **RENAMED** | Same data, different name |
| **RESTRUCTURED** | Same data, different structure |
| **DEGRADED** | Present but functionally worse |
| **PERM-GAP** | Feature exists, access control not enforced |
| **WIRE-GAP** | UI exists but not connected to data |
| **VAL-GAP** | Source validates, target doesn't |
| **BEHAV-GAP** | Same field, different logic/defaults |
| **ORPHANED** | In target but not in source |

#### Severity Assignment

| Severity | Criteria |
|---|---|
| **P0** | Data loss, security breach, audit compliance failure |
| **P1** | User workflow broken, no workaround |
| **P2** | Degraded experience, workaround exists |
| **P3** | Cosmetic, minor inconvenience |

**Severity escalation rules:**
- WIRE-GAP is minimum P1 (UI exists but doesn't work)
- WIRE-GAP that overwrites data with defaults is P0 (data loss)
- PERM-GAP on sensitive data is P0 (security)
- MISSING feature that blocks a core workflow is P1

#### Verification Plan

For every CFL entry, generate verification criteria based on item type:

| Check | Form Fields | List Columns | Tabs | Actions | Endpoints |
|---|---|---|---|---|---|
| **V-RENDER** | Yes | Yes | Yes | Yes | No |
| **V-LOAD** | Yes (edit) | Yes (data) | Yes (content) | No | No |
| **V-SAVE** | Yes | No | No | Yes (effect) | Yes |
| **V-ROUNDTRIP** | Yes | No | No | No | Yes |
| **V-PERMISSION** | If gated | If gated | If gated | If gated | If auth'd |
| **V-STATE** | If conditional | If conditional | If conditional | If conditional | No |
| **V-ERROR** | If validated | No | No | Yes | Yes |
| **V-ACCESSIBILITY** | Deep tier | Deep tier | Deep tier | Deep tier | No |

Output: `{output_dir}/gap-matrix.md` + `{output_dir}/verification-plan.md`

### Phase 5: VERIFY [Standard + Deep]

Execute the verification plan.

**Decision rules:**

| Result | Classification |
|---|---|
| All applicable checks pass | VERIFIED PRESENT |
| V-RENDER passes but V-LOAD fails | WIRE-GAP |
| V-RENDER passes but V-SAVE fails | WIRE-GAP |
| V-RENDER fails | MISSING or HIDDEN |
| V-PERMISSION fails | PERM-GAP |
| V-STATE fails | BEHAV-GAP |
| V-ERROR fails | VAL-GAP |
| Check is INFEASIBLE | UNVERIFIED (with reason) |

**Critical rule:** "Element exists in the DOM" is NOT sufficient for VERIFIED PRESENT. A field that renders but doesn't load or save is a WIRE-GAP.

Output: `{output_dir}/verification-report.md` + `{output_dir}/evidence/`

### Phase 6: ADVERSARIAL [Deep Tier Only]

**Independent 3-pass review** (run by a second-model review tool if you have one, otherwise a fresh agent with no context from the extraction):
1. **False Negatives** - Source items missing from CFL
2. **False Positives** - Items marked PRESENT that are broken
3. **Wiring Verification** - Data flow from UI to database

**Truthfulness gate prompt:**
```
"Validate CFL completeness, mapping accuracy,
 verification evidence, semantic precision, severity calibration"
```

### Phase 7: TRIAGE [All Tiers]

Group gaps by remediation effort:

| Group | Criteria |
|---|---|
| **Quick Fix** | Single file, < 30 min |
| **Feature Work** | Multi-file, < 1 day |
| **Architectural** | Requires design decision or major refactor |

Route to downstream skills:
- P0 WIRE-GAP → `/build` immediately (bugs)
- P1 MISSING → `/documentation` → `/build` (needs PRD)
- P1 PERM-GAP → `/documentation` (needs permission design)
- P2-P3 → Backlog

Output: `{output_dir}/DISCOVERY-REPORT.md` (final merged report)

---

## Phase 0.6: Completeness Extensions

**Run after base extraction (Phases 0-2) to close behavioral, permission, and state-dependent gaps that structural extraction misses.**

Structural extraction captures what exists in the DOM. But 100% completeness requires understanding behavior, permissions, conditional rendering, and API contracts. These extensions close those gaps.

### When to Run

After Phase 2 produces a contract, ask: "Does this contract cover business rules, role-specific visibility, conditional rendering, and API behavior?" If any answer is no, run the applicable extensions.

### Extension A: Business Rules Extraction

**Goal:** Extract every validation rule, field interdependency, and behavioral constraint from the source system.

**Method:**
1. Parse server-side validation rules (e.g. `form_validation` in PHP, Zod schemas in JS, Django validators)
2. Parse model-level validation (save hooks, pre-save validation, DB constraints)
3. Parse client-side validation (JS `onsubmit`, `onblur`, field masks, regex patterns)
4. Map each rule to its corresponding contract element
5. Populate `behavioral_probes` for every form field element (0 nulls allowed)

**Output:** `{output_dir}/BUSINESS-RULES-CATALOG.json` with schema:
```json
{
  "element_id": "F-001",
  "field_label": "Company Name",
  "rules": [
    { "type": "required", "source": "server", "location": "controllers/Companies.php:45" },
    { "type": "max_length", "value": 255, "source": "client", "location": "views/companies/add.php:89" }
  ],
  "interdependencies": ["F-002 required when F-001 is 'Other'"],
  "behavioral_probes": { "on_empty": "validation error", "on_max_length": "truncated silently" }
}
```

### Extension B: API Contract Extraction

**Goal:** Document the complete API contract for every route in the source system.

**Method:**
1. Map all routes (controller methods, route definitions)
2. Extract permission guards per route (middleware, role checks, session validation)
3. Document request format (required params, optional params, body schema)
4. Document response format (success shape, error shape, status codes)
5. Document side effects (emails sent, records created, audit log entries)
6. Cross-reference with target system's BFF/API layer

**Output:** `{output_dir}/API-CONTRACTS.json` with per-route contracts.

### Extension C: Multi-Role Extraction

**Goal:** Crawl the application from multiple user role perspectives to document per-element visibility.

**Method:**
1. Create test accounts for each role (admin, inspector, company, etc.)
2. Run the crawler once per role against the same module set
3. Compare element visibility across roles
4. Document which elements are role-gated and the gating mechanism

**Output:** `{output_dir}/ROLE-VISIBILITY-MATRIX.json` - every contract element x every role = visible/hidden/modified.

**Prerequisite:** Test accounts must exist in the application. Create them before running.

### Extension D: Condition Catalog

**Goal:** Categorize every conditional rendering rule and map it to contract elements.

**Method:**
1. Parse all view conditionals (PHP `if/else`, JS ternary, v-if, ng-if, conditional class names)
2. Categorize each: role-based, status-based, data-state, feature-flag, permission, temporal
3. Map each conditional to the element(s) it affects
4. Validate top 50 highest-impact conditionals against the live app

**Output:** `{output_dir}/CONDITION-CATALOG.json` with per-conditional entries.

### Extension E: Drift Detector

**Goal:** Detect changes in the source system since the contract was created.

**Output:** `drift-detector.sh` - reruns extraction on configurable modules and diffs against the stored baseline.

### Extension F: Evidence Upgrade

**Goal:** Reduce MANUAL evidence by extending crawler capabilities to handle previously uncrawlable patterns.

**Output:** Updated source inventory with MANUAL elements upgraded to CRAWLER-VERIFIED where possible. Remaining MANUAL elements documented with reasons.

### Extension G: Edge-Case Fixtures

**Goal:** Add production-realistic edge-case test data (Unicode, max-length, null states, orphaned records, boundary dates, large collections, status transitions).

**Output:** `{output_dir}/golden-fixtures-edge-cases.json` - at least 3 edge-case fixtures per entity type.

### Extension H: Workflow Mapping

**Goal:** Document multi-step user workflows that cross module boundaries. Element parity alone does not guarantee workflow parity.

**Output:** `{output_dir}/WORKFLOW-MAP.md` - step-by-step flows with modules, elements, and API calls at each step. Gaps where element parity does not equal workflow parity.

### Quality Gate for Extensions

Every extension deliverable must pass:
1. Programmatic validation (schema checks, count verification, 0 null fields)
2. Independent review - multi-model consensus if you have a second-model review tool, otherwise a fresh-agent audit
3. Cross-reference against the base contract for consistency

---

## Lessons Learned

1. **Extraction before criteria.** QA criteria derived from incomplete extraction miss fields. The Companies module missed Logo upload, Disable field, a niche certification field, and conflated Notes because criteria came from a handoff doc, not exhaustive extraction.

2. **Background agents must block.** Three agents produced the right data but finished after QA was done. Their output was "supplementary" - too late. Phase 0's hard gate prevents this.

3. **Visual does not equal functional.** A field that renders is not a field that works. Logo had an upload widget that never sent the file. SuperAdmin/Manager/Inspector rendered but didn't pre-populate and sent zeros on save. V-LOAD, V-SAVE, V-ROUNDTRIP checks exist because of this.

4. **Names are not identity.** "Notes" textarea under First Contact is not the same as Notes tab with TinyMCE. Feature signatures and canonicalization exist because of this.

5. **Default overwrites are data loss.** A form that initializes blank and sends `0` or `''` on save will overwrite real data. V-SAVE must verify the value sent is real, not a default.

6. **Permission gaps are invisible.** PHP had 49 permission keys for companies. React had zero. This can't be caught by visual QA - it requires code-level extraction.

7. **90% of Figma drift is prompt-fixable.** Most drift isn't MCP failures or context limits. It's Claude filtering, assuming, or approximating. The 11 extraction rules exist because of this.

8. **Golden tests don't catch broken apps.** One app passed all golden tests with 0 errors but had wrong icons, broken preferences, and missing assets. Validation safeguards in the downstream build skill catch what tests miss.

9. **MCP extraction is a fast first pass, not ground truth.** The Figma MCP returns pre-processed CSS-like specs that are often approximate. One extraction had wrong flag sizes (28x20 vs actual 19x14), missing line heights (returned "normal" instead of computed px), approximate column positions, and "implied" typography values. The REST API returned exact values in every case. Always follow MCP extraction with REST API verification (Phase 1.75).

10. **Multi-fill elements need layer-by-layer extraction.** One hover overlay had TWO solid fills stacked (#F2F2F4 bottom, #F6F6F8 top). The MCP described this as "semi-transparent highlight" - wrong. The REST API `fills` array reveals exact per-layer data with stacking order. Top fill wins for opaque layers.

11. **Compute line heights from the API, don't accept "normal".** Figma's "Auto" line height maps to CSS `line-height: normal`, but the actual computed value varies by font/size/weight. The REST API `lineHeightPx` field gives exact values (e.g., Inter 12px Regular = 14.52px). These are essential for pixel-perfect spacing.

12. **Distinguish extraction gaps from design gaps.** Model audits will flag "missing hover states" and "missing loading states" as P0 blockers. These are valid findings but are NOT extraction failures - the designs simply don't include them. The correct response is to document as "Developer Decisions Required" with clear ownership, not to re-extract. One project had 21 such items - all design decisions, zero extraction gaps.

13. **Frame-relative coordinates require manual calculation.** The Figma REST API returns `absoluteBoundingBox` (global canvas position), not frame-relative. You must subtract the parent frame's x/y to get usable layout positions. This is easy to miss and produces nonsensical coordinates if forgotten.

14. **Divider-to-divider column widths are more reliable than text widths.** One table had 11 columns. Text bounding boxes give the content width but not the column width. Vertical LINE/VECTOR nodes mark the actual column boundaries. Calculate column width = next_divider_x - current_divider_x.

15. **Static frame extraction captures pixels but not purpose.** One project's 13 design fidelity gaps fell into 5 categories: behavioral intent missing (40% - flags were decorative instead of clickable, a category label was static instead of dynamic), semantic imprecision (20% - a filter label approximated instead of exhaustively defined), negative constraints missing (15% - clock icon got button-like styling because "no border" was never stated), build drift (20% - contract correct but code didn't match), and asset fabrication (5% - warning icon invented instead of extracted from Figma). Every text element needs data-binding documented. Every interactive element needs click/hover/focus behavior. Every visual element needs explicit negative constraints. Every domain term needs exhaustive enumeration. Every icon needs a Figma node ID. These are correctness requirements, not polish.

16. **Behavioral extraction MUST happen in the initial pass, not as a retrofit.** One extraction produced a structurally complete contract (98 CFL entries, 10/10 audit) but missed behavioral intent entirely. This caused 13 design fidelity gaps during the build. A full retrofit session was needed to add behavioral bindings, semantic definitions, and negative constraints. Had Steps 0.2c and 0.2d been part of the initial extraction, the gaps would have been caught before any code was written. Rule: if the contract doesn't have Behavioral Bindings, Semantic Definitions, and Negative Constraints sections, it is NOT ready for build, regardless of audit score. Phase 1.5 must explicitly check for these sections.

17. **Keep Figma tokens fresh before starting extraction sessions.** One interaction-contracts pass was downgraded to code-only because the Figma token expired mid-session. Code analysis finds implemented states but cannot discover missing states (hover variants, disabled variants, error states that exist in Figma but not yet in code). Always verify token validity in Phase -1 (Scope) and have a refresh path ready. If the token fails mid-session, pause extraction and label any interaction contracts as "unverified vs Figma" until rechecked.

18. **Phase 1.9 (Contract Integrity Audit) is not optional for Standard tier.** One contract passed Phase 1.5 (spot check audit) but had significant gaps in behavioral, semantic, and asset coverage that Phase 1.9's bidirectional completeness check would have caught. Phase 1.5 validates that extracted values are correct. Phase 1.9 validates that all values were extracted. If Phase 1.9 is skipped, the contract should be downgraded to Quick tier and cannot feed `/figma-build` or `/build`.

19. **Documentation layers must scale with corpus size.** A 450+ artifact corpus was unnavigable until a 3-layer documentation system was added: Source of Truth Stack (routing table in CLAUDE.md), Agent Knowledge Map (navigation guide), and Corpus Inventory (raw file catalog). A multi-model review confirmed: Layer 1 is universally valuable, Layer 2 matters at 15+ files, Layer 3 only at 50+ artifacts or for legacy migrations. The generalizable insight is progressive disclosure - not the specific layer count. Phase 2.5 implements this with conditional generation thresholds.

---

## Relationship to Other Skills

```
/discovery ──→ produces contract
    │
    ├──→ /figma-build              (consumes contract, builds code from Figma designs)
    ├──→ /build              (consumes contract, builds features from specs/code)
    ├──→ /documentation      (consumes contract, writes PRDs from requirements)
    └──→ standalone          (contract is the deliverable)

/discovery --compare ──→ produces gap report
    │
    ├──→ /build              (consumes gap report, fixes gaps)
    └──→ /documentation      (consumes gap report, writes remediation PRDs)
```

Discovery is the foundational extraction skill. It replaces ad-hoc "read the source and start building" with "extract everything, audit, produce contract, then build."

---

## Output File Naming

All outputs go to `{project_root}/discovery/` (or `{project_root}/modules/{module_name}/discovery/` if module-scoped):

**Extraction mode:**
```
discovery/
├── scope.md                   # Phase -1
├── source-inventory.md        # Phase 0
├── extraction-log.md          # Phase 0: agent completion log
├── canonical-feature-list.md  # Phase 1
├── audit-result.md            # Phase 1.5
├── CONTRACT.md                # Phase 2: the binding contract
├── AGENT-KNOWLEDGE-MAP.md     # Phase 2.5: navigation guide (if 15+ files or multi-module)
└── CORPUS-INVENTORY.md        # Phase 2.5: file catalog (if 50+ artifacts or --inventory)
```

**Always updated (not in discovery/ directory):**
```
{project_root}/CLAUDE.md       # Phase 2.5: Source of Truth Stack table added/updated
```

**Comparison mode (additional files):**
```
discovery/
├── target-inventory.md        # Phase 3
├── gap-matrix.md              # Phase 4
├── verification-plan.md       # Phase 4
├── verification-report.md     # Phase 5
├── verification-summary.md    # Phase 5
├── triage-summary.md          # Phase 7
├── DISCOVERY-REPORT.md        # Final merged report
└── evidence/                  # Screenshots, snapshots, payloads
```
