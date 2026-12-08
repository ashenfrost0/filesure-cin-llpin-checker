import { describe, expect, it } from 'vitest';
import { createCsv, createReport, importIdentifiers, MAX_FILE_BYTES } from '../src/io';
import { MAX_INPUT_LENGTH, MAX_LINES, validateBatch } from '../src/validation';

const syntheticCIN = 'U01234MH2012PTC000123';
const syntheticLLPIN = 'AAA-0123';
const file = (content: string, name = 'data.csv', type = 'text/csv') =>
  new File([content], name, { type });

describe('file import', () => {
  it('preserves meaningful characters and trims only a UTF-8 BOM / normalises newlines', async () => {
    expect(
      await importIdentifiers(file('\uFEFF AAa-0123 \r\nA,B\rC', 'list.TXT', 'text/plain')),
    ).toBe(' AAa-0123 \nA,B\nC');
  });

  it('reads a named input column and respects quoted notes with commas, multiline text and doubled quotes', async () => {
    const input =
      'Note,Identifier\r\n"Two, ""words""\nand a second line",AAA-0123\r\n\r\nNext,BBB-0020';
    expect(await importIdentifiers(file(input))).toBe('AAA-0123\n\nBBB-0020');
  });

  it('accepts headerless single-column CSV, a single empty quoted field and a terminal newline', async () => {
    expect(await importIdentifiers(file('\n"AAA-0123"\n""\nBBB-0020\n'))).toBe(
      'AAA-0123\n\nBBB-0020',
    );
  });

  it('leaves third-party Text: values and meaningful spaces in identifiers intact', async () => {
    expect(await importIdentifiers(file('original input\nText: =1\n A-1 '))).toBe(
      'Text: =1\n A-1 ',
    );
  });

  it.each([
    ['id,note\nA,B', /Identifier column header/],
    ['Identifier,Original\nA,B', /single identifier column/],
    ['Identifier,Note\nA', /same number/],
    ['Identifier\n"AAA\nBBB"', /one line/],
    ['AAA"A', /CSV quotes/],
    ['"AAA"x', /CSV quotes/],
    ['"AAA', /unterminated/],
    [Array(65).fill('field').join(','), /64 columns/],
    [Array(65).fill('field').join(',') + '\n', /64 columns/],
    ['', /no identifiers/],
    ['Identifier\n', /no identifiers/],
    ['Identifier\nA\u0000B', /binary or control/],
    ['Identifier\nA\u0080B', /binary or control/],
  ])('rejects malformed or empty CSV %j', async (raw, reason) => {
    await expect(importIdentifiers(file(raw as string))).rejects.toThrow(reason as RegExp);
  });

  it('accepts common CSV MIME labels, including absent MIME information', async () => {
    for (const type of ['', 'text/plain', 'application/vnd.ms-excel', 'text/csv;charset=utf-8']) {
      expect(await importIdentifiers(file(syntheticLLPIN, 'export.CSV', type))).toBe(
        syntheticLLPIN,
      );
    }
  });

  it('rejects unexpected extension, MIME, invalid UTF-8 and oversize or unreadable inputs', async () => {
    await expect(importIdentifiers(file('A', 'test.csv.exe'))).rejects.toThrow('.txt or .csv');
    await expect(importIdentifiers(file('A', 'txt', ''))).rejects.toThrow('.txt or .csv');
    await expect(importIdentifiers(file('A', 'demo.txt', 'text/html'))).rejects.toThrow(
      'plain UTF-8',
    );
    await expect(importIdentifiers(new File([Uint8Array.of(255)], 'demo.txt'))).rejects.toThrow(
      'UTF-8 encoding',
    );
    await expect(
      importIdentifiers(new File([new Uint8Array(MAX_FILE_BYTES + 1)], 'big.csv')),
    ).rejects.toThrow('1 MiB');
    for (const [name, type] of [
      ['demo.txt', 'text/plain'],
      ['demo.csv', 'text/csv'],
    ] as const) {
      await expect(
        importIdentifiers(file('A'.repeat(MAX_INPUT_LENGTH + 1), name, type)),
      ).rejects.toThrow('characters');
      await expect(
        importIdentifiers(
          file(
            Array(MAX_LINES + 1)
              .fill('A')
              .join('\n'),
            name,
            type,
          ),
        ),
      ).rejects.toThrow('1,000');
    }
  });
});

describe('results exports', () => {
  it('quotes every cell and shields formula starters, leading controls, embedded quotes and zeros', () => {
    for (const source of [
      '=1+2',
      ' +1',
      '-1',
      '@demo',
      '\tABC',
      '  ＠demo',
      '＝0',
      '＋0',
      '－0',
      '00001',
      '\u200B=1',
      '\uFEFF+1',
      ' \u0000plain',
    ]) {
      const csv = createCsv(validateBatch(source).results);
      expect(csv).toContain('"Text: ' + source + '"');
    }
    const csv = createCsv(validateBatch('a,"quoted field"').results);
    expect(csv).toContain('"a,""quoted field"""');
  });

  it('round-trips exact original input from full CSV, including the safety prefix itself', async () => {
    const input = [syntheticCIN, ' aaa-0123 ', '=1', 'Text: =2', '"x,y"', '-1'].join('\n');
    const csv = createCsv(validateBatch(input).results);
    expect(await importIdentifiers(file(csv))).toBe(input);
    const previousHeader = csv.replace('"Validation category"', '"Format"');
    expect(await importIdentifiers(file(previousHeader))).toBe(input);
  });

  it('writes the same uncertainty status in CSV and JSON', () => {
    const rows = validateBatch('U62010ZZ2021XYZ123456\nU62010KA2021PTC123456\nunknown').results;
    const csv = createCsv(rows);
    expect(csv).toContain('"Validation category"');
    expect(csv).toContain('"Valid structure · Verify codes"');
    expect(csv).toContain('"Unknown identifier type"');
    expect(JSON.parse(createReport(rows)).summary).toMatchObject({
      recognised: 1,
      review: 1,
      invalid: 1,
      unknown: 1,
    });
  });

  it('exports JSON with the scope, original lines, details, counts and duplicates', () => {
    const rows = validateBatch(
      [syntheticCIN, syntheticLLPIN, syntheticLLPIN.toLowerCase(), '<script>sample</script>'].join(
        '\n',
      ),
    ).results;
    const report = JSON.parse(createReport(rows));
    expect(report.scope).toContain('format validation only');
    expect(report.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(report.summary).toMatchObject({
      total: 4,
      valid: 3,
      invalid: 1,
      companies: 1,
      llps: 2,
      duplicates: 1,
    });
    expect(report.results).toEqual(rows);
  });
});
