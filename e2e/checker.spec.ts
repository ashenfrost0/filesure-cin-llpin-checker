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
  await expect(page.getByText('Valid structure · Verify codes', { exact: true })).toBeVisible();
  await expect(page.getByText('Maharashtra', { exact: true })).toBeVisible();
  await page.getByLabel('Sort by').selectOption('invalid');
  await expect(page.locator('tbody tr').first()).toContainText('AAA2048');
  await page.getByLabel('Details for line 4').click();
  await expect(page.getByText(/plain hyphen/)).toBeVisible();
  await page.getByLabel('Filter').selectOption('review');
  await expect(page.locator('tbody tr')).toHaveCount(1);
  await expect(page.getByText('State code ZZ · Company type XYZ')).toBeVisible();
  await page.getByLabel('Details for line 6').click();
  await expect(page.getByRole('link', { name: 'Verify codes in MCA master data' })).toBeVisible();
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

for (const count of [1, 10, 100, 500, 1000]) {
  test('validates and paginates ' + count + ' identifiers', async ({ page }, testInfo) => {
    const sample = Array.from(
      { length: count },
      (_, i) => 'U62010KA2021PTC' + String(i + 1).padStart(6, '0'),
    ).join('\n');
    await page.getByLabel('CINs and LLPINs').fill(sample);
    const start = Date.now();
    await page.getByRole('button', { name: 'Validate', exact: true }).click();
    await expect(page.getByText('1–' + Math.min(count, 20) + ' of ' + count)).toBeVisible();
    const duration = Date.now() - start;
    testInfo.annotations.push({ type: 'validate-to-render-ms', description: String(duration) });
    expect(duration).toBeLessThan(4000);
    await expect(page.locator('tbody tr')).toHaveCount(Math.min(count, 20));
    if (count > 20) {
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await expect(page.getByText('21–40 of ' + count)).toBeVisible();
      await page.getByLabel('Search results').fill('U62010KA2021PTC000001');
      await expect(page.getByText('1–1 of 1')).toBeVisible();
    }
  });
}

test('rejected oversized paste clears old results and preserves the editor', async ({ page }) => {
  const input = page.getByLabel('CINs and LLPINs');
  await input.fill('AAA-1234');
  await page.getByRole('button', { name: 'Validate', exact: true }).click();
  await expect(page.getByText('Valid format', { exact: true })).toBeVisible();
  await input.fill('X'.repeat(100001));
  await expect(page.getByRole('alert')).toContainText('100,000');
  await expect(input).toHaveValue('AAA-1234');
  await expect(page.getByRole('button', { name: 'Export CSV' })).toHaveCount(0);
  await input.fill(Array(1001).fill('AAA-1234').join('\n'));
  await page.getByRole('button', { name: 'Validate', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('1,000');
});

test('failed import and denied clipboard provide recoverable feedback', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        readText: () => Promise.reject(new DOMException('Denied', 'NotAllowedError')),
        writeText: () => Promise.reject(new DOMException('Denied', 'NotAllowedError')),
      },
    });
  });
  const input = page.getByLabel('CINs and LLPINs');
  await input.fill('AAA-1234');
  await page.getByRole('button', { name: 'Paste', exact: true }).click();
  await expect(page.getByText(/Paste directly into the input/)).toBeVisible();
  await page.getByRole('button', { name: 'Validate', exact: true }).click();
  await page.getByRole('button', { name: 'Copy identifier on line 1' }).click();
  await expect(page.getByText(/Clipboard access is unavailable/)).toBeVisible();
  await page.locator('input[type=file]').setInputFiles({
    name: 'bad.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Identifier\n"AAA-1234'),
  });
  await expect(page.getByRole('alert')).toContainText('unterminated');
  await expect(input).toHaveValue('AAA-1234');
  await expect(page.getByRole('button', { name: 'Export CSV' })).toHaveCount(0);
});

test('keyboard navigation and checking do not send identifier data', async ({ page }) => {
  const requests: string[] = [];
  const origin = new URL(page.url()).origin;
  page.on('request', (request) => {
    const url = new URL(request.url());
    const isStaticAsset =
      url.pathname.endsWith('/checker.svg') ||
      /\/assets\/geist-[a-z-]+-wght-normal-[\w-]+\.woff2$/.test(url.pathname);
    if (url.origin !== origin || url.search || request.method() !== 'GET' || !isStaticAsset) {
      requests.push(request.url());
    }
  });
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to identifiers' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('CINs and LLPINs')).toBeFocused();
  await page.keyboard.insertText('AAA-0123');
  await page.getByRole('button', { name: 'Validate', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Valid format', { exact: true })).toBeVisible();
  await page.getByLabel('Details for line 1').focus();
  await page.keyboard.press('Space');
  await expect(page.getByText('Limited liability partnership', { exact: true })).toBeVisible();
  await page.getByLabel('Search results').fill('AAA');
  await page.locator('input[type=file]').setInputFiles({
    name: 'local.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('AAA-1234'),
  });
  await expect(page.getByLabel('CINs and LLPINs')).toHaveValue('AAA-1234');
  await page.getByRole('button', { name: 'Validate', exact: true }).click();
  await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export report', exact: true }).click(),
  ]);
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(page.getByLabel('CINs and LLPINs')).toHaveValue('');
  expect(requests).toEqual([]);
  await page.getByLabel('CINs and LLPINs').fill('AAA-0123');
  await page.reload();
  await expect(page.getByLabel('CINs and LLPINs')).toHaveValue('');
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length, document.cookie]),
  ).toEqual([0, 0, '']);
});

for (const width of [320, 360, 375, 390, 412, 430, 768, 844, 1024, 1280, 1440, 1920]) {
  test('responsive layout at ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: width === 844 ? 390 : 900 });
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
