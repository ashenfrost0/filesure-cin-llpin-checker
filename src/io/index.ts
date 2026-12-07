import {
  countIdentifiers,
  MAX_INPUT_LENGTH,
  MAX_LINES,
  type ValidationResult,
} from '../validation';

export const MAX_FILE_BYTES = 1024 * 1024;
const csvHeaders = [
  'Line',
  'Original input',
  'Normalised identifier',
  'Classification',
  'Format',
  'Listing',
  'Industry code',
  'State or union territory',
  'Incorporation year',
  'Company type',
  'Registration or LLP identifier',
  'Duplicate of line',
  'Normalisation applied',
  'Errors',
  'Warnings',
];
const textPrefix = 'Text: ';

// The prefix stays visible as ordinary text in spreadsheet software.
// Escape the prefix itself so a full results CSV can be imported losslessly.
function csvCell(value: string | number): string {
  let text = String(value);
  if (/^\s*[=+@\-＝＋＠－]|^\s*[\t\r\n]|^0\d/.test(text) || text.startsWith(textPrefix)) {
    text = textPrefix + text;
  }
  return '"' + text.replaceAll('"', '""') + '"';
}

export function createCsv(rows: readonly ValidationResult[]): string {
  const records = rows.map((row) => [
    row.line,
    row.original,
    row.normalized,
    row.kind,
    row.valid ? 'Valid' : 'Invalid',
    row.details.listing,
    row.details.industry,
    row.details.state,
    row.details.year,
    row.details.companyType,
    row.details.registration,
    row.duplicateOf ?? '',
    row.normalizedChanged ? 'Yes' : 'No',
    row.errors.join(' | '),
    row.warnings.join(' | '),
  ]);
  return (
    '\uFEFF' + [csvHeaders, ...records].map((record) => record.map(csvCell).join(',')).join('\r\n')
  );
}

export function createReport(rows: readonly ValidationResult[]): string {
  return JSON.stringify(
    {
      application: 'FileSure CIN & LLPIN Checker',
      generatedAt: new Date().toISOString(),
      scope:
        'Local format validation only. Company or LLP existence and current status require an MCA registry lookup.',
      summary: {
        total: rows.length,
        valid: rows.filter((row) => row.valid).length,
        invalid: rows.filter((row) => !row.valid).length,
        companies: rows.filter((row) => row.kind === 'CIN').length,
        llps: rows.filter((row) => row.kind === 'LLPIN').length,
        duplicates: rows.filter((row) => row.duplicateOf !== null).length,
      },
      results: rows,
    },
    null,
    2,
  );
}

function download(contents: string, name: string, type: string): void {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  // Keep the URL available until the browser's download task has started.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportCsv(rows: readonly ValidationResult[]): void {
  download(createCsv(rows), 'filesure-format-results.csv', 'text/csv;charset=utf-8');
}

export function exportReport(rows: readonly ValidationResult[]): void {
  download(createReport(rows), 'filesure-validation-report.json', 'application/json');
}

// The importer accepts comma delimiters, doubled quotes and quoted multiline notes.
// Only one physical line is allowed in the selected identifier field.
function* csvRecords(text: string): Generator<string[]> {
  let record: string[] = [];
  let field = '';
  let quoted = false;
  let closed = false;
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (quoted) {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = false;
        closed = true;
      }
    } else if (char === ',' || char === '\r' || char === '\n') {
      record.push(field);
      field = '';
      closed = false;
      if (record.length > 64) throw new Error('Keep the CSV within 64 columns.');
      if (char !== ',') {
        if (char === '\r' && text[i + 1] === '\n') i++;
        yield record;
        record = [];
      }
    } else if (char === '"' && field === '' && !closed) {
      quoted = true;
    } else {
      if (closed || char === '"')
        throw new Error('Check the CSV quotes. Double any quotes inside a quoted field.');
      field += char;
    }
  }
  if (quoted) throw new Error('Close the unterminated quoted field in the CSV.');
  if (record.length >= 64) throw new Error('Keep the CSV within 64 columns.');
  if (record.length || field || closed) yield [...record, field];
}

function readCsv(text: string): string {
  const lines: string[] = [];
  let columns = 0;
  let column = 0;
  let ownExport = false;
  let length = 0;
  for (const row of csvRecords(text)) {
    if (!columns) {
      if (row.length === 1 && !row[0]?.trim()) continue;
      columns = row.length;
      const names = row.map((name) => name.trim().toLowerCase());
      const supported = ['original input', 'identifier', 'original'];
      const matches = names.flatMap((name, index) => (supported.includes(name) ? [index] : []));
      if (matches.length > 1) throw new Error('Use a single identifier column in the CSV header.');
      if (matches.length) {
        column = matches[0]!;
        ownExport = columns === csvHeaders.length && csvHeaders.every((name, i) => name === row[i]);
        continue;
      }
      if (columns !== 1)
        throw new Error('Add an Identifier column header or use a single-column CSV.');
    }
    // Permit blank rows in a multi-column file while retaining their relative positions.
    const blankRow = row.length === 1 && row[0] === '';
    if (!blankRow && row.length !== columns)
      throw new Error('Give every CSV row the same number of columns as the first row.');
    let value = row[column] ?? '';
    if (/[\r\n]/.test(value))
      throw new Error('Put each identifier on one line. It cannot contain a quoted line break.');
    if (ownExport && value.startsWith(textPrefix)) value = value.slice(textPrefix.length);
    length += value.length + (lines.length ? 1 : 0);
    if (length > MAX_INPUT_LENGTH)
      throw new Error(
        `Limit the extracted input to ${MAX_INPUT_LENGTH.toLocaleString('en-IN')} characters.`,
      );
    lines.push(value);
  }
  return lines.join('\n');
}

export async function importIdentifiers(file: File): Promise<string> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (!file.name.includes('.') || (extension !== 'csv' && extension !== 'txt')) {
    throw new Error('Choose a .txt or .csv file.');
  }
  if (file.size > MAX_FILE_BYTES) throw new Error('Choose a file of 1 MiB or less.');
  const allowedTypes = ['', 'text/plain', 'application/octet-stream'];
  if (extension === 'csv')
    allowedTypes.push(
      'text/csv',
      'application/csv',
      'application/vnd.ms-excel',
      'text/comma-separated-values',
    );
  const mime = file.type.split(';')[0]?.toLowerCase() ?? '';
  if (!allowedTypes.includes(mime))
    throw new Error('Save the file as plain UTF-8 text or CSV before importing it.');
  const bytes = await file.arrayBuffer();
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('Save the file with UTF-8 encoding before importing it.');
  }
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if ((c < 32 && c !== 9 && c !== 10 && c !== 13) || (c >= 127 && c <= 159)) {
      throw new Error(
        'The file contains binary or control characters. Use a plain-text list of identifiers.',
      );
    }
  }
  const input = extension === 'csv' ? readCsv(text) : text.replace(/\r\n?/g, '\n');
  if (input.length > MAX_INPUT_LENGTH)
    throw new Error(`Limit the input to ${MAX_INPUT_LENGTH.toLocaleString('en-IN')} characters.`);
  const count = countIdentifiers(input);
  if (!count)
    throw new Error('The file has no identifiers. Add at least one identifier on its own line.');
  if (count > MAX_LINES)
    throw new Error(`Import at most ${MAX_LINES.toLocaleString('en-IN')} identifiers at a time.`);
  return input;
}
