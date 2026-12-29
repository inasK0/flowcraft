import { expect, type Locator, type Page } from '@playwright/test';

export const node = (page: Page, name: string): Locator =>
  page.locator('.react-flow__node').filter({ hasText: name });

export const edges = (page: Page) => page.locator('.react-flow__edge');

/** Drags from one point to another in small steps, as a hand would. */
export async function drag(page: Page, from: Locator, to: Locator | { x: number; y: number }) {
  const start = (await from.boundingBox())!;
  const target = 'x' in to ? to : center((await to.boundingBox())!);
  const { x, y } = center(start);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move((x + target.x) / 2, (y + target.y) / 2, { steps: 8 });
  await page.mouse.move(target.x, target.y, { steps: 8 });
  await page.mouse.up();
}

const center = (box: { x: number; y: number; width: number; height: number }) => ({
  x: box.x + box.width / 2,
  y: box.y + box.height / 2,
});

export async function setPreferences(page: Page, preferences: Record<string, unknown>) {
  await page.addInitScript((state) => {
    if (!localStorage.getItem('flowcraft.preferences')) {
      localStorage.setItem('flowcraft.preferences', JSON.stringify({ state, version: 0 }));
    }
  }, preferences);
}

export async function newWorkflow(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'New workflow' }).click();
  await expect(page.getByRole('button', { name: 'Add Start node' })).toBeVisible();
}

export async function openSample(page: Page, name = 'Order processing') {
  await page.goto('/');
  await page.getByRole('link', { name, exact: true }).first().click();
  await expect(page.locator('.react-flow__node').first()).toBeVisible();
}

export const saved = (page: Page) => expect(page.getByText('Saved in this browser')).toBeVisible();
