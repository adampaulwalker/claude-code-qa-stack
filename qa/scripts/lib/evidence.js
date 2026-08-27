// lib/evidence.js - Shared evidence_map JSON formatter for CPO gate compatibility
// Outputs JSON matching the browser_evidence, design_fidelity, and excel_inspection gate formats.

export function createEvidenceMap({ screenshots = [], computedStyles = [], domChecks = [], viewportsTested = [], interactions = [], excelSpec = null, source = 'cli' }) {
  const evidence = { source, version: '1.0', timestamp: new Date().toISOString() };

  if (screenshots.length) {
    evidence.screenshots = screenshots.map(s => ({
      path: s.path,
      url: s.url || '',
      viewport: s.viewport || '1280x720',
      description: s.description || ''
    }));
  }

  if (computedStyles.length) {
    evidence.computed_styles = computedStyles.map(s => ({
      selector: s.selector,
      property: s.property,
      expected: s.expected || '',
      actual: s.actual,
      match: s.expected ? s.actual === s.expected : true
    }));
  }

  if (domChecks.length) {
    evidence.dom_checks = domChecks.map(d => ({
      selector: d.selector,
      check: d.check,
      expected: d.expected,
      actual: d.actual,
      match: String(d.actual) === String(d.expected)
    }));
  }

  if (viewportsTested.length) {
    evidence.viewports_tested = viewportsTested;
  }

  if (interactions.length) {
    evidence.interactions = interactions;
  }

  if (excelSpec) {
    evidence.excel_spec = excelSpec;
  }

  return evidence;
}

export function formatOutput(status, evidenceMap, errors = []) {
  return JSON.stringify({
    status: errors.length ? 'partial_success' : 'success',
    errors,
    evidence_map: { browser_evidence: JSON.stringify(evidenceMap) }
  }, null, 2);
}

export function formatExcelOutput(status, excelSpec, filePath, errors = []) {
  return JSON.stringify({
    status: errors.length ? 'partial_success' : 'success',
    errors,
    evidence_map: {
      excel_spec: JSON.stringify(excelSpec),
      excel_file_path: filePath
    }
  }, null, 2);
}
