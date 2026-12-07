import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
});

test('empty, mixed, search, filters, sorting and details', async ({ page }) => {
  const validate = page.getByRole('button', { name: 'Validate', exact: true });
  await validate.click();
  await expect(page.getByRole('alert')).toContainText('Enter at least one');
  await page.getByRole('button', { name: 'Load samples' }).click();
  await validate.click();
  await expect(page.getByText('Valid format', { exact: true })).toHaveCount(4);
  await expect(page.getByText('Invalid format', { exact: true })).toHaveCount(1);
  await page.getByLabel('Sort by').selectOption('invalid');
  await expect(page.locator('tbody tr').first()).toContainText('AAA2048');
  await page.getByLabel('Details for line 4').click();
  await expect(page.getByText(/plain hyphen/)).toBeVisible();
  await page.getByLabel('Filter').selectOption('duplicates');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await page.getByLabel('Search results').fill('XYZ');
  await expect(page.getByText('No results match your search and filter.')).toBeVisible();
  await page.getByRole('button', { name: 'LLPIN', exact: true }).click();
  await expect(page.getByText(/not encoded in LLPIN/)).toBeVisible();
});

test('CSV import, plain text rendering, CSV and report downloads', async ({ page }) => {
  await page.locator('input[type=file]').setInputFiles({
    name: 'checks.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Identifier\nABC-0123\n=1+1\n<em>example</em>'),
  });
  await expect(page.getByLabel('CINs and LLPINs')).toHaveValue(/example/);
  await page.getByRole('button', { name: 'Validate', exact: true }).click();
  await expect(page.getByText('<EM>EXAMPLE</EM>', { exact: true })).toBeVisible();
  await expect(page.locator('tbody em')).toHaveCount(0);
  for (const [name, suffix, marker] of [
    ['Export CSV', '.csv', 'Text: =1+1'],
    ['Export report', '.json', '"total": 3'],
  ]) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name, exact: true }).click(),
    ]);
    expect(download.suggestedFilename()).toContain(suffix);
    const stream = await download.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    expect(Buffer.concat(chunks).toString('utf8')).toContain(marker);
  }
});

test('validates 500 identifiers and paginates', async ({ page }) => {
  const sample = Array.from(
    { length: 500 },
    (_, i) => 'U62010KA2021PTC' + String(i + 1).padStart(6, '0'),
  ).join('\n');
  await page.getByLabel('CINs and LLPINs').fill(sample);
  const start = Date.now();
  await page.getByRole('button', { name: 'Validate', exact: true }).click();
  await expect(page.getByText('1–20 of 500')).toBeVisible();
  expect(Date.now() - start).toBeLessThan(3000);
  await expect(page.locator('tbody tr')).toHaveCount(20);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('21–40 of 500')).toBeVisible();
});

for (const width of [320, 375, 768, 1024, 1440, 1920]) {
  test('responsive layout at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole('button', { name: 'Load samples' }).click();
    await page.getByRole('button', { name: 'Validate', exact: true }).click();
    await page.getByLabel('Details for line 1').click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    );
    await expect(page.getByText('Maharashtra', { exact: true })).toBeVisible();
    if (width === 375 || width === 1440) {
      const scan = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(scan.violations).toEqual([]);
    }
  });
}
