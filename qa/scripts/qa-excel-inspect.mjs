#!/usr/bin/env node
// qa-excel-inspect.mjs - Inspect Excel file structure
// Usage: node qa-excel-inspect.mjs --file /path/to/file.xlsx
//        [--expected-sheets 'Sheet1,Data,Summary']
//        [--expected-headers 'Name,Email,Phone']
//        [--check-logo] [--min-data-rows 1]
// Output: JSON to stdout with evidence_map format (excel_spec)
// Requires: xlsx package (npm install xlsx)

import { parseArgs } from 'util';
import { readFileSync } from 'fs';
import { formatExcelOutput } from './lib/evidence.js';

let XLSX;
try {
  XLSX = await import('xlsx');
} catch {
  console.error(JSON.stringify({
    status: 'error',
    errors: ['xlsx package not installed. Run: npm install xlsx'],
    evidence_map: {}
  }));
  process.exit(1);
}

const { values: args } = parseArgs({
  options: {
    file: { type: 'string' },
    'expected-sheets': { type: 'string', default: '' },
    'expected-headers': { type: 'string', default: '' },
    'check-logo': { type: 'boolean', default: false },
    'min-data-rows': { type: 'string', default: '1' },
  }
});

const errors = [];

try {
  const workbook = XLSX.readFile(args.file);
  const sheetNames = workbook.SheetNames;

  // Check expected sheets
  const expectedSheets = args['expected-sheets'] ? args['expected-sheets'].split(',').map(s => s.trim()) : [];
  const sheetResults = expectedSheets.map(name => ({
    name,
    exists: sheetNames.includes(name)
  }));

  // Inspect first sheet for headers and data
  const firstSheet = workbook.Sheets[sheetNames[0]];
  const data = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });
  const headers = data.length > 0 ? data[0].map(String) : [];
  const dataRows = data.length > 1 ? data.length - 1 : 0;
  const minDataRows = parseInt(args['min-data-rows'], 10);

  // Check expected headers
  const expectedHeaders = args['expected-headers'] ? args['expected-headers'].split(',').map(h => h.trim()) : [];
  const headerResults = expectedHeaders.map(h => ({
    header: h,
    exists: headers.some(actual => actual.toLowerCase().includes(h.toLowerCase()))
  }));

  // Check for logo (image in cell A1 area)
  let hasLogo = false;
  if (args['check-logo']) {
    const images = firstSheet['!images'] || [];
    hasLogo = images.length > 0;
  }

  // Check header formatting (bold, font color)
  let headerFontBold = null;
  let headerFontColor = null;
  // xlsx doesn't reliably read styles - report as unknown
  // openpyxl (Python) is better for this, but we keep it JS for consistency

  const excelSpec = {
    file: args.file,
    sheets: sheetNames,
    expected_sheets: sheetResults,
    headers,
    expected_headers: headerResults,
    has_logo: hasLogo,
    header_font_bold: headerFontBold,
    header_font_color: headerFontColor,
    min_data_rows: minDataRows,
    actual_data_rows: dataRows,
    data_rows_pass: dataRows >= minDataRows
  };

  // Collect errors
  sheetResults.filter(s => !s.exists).forEach(s => errors.push(`Missing sheet: ${s.name}`));
  headerResults.filter(h => !h.exists).forEach(h => errors.push(`Missing header: ${h.header}`));
  if (dataRows < minDataRows) errors.push(`Expected >= ${minDataRows} data rows, got ${dataRows}`);

  console.log(formatExcelOutput(errors.length ? 'partial_success' : 'success', excelSpec, args.file, errors));
  if (errors.length) process.exit(1);

} catch (err) {
  console.error(JSON.stringify({
    status: 'error',
    errors: [`Failed to read Excel file: ${err.message}`],
    evidence_map: {}
  }));
  process.exit(1);
}
