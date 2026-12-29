import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { node, openSample, setPreferences } from './helpers';

test('creates a workflow from a template', async ({ page }) => {
  await page.goto('/templates');
  await page.getByRole('radio', { name: 'Internal' }).click();
  await page.getByRole('button', { name: 'Preview: Expense approval' }).click();
  await expect(page.getByRole('dialog').locator('.react-flow__node')).toHaveCount(10);
  await page.getByRole('dialog').getByRole('button', { name: 'Use template' }).click();
  await expect(page.getByLabel('Workflow name')).toHaveValue('Expense approval');
  await expect(page.locator('.react-flow__node')).toHaveCount(10);
});

test('exports a workflow and imports it again as a new one', async ({ page }) => {
  await openSample(page);
  await page.getByRole('button', { name: /More actions/ }).click();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('menuitem', { name: 'Export JSON' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('Order-processing.flowcraft.json');
  const buffer = await readFile(await download.path());

  await page.goto('/');
  await page
    .getByTestId('import-file')
    .setInputFiles({ name: 'a.json', mimeType: 'application/json', buffer });
  await expect(page.getByText('Imported “Order processing”', { exact: true })).toBeVisible();
  await expect(page.locator('.react-flow__node')).toHaveCount(8);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Order processing', exact: true })).toHaveCount(2);
});

test('explains why a file cannot be imported', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('import-file').setInputFiles({
    name: 'a.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"schemaVersion":99}'),
  });
  await expect(
    page.getByText('This file was made with a newer version of FLOWCRAFT.', { exact: true }),
  ).toBeVisible();
});

test('asks before deleting a workflow', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'More actions for Lead qualification' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('link', { name: 'Lead qualification', exact: true })).toHaveCount(0);
});

test('leads from a failed run to the node that failed', async ({ page }) => {
  await page.goto('/executions');
  await page.getByRole('radio', { name: 'Failed' }).click();
  await expect(page).toHaveURL(/status=failed/);
  await page
    .getByRole('row', { name: /Order processing/ })
    .getByRole('link')
    .click();
  await expect(page.getByRole('log')).toContainText('This request is set to fail');
  await page.getByRole('link', { name: 'Open the failed node' }).click();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Charge card');
});

test('keeps search and filters in the URL', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('searchbox').fill('lead');
  await expect(page.getByRole('article')).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('searchbox')).toHaveValue('lead');
  await expect(page.getByRole('article')).toHaveCount(1);
});

test('switches to Arabic, mirrors the interface and remembers it', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('radio', { name: 'العربية' }).click();
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('الإعدادات');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('الإعدادات');

  const navigation = (await page.getByRole('navigation').boundingBox())!;
  expect(navigation.x).toBeGreaterThan(1000);
});

test('runs a workflow in Arabic with the canvas still going left to right', async ({ page }) => {
  await setPreferences(page, { language: 'ar', speed: 'fast' });
  await openSample(page, 'معالجة الطلبات');
  const first = (await node(page, 'وصول الطلب').boundingBox())!;
  const last = (await node(page, 'إعلام العميل').boundingBox())!;
  expect(first.x).toBeLessThan(last.x);
  await page.getByRole('button', { name: 'تشغيل', exact: true }).click();
  await expect(page.getByRole('log').getByText('انتهى التشغيل')).toBeVisible();
});

test('works on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSample(page);
  await page.getByRole('button', { name: 'Add node' }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /^Delay/ })
    .click();
  await page.getByRole('button', { name: 'Properties' }).click();
  await expect(page.getByRole('dialog').getByLabel('Wait for')).toHaveValue('5');
});

// One test per page: a slow computer then delays one page instead of running all of them out of time.
const paths = ['/', '/templates', '/executions', '/settings', 'editor', 'execution'];
for (const theme of ['dark', 'light']) {
  for (const language of ['en', 'ar']) {
    for (const path of paths) {
      test(`${path} is accessible and does not scroll sideways: ${theme}, ${language}`, async ({
        page,
      }) => {
        await setPreferences(page, { theme, language });
        await open(page, path);
        await page.waitForTimeout(300); // Let entrance fades finish: they lower the contrast.
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect.soft(violations.map(({ id, nodes }) => [id, nodes[0]?.html])).toEqual([]);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect.soft(overflow, 'pixels wider than the window').toBeLessThanOrEqual(0);
      });
    }
  }
}

async function open(page: Page, path: string) {
  if (path === 'editor') {
    await page.goto('/');
    await page.getByRole('article').first().getByRole('link').click();
    await page.locator('.react-flow__node').nth(1).click();
  } else if (path === 'execution') {
    await page.goto('/executions');
    await page.locator('tbody').getByRole('link').first().click();
    await page.getByRole('log').waitFor();
  } else {
    await page.goto(path);
    await page.getByRole('heading', { level: 1 }).waitFor();
  }
}
