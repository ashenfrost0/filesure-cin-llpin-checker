import { companyTypes, historical, states } from './codes';

export const MAX_LINES = 1000;
export const MAX_INPUT_LENGTH = 100_000;
const missing = '—';
const notEncoded = 'Not encoded in LLPIN';
const linesOf = (input: string) => input.split(/\r\n|\n|\r/);
const hasInput = (line: string) => /[^ \t]/.test(line);
const formatControls = /\p{Cf}/u;

export type ValidationCategory = 'recognised' | 'review' | 'invalid' | 'unknown';
export const categoryLabels = {
  recognised: 'Valid format',
  review: 'Valid structure · Verify codes',
  invalid: 'Invalid format',
  unknown: 'Unknown identifier type',
} satisfies Record<ValidationCategory, string>;

export interface ValidationResult {
  line: number;
  original: string;
  normalized: string;
  kind: 'CIN' | 'LLPIN' | 'Unknown';
  valid: boolean;
  category: ValidationCategory;
  errors: string[];
  warnings: string[];
  unrecognisedCodes: string[];
  normalizedChanged: boolean;
  duplicateOf: number | null;
  details: Record<
    'listing' | 'industry' | 'state' | 'year' | 'companyType' | 'registration',
    string
  >;
}

export function countIdentifiers(input: string) {
  return linesOf(input).filter(hasInput).length;
}

function classify(id: string): ValidationResult['kind'] {
  if (/^[A-Z][0-9]{3}/.test(id) || (id.length === 21 && /^[A-Z][0-9]/.test(id))) return 'CIN';
  if (
    /^[A-Z]{3}[\d\s-]/.test(id) ||
    /^[A-Z]{2}[A-Z0-9]-/.test(id) ||
    /^[A-Z]{3}[^\r\n]{0,3}[0-9]{4}$/u.test(id)
  )
    return 'LLPIN';
  return 'Unknown';
}

function decodeCin(row: ValidationResult, currentYear: number) {
  const { normalized: id, details, errors, warnings, unrecognisedCodes } = row;
  const [listing, industry, state, year, type, registration] = [
    id.slice(0, 1),
    id.slice(1, 6),
    id.slice(6, 8),
    id.slice(8, 12),
    id.slice(12, 15),
    id.slice(15, 21),
  ];
  if (id.length !== 21)
    errors.push(
      'CIN must contain exactly 21 characters. Check each segment against the format guide.',
    );
  if (listing === 'L' || listing === 'U') details.listing = listing === 'L' ? 'Listed' : 'Unlisted';
  else errors.push('Character 1 must be L (listed) or U (unlisted).');
  if (/^[0-9]{5}$/.test(industry)) details.industry = industry;
  else errors.push('Characters 2–6 must contain five industry-code digits.');
  if (!/^[A-Z]{2}$/.test(state))
    errors.push('Characters 7–8 must contain two state or territory letters.');
  else if (!states[state]) {
    details.state = state;
    unrecognisedCodes.push('State code ' + state);
    warnings.push(
      'Unrecognised state code ' + state + ' at characters 7–8. Verify it in MCA master data.',
    );
  } else {
    details.state = states[state];
    if (historical.has(state)) warnings.push(state + ' is a historical or alternate state code.');
  }
  if (!/^[0-9]{4}$/.test(year) || year === '0000')
    errors.push('Characters 9–12 must represent a four-digit incorporation year.');
  else if (Number(year) > currentYear)
    errors.push('Incorporation year ' + year + ' is in the future. Check characters 9–12.');
  else details.year = year;
  if (!/^[A-Z]{3}$/.test(type))
    errors.push('Characters 13–15 must contain three company-type letters.');
  else if (!companyTypes[type]) {
    details.companyType = type;
    unrecognisedCodes.push('Company type ' + type);
    warnings.push(
      'Unrecognised company type ' + type + ' at characters 13–15. Verify it in MCA master data.',
    );
  } else details.companyType = companyTypes[type];
  if (/^[0-9]{6}$/.test(registration)) details.registration = registration;
  else
    errors.push('Characters 16–21 must contain six registration digits. Preserve leading zeroes.');
}

function decodeLlpin(row: ValidationResult) {
  const { normalized: id, errors } = row;
  row.details = {
    listing: notEncoded,
    industry: notEncoded,
    state: notEncoded,
    year: notEncoded,
    companyType: 'Limited liability partnership',
    registration: missing,
  };
  if (/^[A-Z]{3}[0-9]{4}$/.test(id)) {
    errors.push('Insert a plain hyphen after the first three letters (AAA-0000).');
    return;
  }
  if (id.length !== 8)
    errors.push('LLPIN must contain exactly eight characters, in the form AAA-0000.');
  if (!/^[A-Z]{3}$/.test(id.slice(0, 3)))
    errors.push('Characters 1–3 of an LLPIN must contain three letters.');
  if (id[3] !== '-' || id.split('-').length !== 2) {
    errors.push('Put exactly one plain hyphen at character 4 of the LLPIN.');
  }
  if (!/^[0-9]{4}$/.test(id.slice(4)))
    errors.push('Characters 5–8 of an LLPIN must contain four digits.');
  if (errors.length === 0) row.details.registration = id;
}

export function validateBatch(
  input: string,
  currentYear = new Date().getFullYear(),
): {
  results: ValidationResult[];
  error: string | null;
} {
  if (input.length > MAX_INPUT_LENGTH)
    return { results: [], error: 'Use at most 100,000 characters per batch.' };
  const lines = linesOf(input);
  const count = lines.filter(hasInput).length;
  if (count === 0) return { results: [], error: 'Enter at least one identifier, one per line.' };
  if (count > MAX_LINES) return { results: [], error: 'Use at most 1,000 identifiers per batch.' };

  const firstLines = new Map<string, number>();
  const results: ValidationResult[] = [];
  for (const [offset, original] of lines.entries()) {
    if (!hasInput(original)) continue;
    // Only trim ASCII separators and uppercase ASCII letters, preserving Unicode for diagnosis.
    const normalized = original
      .replace(/^[ \t]+|[ \t]+$/g, '')
      .replace(/[a-z]/g, (letter) => letter.toUpperCase());
    const line = offset + 1;
    const kind = classify(normalized);
    const row: ValidationResult = {
      original,
      normalized,
      kind,
      line,
      valid: false,
      category: 'unknown',
      errors: [],
      warnings: [],
      unrecognisedCodes: [],
      normalizedChanged: original !== normalized,
      duplicateOf: firstLines.get(normalized) ?? null,
      details: {
        listing: missing,
        industry: missing,
        state: missing,
        year: missing,
        companyType: missing,
        registration: missing,
      },
    };
    if (row.duplicateOf === null) firstLines.set(normalized, line);
    if (formatControls.test(normalized))
      row.errors.push(
        'Remove invisible format characters, such as zero-width or bidirectional marks.',
      );
    else if (/[\u0080-\u{10ffff}]/u.test(normalized))
      row.errors.push(
        'Use plain ASCII letters, digits and the LLPIN hyphen. Check for look-alike Unicode characters.',
      );
    if (normalized.includes('\u00a0'))
      row.errors.push(
        'Remove the nonbreaking space. The checker only trims ordinary spaces and tabs.',
      );
    if (/\s/.test(normalized)) row.errors.push('Remove whitespace inside the identifier.');
    if (/[^A-Z0-9\s-]/.test(normalized))
      row.errors.push('Remove unexpected characters using the source identifier as a reference.');
    if (kind === 'CIN') decodeCin(row, currentYear);
    else if (kind === 'LLPIN') decodeLlpin(row);
    else
      row.errors.push('Use a 21-character CIN or an eight-character LLPIN in the form AAA-0000.');
    row.valid = row.errors.length === 0;
    if (row.valid) row.category = row.unrecognisedCodes.length ? 'review' : 'recognised';
    else if (kind !== 'Unknown') row.category = 'invalid';
    results.push(row);
  }
  return { results, error: null };
}

export function summarizeResults(rows: readonly ValidationResult[]) {
  const totals = {
    total: rows.length,
    valid: 0,
    recognised: 0,
    review: 0,
    invalid: 0,
    unknown: 0,
    companies: 0,
    llps: 0,
    duplicates: 0,
  };
  for (const row of rows) {
    if (row.valid) totals.valid++;
    else totals.invalid++;
    if (row.category !== 'invalid') totals[row.category]++;
    if (row.kind === 'CIN') totals.companies++;
    if (row.kind === 'LLPIN') totals.llps++;
    if (row.duplicateOf !== null) totals.duplicates++;
  }
  return totals;
}
