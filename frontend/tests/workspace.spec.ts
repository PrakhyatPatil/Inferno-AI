import { expect, test, type Page } from '@playwright/test';

async function expectNoAgent(page: Page) {
  await expect(page.getByRole('button', { name: 'Ask agent', exact: true })).toHaveCount(0);
  await expect(page.locator('#agent-panel, .agent-panel, .resize-handle')).toHaveCount(0);
  await expect(page.getByRole('separator', { name: 'Resize agent panel' })).toHaveCount(0);
}

test.beforeEach(async ({ request, baseURL }) => {
  // These workflows mutate a disposable fixture, never the operator's port 8000 database.
  expect(new URL(baseURL!).port).toBe('8017');
  const { state } = await (await request.get('/api/state')).json();
  expect((await request.post('/api/action', { data: { type: 'reset', revision: state.revision } })).ok()).toBeTruthy();
});

test('real recovery approval, task dependencies, persistence, and decision history', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
  await page.getByRole('button', { name: 'Simulate disruption' }).click();
  await expect(page.getByText('3 pickup promises need a recovery plan.')).toBeVisible();
  await page.getByRole('button', { name: 'Plan recovery', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Total recovery budget' }).fill('400');
  await page.getByLabel('Pickup to protect').selectOption('PU-218');
  await expect(page.getByRole('button', { name: 'Review selected plan' })).toBeDisabled();
  await page.getByRole('button', { name: 'Apply & calculate' }).click();
  await page.getByRole('radio', { name: /PRIORITY FIRST/ }).check();
  await page.getByRole('button', { name: 'Review selected plan' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('dialog').getByText(/12 units/)).toBeVisible();
  const approval = page.waitForResponse(response => response.url().endsWith('/api/action') && response.request().postDataJSON()?.type === 'approve');
  await page.getByRole('button', { name: 'Approve ₹400.00 plan' }).click();
  const approved = await approval;
  expect(approved.ok()).toBeTruthy();
  await approved.finished();
  await expect(page.getByRole('heading', { name: 'Team tasks', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Mark received' }).first()).toBeDisabled();
  await page.getByRole('button', { name: 'Mark dispatched' }).click();
  await page.getByRole('button', { name: 'Mark booked' }).click();
  await expect(page.getByRole('button', { name: 'Mark received' }).first()).toBeEnabled();
  await page.getByRole('button', { name: 'Mark received' }).first().click();
  await expect(page.getByText('3 of 5 tasks completed')).toBeVisible();
  await page.reload();
  await expect(page.getByText('3 of 5 tasks completed')).toBeVisible();
  await page.getByRole('link', { name: 'Decision history' }).click();
  await expect(page.getByRole('heading', { name: 'Decision history', exact: true })).toBeVisible();
  await expect(page.getByRole('figure', { name: 'Recorded decision outcomes', exact: true })).toBeVisible();
  await expect(page.getByText('approved', { exact: true }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('drafts, forecast evidence, and keyboard navigation work without agent controls', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const external: string[] = [];
  page.on('request', r => { if (!r.url().startsWith('http://127.0.0.1:8017') && !r.url().startsWith('data:')) external.push(r.url()); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
  await expectNoAgent(page);
  await expect(page.locator('.workspace-chip, .local-card, .profile')).toHaveCount(0);
  await page.getByRole('link', { name: 'Recovery planner' }).click();
  await page.getByRole('spinbutton', { name: 'Total recovery budget' }).fill('400');
  await page.getByRole('link', { name: 'Pickup commitments' }).click();
  await page.getByRole('link', { name: 'Recovery planner' }).click();
  await expect(page.getByRole('spinbutton', { name: 'Total recovery budget' })).toHaveValue('400');
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(page.locator('.app')).toHaveClass(/nav-collapsed/);
  const forecastLink = page.getByRole('link', { name: 'Demand outlook', exact: true });
  await forecastLink.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Demand outlook', exact: true })).toBeVisible();
  await expect(forecastLink).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('.page-body')).toHaveCSS('opacity', '1');
  await page.getByRole('combobox', { name: 'Product', exact: true }).selectOption('P07');
  await page.getByRole('combobox', { name: 'Compare forecast method' }).selectOption('historical-average');
  await expect(page.getByText(/The comparison selector changes/)).toBeVisible();
  await page.getByRole('button', { name: 'Expand sidebar' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.app')).not.toHaveClass(/nav-collapsed/);
  await expectNoAgent(page);
  await page.screenshot({ path: 'test-results/forecast-desktop.png', fullPage: true });
  expect(external).toEqual([]);
});

test('mobile navigation and contained charts work across all pages without agent UI', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
  await expectNoAgent(page);
  await expect(page.locator('.page-body')).toHaveCSS('opacity', '1');
  await page.screenshot({ path: 'test-results/overview-mobile.png', fullPage: true });
  for (const name of ['Recovery planner', 'Pickup commitments', 'Team tasks', 'Stock & transfers', 'Demand outlook', 'Decision history']) {
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.locator('.sidebar')).not.toHaveClass(/mobile-visible/);
    await expect(page.locator('.page-body')).toHaveCSS('opacity', '1');
    await expectNoAgent(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBeFalsy();
  }
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.locator('.sidebar')).toHaveClass(/mobile-visible/);
  await expect(page.getByRole('link', { name: 'Decision history', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('.sidebar')).not.toHaveClass(/mobile-visible/);
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  await expectNoAgent(page);
});

test('manual transfer and order inspection use the unchanged API', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto('/#/inventory');
  const transferButton = page.getByRole('button', { name: 'Record a manual transfer' });
  await transferButton.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('#root')).toHaveAttribute('inert', '');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#root')).not.toHaveAttribute('inert', '');
  await expect(transferButton).toBeFocused();
  await page.getByRole('button', { name: 'Record a manual transfer' }).click();
  await expect(page.getByRole('heading', { name: 'Record a manual transfer' })).toBeVisible();
  await page.getByRole('spinbutton', { name: 'Transfer units' }).fill('6');
  await page.getByRole('button', { name: 'Record dispatch' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('cell', { name: 'TX-001' })).toBeVisible();
  await page.getByRole('link', { name: 'Pickup commitments' }).click();
  await page.getByRole('button', { name: 'View PU-216' }).click();
  await expect(page.getByRole('dialog')).toContainText('TX-001');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('link', { name: 'Overview', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Promises, by pickup day' })).toBeVisible();
  await expect(page.locator('.page-body')).toHaveCSS('opacity', '1');
  const coverage = page.getByRole('figure', { name: 'Pickup units by deadline', exact: true });
  await expect(coverage.getByRole('img')).toHaveAccessibleName(/25 Mar: Units in covered pickups 14, Units in at-risk pickups 0/);
  await expect.poll(async () => coverage.locator('.column-bar').first().evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThan(0);
  await page.screenshot({ path: 'test-results/overview-desktop.png', fullPage: true });
});

test('pickup charts preserve whole-pickup risk, keyboard details, and filters across views', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Simulate disruption' }).click();
  await page.getByRole('link', { name: 'Pickup commitments', exact: true }).click();
  const disclosure = page.locator('details').filter({ hasText: 'View exact pickup figures' });
  await expect(disclosure).not.toHaveAttribute('open', '');
  await expect(page.getByRole('table')).toHaveCount(0);
  const pickup = page.getByRole('button', { name: 'View PU-216', exact: true });
  await expect(pickup).toContainText('2 available / 8 required');
  await expect(pickup).toContainText('6 short');
  await expect(pickup).toHaveAccessibleDescription(/Rau shop.*2 available \/ 8 required.*6 short/);
  await expect.poll(async () => pickup.locator('.visual-fill.teal').evaluate(el => el.getBoundingClientRect().width / el.parentElement!.getBoundingClientRect().width)).toBeCloseTo(.25, 2);
  await pickup.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Pickup PU-216' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('At risk', { exact: true })).toBeVisible();
  await expect(dialog.locator('.detail-grid')).toContainText('Required quantity8 units');
  await expect(dialog.locator('.detail-grid')).toContainText('Projected at deadline2 units');
  await page.keyboard.press('Escape');
  await expect(pickup).toBeFocused();
  await page.getByRole('combobox', { name: 'Filter shop' }).selectOption('rau');
  await page.getByRole('combobox', { name: 'Filter pickup coverage' }).selectOption('risk');
  await expect(page.locator('.pickup-chart-row')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'View PU-219', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Timeline', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Timeline', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.timeline-order')).toHaveCount(2);
  await page.getByRole('textbox', { name: 'Search pickups' }).fill('PU-218');
  await expect(page.locator('.timeline-order')).toHaveCount(1);
  await expect(page.locator('.timeline-order')).toContainText('PU-218');
  await page.getByRole('button', { name: 'Coverage', exact: true }).click();
  await expect(page.locator('.pickup-chart-row')).toHaveCount(1);
  await disclosure.locator('summary').click();
  await expect(page.getByRole('table').getByRole('row')).toHaveCount(2);
  await expect(page.getByRole('table')).toContainText('PU-218');
  await page.screenshot({ path: 'test-results/pickup-risk-chart.png', fullPage: true });
});

test('forecast fulfillment bars, ledger, and network drilldown use distinct views', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto('/#/forecast');
  await expect(page.getByRole('heading', { name: 'Demand outlook', exact: true })).toBeVisible();
  const daily = page.getByRole('figure', { name: 'Projected daily served and unfilled demand', exact: true });
  await expect(daily).toBeVisible();
  await expect(daily.getByRole('img')).toHaveAccessibleName(/28 Mar: Served 20, Unfilled 5 units/);
  await expect(daily.getByRole('img')).toHaveAccessibleName(/29 Mar: Served 0, Unfilled 5 units/);
  await expect(page.getByRole('figure', { name: 'Projected closing stock and estimated receipts by day', exact: true })).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  const dailySummary = page.locator('summary').filter({ hasText: 'Daily figures' });
  await dailySummary.click();
  const ledger = page.getByRole('table', { name: /Comparison forecasts and operational inventory/ });
  await expect(ledger).toBeVisible();
  await expect(ledger.getByRole('row').filter({ has: page.getByRole('cell', { name: '28 Mar', exact: true }) })).toContainText('20');
  const demandBefore = await daily.getByRole('img').getAttribute('aria-label');
  await page.getByRole('combobox', { name: 'Compare forecast method' }).selectOption('historical-average');
  await expect(daily.getByRole('img')).toHaveAttribute('aria-label', demandBefore!);
  await page.getByRole('button', { name: 'Network & models', exact: true }).click();
  await expect(daily).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Network shortage map' })).toBeVisible();
  const cell = page.getByRole('button', { name: /^Pithampur P07: \d+ unfilled units$/ });
  await cell.focus();
  await page.keyboard.press('Enter');
  await expect(cell).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('combobox', { name: 'Warehouse', exact: true })).toHaveValue('W2');
  await expect(page.getByRole('combobox', { name: 'Product', exact: true })).toHaveValue('P07');
  await page.locator('.benchmark').getByRole('button', { name: /seasonal naive/ }).click();
  await expect(page.getByRole('combobox', { name: 'Compare forecast method' })).toHaveValue('seasonal-naive');
  await page.getByRole('button', { name: 'Explore W2 / P07', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Pithampur / Jeera khari' })).toBeVisible();
  await expect(daily).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Network shortage map' })).toHaveCount(0);
  await page.screenshot({ path: 'test-results/forecast-drilldown.png', fullPage: true });
});

test('empty task and decision pages avoid empty summary charts', async ({ page }) => {
  await page.goto('/#/tasks');
  await expect(page.getByRole('heading', { name: 'Team tasks', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'A clear queue. A fresh start.' })).toBeVisible();
  await expect(page.getByRole('figure')).toHaveCount(0);
  await page.getByRole('link', { name: 'Decision history', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your next decision starts the story.' })).toBeVisible();
  await expect(page.getByRole('figure')).toHaveCount(0);
});

test('failed saves show actionable feedback and recover after a successful retry', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
  const { state } = await (await request.get('/api/state')).json();
  await page.route('**/api/action', route => route.fulfill({
    status: 409, contentType: 'application/json',
    body: JSON.stringify({ ok: false, state, error: 'Scenario changed. Review before retrying.' }),
  }));
  await page.getByRole('button', { name: 'Simulate disruption' }).click();
  await expect(page.getByText('Save needs attention', { exact: true })).toBeVisible();
  await expect(page.locator('.toast')).toContainText('Scenario changed. Review before retrying.');
  await expect(page.getByText('Every pickup is projected covered.', { exact: true })).toBeVisible();
  await page.unroute('**/api/action');
  await page.getByRole('button', { name: 'Simulate disruption' }).click();
  await expect(page.getByText('3 pickup promises need a recovery plan.')).toBeVisible();
  await expect(page.getByText('Save needs attention', { exact: true })).toHaveCount(0);
  await expect(page.locator('.connection')).toHaveText('Connected');
});
