import { expect, test } from '@playwright/test';
import { drag, edges, newWorkflow, node, openSample, saved, setPreferences } from './helpers';

test('builds a workflow from nothing, fixes its problems and runs it', async ({ page }) => {
  await setPreferences(page, { speed: 'fast' });
  await newWorkflow(page);
  const library = page.getByRole('complementary', { name: 'Nodes' });
  const inspector = page.getByRole('complementary', { name: 'Properties' });

  await page.getByRole('button', { name: 'Add Start node' }).click();
  await library.getByRole('button', { name: /^Notification/ }).click();
  await library.getByRole('button', { name: /^End/ }).click();
  await expect(edges(page)).toHaveCount(2);

  // A new notification has no recipient and no message, so running must be refused.
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.getByRole('tab', { name: /Problems/ })).toHaveAttribute('data-state', 'active');
  await page
    .getByRole('button', { name: /Notification.*Recipient: This field is required/ })
    .first()
    .click();

  await inspector.getByLabel('Recipient').fill('{{customer.email}}');
  await inspector.getByLabel('Message').fill('Hello ');
  await inspector.getByRole('button', { name: 'Insert variable' }).last().click();
  await page.getByRole('menuitem', { name: 'customer.name' }).click();
  await expect(inspector.getByLabel('Message')).toHaveValue('Hello {{customer.name}}');

  await page.getByRole('button', { name: 'Run', exact: true }).click();
  const log = page.getByRole('log');
  await expect(log.getByText('Simulated Email to lina@example.com')).toBeVisible();
  await expect(log.getByText('Run finished')).toBeVisible();
});

test('connects nodes by dragging, and refuses a loop', async ({ page }) => {
  await openSample(page);
  const count = await edges(page).count();
  const stock = node(page, 'Check stock');
  const paid = node(page, 'Mark as paid');

  await drag(page, stock.locator('.source'), paid.locator('.target'));
  await expect(edges(page)).toHaveCount(count + 1);

  await drag(page, paid.locator('.source'), stock.locator('.target'));
  await expect(
    page.getByText('That would create a loop, and the run would never finish.', { exact: true }),
  ).toBeVisible();
  await expect(edges(page)).toHaveCount(count + 1);
});

test('drops a connection on the canvas to add the next node', async ({ page }) => {
  await openSample(page);
  const start = node(page, 'Check stock');
  const box = (await start.boundingBox())!;
  await drag(page, start.locator('.source'), { x: box.x + 200, y: box.y + 260 });
  await page.getByRole('menuitem', { name: 'Delay' }).click();
  await expect(node(page, 'Wait 5 minutes')).toBeVisible();
  await expect(edges(page)).toHaveCount(9);
});

test('drags a node from the library to the canvas', async ({ page }) => {
  await openSample(page);
  await page
    .getByRole('button', { name: /^Delay/ })
    .dragTo(page.locator('.react-flow__pane'), { targetPosition: { x: 420, y: 90 } });
  await expect(node(page, 'Wait 5 minutes')).toBeVisible();
});

test('undoes a drag in one step and keeps the work after a reload', async ({ page }) => {
  await openSample(page);
  const end = node(page, 'Mark as delayed');
  const before = (await end.boundingBox())!;
  await drag(page, end, { x: before.x + 60, y: before.y + 180 });
  expect((await end.boundingBox())!.y).toBeGreaterThan(before.y + 100);

  await page.keyboard.press('Control+z');
  await expect
    .poll(async () => Math.round((await end.boundingBox())!.y))
    .toBe(Math.round(before.y));

  await page.getByLabel('Workflow name').fill('Renamed');
  await expect(page.getByText('Unsaved changes')).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.getByLabel('Workflow name')).toHaveValue('Renamed');
});

test('adds a node without covering the ones that are there', async ({ page }) => {
  await openSample(page);
  await node(page, 'Check stock').click();
  await page.getByRole('button', { name: /^Notification/ }).click();
  await expect(page.locator('.react-flow__node')).toHaveCount(9);
  const added = (await page.locator('.react-flow__node.selected').boundingBox())!;
  const above = (await node(page, 'Enough in stock?').boundingBox())!;
  expect(added.y).toBeGreaterThan(above.y + above.height + 10);
});

test('deletes nodes with the keyboard and brings them back from the toast', async ({ page }) => {
  await openSample(page);
  await node(page, 'Charge card').click();
  await page.keyboard.press('Delete');
  await expect(node(page, 'Charge card')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).last().click();
  await expect(node(page, 'Charge card')).toBeVisible();
  await expect(edges(page)).toHaveCount(8);
});

test('copies, pastes and duplicates', async ({ page }) => {
  await openSample(page);
  await node(page, 'Charge card').click();
  await page.keyboard.press('Control+c');
  await page.keyboard.press('Control+v');
  await expect(node(page, 'Charge card')).toHaveCount(2);
  await page.keyboard.press('Control+d');
  await expect(node(page, 'Charge card')).toHaveCount(3);
});

test('offers actions in the context menu', async ({ page }) => {
  await openSample(page);
  await node(page, 'Charge card').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await expect(node(page, 'Charge card')).toHaveCount(0);
  await page.locator('.react-flow__pane').click({ button: 'right', position: { x: 60, y: 60 } });
  await expect(page.getByRole('menuitem', { name: 'Select all' })).toBeVisible();
});

test('takes the other branch when the data changes', async ({ page }) => {
  await setPreferences(page, { speed: 'fast' });
  await openSample(page);
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.getByRole('log').getByText('Result: Order A-1042: confirmed')).toBeVisible();

  await node(page, 'Check stock').click();
  await page.getByLabel('Simulated response (JSON)').fill('{ "available": 1 }');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.getByRole('log').getByText('Result: Order A-1042: delayed')).toBeVisible();
  await expect(node(page, 'Charge card').getByRole('img', { name: 'Skipped' })).toBeVisible();
});

test('stops a run and locks editing while it is going', async ({ page }) => {
  await setPreferences(page, { speed: 'slow' });
  await openSample(page);
  await node(page, 'Check stock').click();
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.getByLabel('Name', { exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.getByRole('log').getByText('Run stopped')).toBeVisible();
  await expect(page.getByLabel('Name', { exact: true })).toBeEnabled();
});

test('can be used with the keyboard alone', async ({ page }) => {
  await newWorkflow(page);
  await page.getByRole('button', { name: 'Add Start node' }).press('Enter');
  await page.keyboard.press('/');
  await expect(page.getByLabel('Search nodes')).toBeFocused();
  await page.keyboard.type('fin');
  await page.keyboard.press('Tab'); // the clear button
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(edges(page)).toHaveCount(1);
  await page.keyboard.press('Control+Enter');
  await expect(page.getByRole('log').getByText('Run finished')).toBeVisible();
});

test('warns when another tab saved the same workflow', async ({ page, context }) => {
  await openSample(page);
  const other = await context.newPage();
  await other.goto(page.url());
  await other.getByLabel('Workflow name').fill('From the other tab');
  await saved(other);

  await page.getByLabel('Workflow name').fill('From this tab');
  await expect(page.getByRole('dialog')).toContainText('changed in another tab');
  await page.getByRole('button', { name: 'Load other version' }).click();
  await expect(page.getByLabel('Workflow name')).toHaveValue('From the other tab');
});
