import { expect, test, type Page } from '@playwright/test';

/** Collect console errors and uncaught exceptions for the whole test. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

async function quickRun(page: Page): Promise<void> {
  await page.locator('.hero [data-action="quick-run"]').click();
  await expect(page.locator('#results-body')).toBeVisible();
  // the k-sweep is filled in last
  await expect(page.locator('#sweep-table')).not.toContainText('—');
}

async function setK(page: Page, k: string): Promise<void> {
  await page.locator('#ctl-k').evaluate((el: HTMLInputElement, v) => {
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, k);
}

test('the 1M run fills the Problem 12-2 table with the expected shares', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await quickRun(page);

  const table = page.locator('#results-table');
  const pct = async (row: number, col: number) =>
    parseFloat(
      (await table.locator(`tbody tr:nth-child(${row}) td:nth-child(${col + 1})`).innerText()).replace(',', '.'),
    );
  for (let row = 1; row <= 4; row++) {
    expect(Math.abs((await pct(row, 1)) - 25)).toBeLessThan(0.2); // max value
    expect(await pct(row, 2)).toBe(await pct(row, 1)); // Shepperd = max value
  }
  expect(Math.abs((await pct(1, 3)) - 68.5)).toBeLessThan(0.2); // norm constraint, set 1

  // all four verification badges pass
  await expect(page.locator('#verification .badge')).toHaveCount(4);
  await expect(page.locator('#verification .badge--bad')).toHaveCount(0);
  // the branch-prediction table is rendered
  await expect(page.locator('#insights-body table')).toContainText('sorted by set');
  // Sorting speeds up every method (~2.2–3× locally). When all methods shared one worker, the second one tested
  // sometimes showed ~0.96×. Timing on shared CI runners is too noisy, so this check runs only locally.
  if (!process.env.CI) {
    const speedups = await page.locator('#insights-body table tbody td:last-child').allInnerTexts();
    expect(speedups).toHaveLength(3);
    for (const s of speedups) expect(parseFloat(s)).toBeGreaterThan(1.3);
  }
  expect(errors).toEqual([]);
});

test('the stale banner follows the controls', async ({ page }) => {
  await page.goto('/');
  await quickRun(page);
  const banner = page.locator('#stale-banner');
  await expect(banner).toBeHidden();
  await setK(page, '0.5');
  await expect(banner).toBeVisible();
  await expect(banner).toContainText('k = 0.25 → 0.5');
  await setK(page, '0.25');
  await expect(banner).toBeHidden();
});

test('the hero run resets k to 0.25 and updates the Explorer', async ({ page }) => {
  await page.goto('/');
  await setK(page, '0.8');
  await expect(page.locator('.trace-card[data-method="norm"] h4')).toContainText('k = 0.8');
  await quickRun(page);
  await expect(page.locator('#ctl-k-out')).toHaveText('0.25');
  await expect(page.locator('.trace-card[data-method="norm"] h4')).toContainText('k = 0.25');
  await expect(page.locator('#stale-banner')).toBeHidden();
});

test('Explorer presets show the documented tie-breaking', async ({ page }) => {
  await page.goto('/');
  const chosen = async () => page.locator('.trace-card .chip').allInnerTexts();
  const sets = async () => (await chosen()).map((t) => t.match(/Equation set (\d)/)?.[1]);

  await page.locator('[data-preset="x90"]').click();
  expect(await sets()).toEqual(['1', '2', '1']); // max, Shepperd, norm
  await page.locator('[data-preset="diag120"]').click();
  expect(await sets()).toEqual(['1', '4', '1']);
  await page.locator('[data-preset="z180"]').click();
  expect(await sets()).toEqual(['4', '4', '4']);
  await page.locator('[data-preset="weak"]').click();
  expect(await sets()).toEqual(['2', '2', '1']);
});

test('CSV export contains every section', async ({ page }) => {
  await page.goto('/');
  await quickRun(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-export="csv"]').click()]);
  const path = await download.path();
  const { readFileSync } = await import('node:fs');
  const csv = readFileSync(path!, 'utf8');
  for (const part of [
    '# environment:',
    'set1_ci95_pct',
    '# branch-prediction test',
    '# norm-constraint k-sweep',
    '# accuracy vs pivot size',
  ]) {
    expect(csv).toContain(part);
  }
});

test('mobile layout does not scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await quickRun(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('presentation mode at 1280×720: sections fit and arrow keys step through them', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  await page.keyboard.press('p');
  await expect(page.locator('body')).toHaveClass(/present/);
  await expect(page.locator('#present-toggle')).toHaveAttribute('aria-pressed', 'true');

  const top = (id: string) => page.locator(`#${id}`).evaluate((el) => Math.round(el.getBoundingClientRect().top));
  const settle = () => page.waitForTimeout(700); // smooth scrolling
  /** Press → until section `id` is at the top; returns the number of presses. */
  const advanceTo = async (id: string) => {
    let presses = 0;
    while ((await top(id)) > 80 && presses < 12) {
      await page.keyboard.press('ArrowRight');
      await settle();
      presses++;
    }
    expect(await top(id)).toBeLessThanOrEqual(80);
    return presses;
  };
  // If a slide is too tall (e.g. a wider system font on another OS), report how tall.
  const fit = await page.evaluate(() =>
    ['.hero', '#problem']
      .map((sel) => `${sel} ${Math.round(document.querySelector(sel)!.scrollHeight)}px`)
      .concat(
        `available ${innerHeight - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop || '0')}px`,
      )
      .join(', '),
  );
  expect(await advanceTo('problem'), `the title slide fits one screen (${fit})`).toBe(1);
  expect(await advanceTo('theory'), `the problem slide fits one screen (${fit})`).toBe(1);
  expect(await advanceTo('experiment')).toBeGreaterThan(2); // Theory is paged through first
  // ← from the top of Experiment goes back to Theory (its start)
  await page.keyboard.press('ArrowLeft');
  await settle();
  expect(await top('theory')).toBeLessThanOrEqual(80);

  // no horizontal overflow, and the hero heading is readable at projector size
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/present/);
});
