import { describe, expect, it } from 'vitest';
import {
  countIdentifiers,
  MAX_INPUT_LENGTH,
  MAX_LINES,
  summarizeResults,
  validateBatch,
} from '../src/validation';

const make = (
  listing = 'U',
  industry = '62010',
  state = 'KA',
  year = '2021',
  type = 'PTC',
  reg = '000001',
) => listing + industry + state + year + type + reg;
const validate = (input: string) => validateBatch(input, 2026).results[0]!;

describe('format validation with synthetic identifiers', () => {
  it.each([
    ['U', 'PTC', 'Unlisted', 'Private limited company'],
    ['L', 'PLC', 'Listed', 'Public limited company'],
    ['U', 'OPC', 'Unlisted', 'One Person Company'],
    ['U', 'GOI', 'Unlisted', 'Central Government company'],
    ['U', 'SGC', 'Unlisted', 'State Government company'],
    ['U', 'FTC', 'Unlisted', 'Private limited foreign company incorporated in India'],
    ['U', 'FLC', 'Unlisted', 'Public limited foreign company incorporated in India'],
    ['U', 'ULL', 'Unlisted', 'Public unlimited company'],
    ['U', 'GAP', 'Unlisted', 'Public company limited by guarantee'],
  ])('decodes %s %s', (listing, type, label, classification) => {
    expect(validate(make(listing, '62010', 'KA', '2021', type))).toMatchObject({
      kind: 'CIN',
      valid: true,
      category: 'recognised',
      details: {
        listing: label,
        companyType: classification,
        registration: '000001',
        industry: '62010',
        state: 'Karnataka',
        year: '2021',
      },
    });
  });
  it('allows historical and unrecognised well-formed codes with warnings', () => {
    expect(validate(make('U', '00000', 'OR')).warnings[0]).toMatch(/historical/);
    expect(validate(make('U', '62010', 'ZZ', '1899', 'XYZ'))).toMatchObject({
      valid: true,
      category: 'review',
      unrecognisedCodes: ['State code ZZ', 'Company type XYZ'],
      warnings: [
        expect.stringContaining('state code ZZ'),
        expect.stringContaining('company type XYZ'),
      ],
    });
  });
  it('recognises the historical TZ segment recorded in the MCA chit fund list', () => {
    expect(validate(make('U', '65992', 'TZ', '1985', 'PTC', '001690'))).toMatchObject({
      category: 'recognised',
      details: { state: 'Tamil Nadu' },
      warnings: [expect.stringContaining('historical')],
    });
  });
  it('reports the position and correction of every malformed CIN segment', () => {
    const result = validate(make('Q', '6A010', '1A', '20A1', '1TC', '0O0001'));
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual([
      expect.stringContaining('Character 1'),
      expect.stringContaining('2–6'),
      expect.stringContaining('7–8'),
      expect.stringContaining('9–12'),
      expect.stringContaining('13–15'),
      expect.stringContaining('16–21'),
    ]);
    expect(validate(make().slice(0, -1)).errors).toContainEqual(
      expect.stringContaining('exactly 21'),
    );
    expect(validate(make('U', '62010', 'KA', '0000')).errors[0]).toMatch(/incorporation year/);
    expect(validate(make('U', '62010', 'KA', '2027')).errors[0]).toMatch(/future/);
  });
  it('decodes LLPIN without inventing metadata', () => {
    expect(validate('ABC-0012')).toMatchObject({
      kind: 'LLPIN',
      valid: true,
      details: {
        listing: 'Not encoded in LLPIN',
        state: 'Not encoded in LLPIN',
        year: 'Not encoded in LLPIN',
        industry: 'Not encoded in LLPIN',
        registration: 'ABC-0012',
      },
    });
    expect(validate('ABC0012').errors).toEqual([expect.stringContaining('hyphen')]);
    expect(validate('ABC1-012').errors).toContainEqual(expect.stringContaining('hyphen'));
    expect(validate('AB1-012X').errors).toEqual([
      expect.stringContaining('three letters'),
      expect.stringContaining('four digits'),
    ]);
    expect(validate('ABC--012').errors).toContainEqual(expect.stringContaining('exactly one'));
    expect(validate('ABC-012').errors).toContainEqual(expect.stringContaining('exactly eight'));
  });
  it('keeps original input and detects duplicates across newline styles', () => {
    const input = make() + '\r\n\n aBc-0123 \rABC-0123';
    expect(countIdentifiers(input)).toBe(3);
    expect(validateBatch(input).results).toMatchObject([
      { line: 1, duplicateOf: null },
      { line: 3, original: ' aBc-0123 ', normalized: 'ABC-0123', normalizedChanged: true },
      { line: 4, duplicateOf: 3 },
    ]);
  });
  it('returns targeted whitespace, Unicode and character diagnostics', () => {
    expect(validate('ABC–0123').errors).toContainEqual(expect.stringContaining('Unicode'));
    expect(validate('ABC 0123').errors).toContainEqual(expect.stringContaining('whitespace'));
    expect(validate('<script>example</script>').errors).toContainEqual(
      expect.stringContaining('unexpected'),
    );
    expect(validate('abc').kind).toBe('Unknown');
  });
  it('keeps invisible input as evidence and separates the four categories', () => {
    const items = [
      'L17110MH1973PLC019786',
      'AAA-1234',
      make('U', '62010', 'ZZ'),
      'AAA–1234',
      '\u00a0',
      '\u200b',
      'AAA-12\u200f34',
      'ＡＡＡ-１２３４',
      '😃',
      ' aaa-1234 ',
    ];
    const result = validateBatch(items.join('\n'), 2026);
    expect(countIdentifiers(items.join('\n'))).toBe(items.length);
    expect(result.results.map((row) => row.category)).toEqual([
      'recognised',
      'recognised',
      'review',
      'invalid',
      'unknown',
      'unknown',
      'invalid',
      'unknown',
      'unknown',
      'recognised',
    ]);
    expect(result.results.map((row) => row.original)).toEqual(items);
    expect(result.results[4]?.errors).toContainEqual(expect.stringContaining('nonbreaking'));
    expect(result.results[5]?.errors).toContainEqual(expect.stringContaining('invisible'));
    expect(result.results[9]?.duplicateOf).toBe(2);
    expect(summarizeResults(result.results)).toEqual({
      total: 10,
      valid: 4,
      recognised: 3,
      review: 1,
      invalid: 6,
      unknown: 4,
      companies: 2,
      llps: 4,
      duplicates: 1,
    });
  });
  it('preserves leading digits across 100 generated registration numbers', () => {
    const values = Array.from({ length: 100 }, (_, n) => String(n * 107).padStart(6, '0'));
    const results = validateBatch(
      values.map((reg) => make('U', '00000', 'MH', '2024', 'PTC', reg)).join('\n'),
    ).results;
    expect(results.map((row) => row.details.registration)).toEqual(values);
    expect(results.every((row) => row.category === 'recognised' && row.duplicateOf === null)).toBe(
      true,
    );
  });
  it('accepts 500 and 1,000 identifiers and rejects empty or oversized batches', () => {
    for (const count of [500, MAX_LINES]) {
      const ids = Array.from({ length: count }, (_, index) =>
        make('U', '62010', 'KA', '2021', 'PTC', String(index).padStart(6, '0')),
      );
      expect(validateBatch(ids.join('\n')).results).toHaveLength(count);
    }
    expect(validateBatch(' \n\t').error).toMatch(/at least one/);
    expect(
      validateBatch(
        Array(MAX_LINES + 1)
          .fill('AAA-0123')
          .join('\n'),
      ).error,
    ).toMatch(/1,000/);
    expect(validateBatch('A'.repeat(MAX_INPUT_LENGTH + 1)).error).toMatch(/100,000/);
  });
});
