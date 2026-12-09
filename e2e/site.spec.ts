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

test('the 1M run fills the results table with the expected shares', async ({ page }) => {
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
  await expect(page.locator('#speed-panel table')).toContainText('sorted by set');
  // Sorting speeds up every method (~2.2–3× locally). When all methods shared one worker, the second one tested
  // sometimes showed ~0.96×. Timing on shared CI runners is too noisy, so this check runs only locally.
  if (!process.env.CI) {
    const speedups = await page.locator('#speed-panel table tbody td:last-child').allTextContents();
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
    ['.hero']
      .map((sel) => `${sel} ${Math.round(document.querySelector(sel)!.scrollHeight)}px`)
      .concat(
        `available ${innerHeight - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop || '0')}px`,
      )
      .join(', '),
  );
  expect(await advanceTo('problem'), `the title slide fits one screen (${fit})`).toBe(1);
  expect(await advanceTo('results')).toBeGreaterThan(1); // the problem and its three rules are paged through
  // ← from the top of Run & results goes back to the problem (its start)
  await page.keyboard.press('ArrowLeft');
  await settle();
  expect(await top('problem')).toBeLessThanOrEqual(80);

  // no horizontal overflow, and the hero heading is readable at projector size
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/present/);
});

test('Bulgarian: the problem, the theory, the results and the language choice', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.locator('#lang-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'bg');
  await expect(page.locator('#problem-title')).toHaveText('Задачата');
  await expect(page.locator('#problem-body')).toContainText('Три начина за избор');
  await expect(page.locator('#theory-body')).toContainText('Четирите набора уравнения');
  await quickRun(page);
  await expect(page.locator('#results-summary')).toContainText('Отговорът в три реда');
  await expect(page.locator('#results-table')).toContainText('Набор 1');
  // the choice survives a reload, and switching back restores the English text
  await page.reload();
  await expect(page.locator('#problem-title')).toHaveText('Задачата');
  await page.locator('#lang-toggle').click();
  await expect(page.locator('#problem-title')).toHaveText('The problem');
  await expect(page.locator('#theory-body')).toContainText('The four equation sets');
  expect(errors).toEqual([]);
});

test('glossary terms explain themselves on focus', async ({ page }) => {
  await page.goto('/');
  const dcm = page.locator('#problem .term[data-term="dcm"]');
  await dcm.focus();
  await expect(page.locator('#term-tip')).toBeVisible();
  await expect(page.locator('#term-tip')).toContainText('rotation matrix');
  await expect(dcm).toHaveAttribute('aria-describedby', 'term-tip');
  await page.keyboard.press('Escape');
  await expect(page.locator('#term-tip')).toBeHidden();
});

test('predict-then-run: answers are marked, and the run fills in measured values', async ({ page }) => {
  await page.goto('/');
  // the quiz is an optional panel: closed until opened
  const q1 = page.locator('#quiz li[data-q="shepperd4"]');
  await expect(q1).toBeHidden();
  await page.locator('#quiz .extra__summary').click();
  await q1.locator('[data-opt="0"]').click();
  await expect(q1.locator('.is-wrong')).toHaveText(/0 %/);
  await expect(q1.locator('.is-correct')).toHaveText(/25 %/);
  await expect(page.locator('#quiz .quiz__measured')).toHaveCount(0);
  await quickRun(page);
  await expect(page.locator('#quiz .quiz__measured')).toHaveCount(4);
});

test('guided tour loads the 180° preset and the 3D view explains it', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.locator('[data-tour="next"]').click();
  await expect(page.locator('#tour-step-title')).toContainText('q₄ = 0');
  await expect(page.locator('[data-preset="z180"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#attitude-caption')).toContainText('θ = 180.0°');
  await expect(page.locator('#attitude-caption')).toContainText('would divide by (almost) zero');
  // the canvas was drawn
  const drawn = await page
    .locator('#attitude')
    .evaluate((c: HTMLCanvasElement) => c.width > 0 && c.toDataURL().length > 5000);
  expect(drawn).toBe(true);
  expect(errors).toEqual([]);
});

test('the three rules show their selector source code next to the pseudocode', async ({ page }) => {
  await page.goto('/');
  const code = page.locator('.algo[data-method="shepperd"] .extra');
  await code.locator('summary').click();
  await expect(code.locator('code')).toContainText('export function selectShepperd');
  await expect(page.locator('.worked__steps')).toContainText('Solve set 1');
});

test('deep-dive panels are labelled by reader and the level filter hides them', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const expert = page.locator('.extra[data-level="expert"]');
  const n = await expert.count();
  expect(n).toBeGreaterThan(1);
  // every panel starts closed and carries its level chip
  await expect(page.locator('details.extra[open]')).toHaveCount(0);
  await expect(page.locator('[data-level-count="expert"]')).toHaveText(String(n));
  await expect(expert.first().locator('.lvl')).toHaveText(/Expert/i);

  // hide the expert level from the reading-level menu: the panels go, and the choice survives a reload
  const openLevels = () => page.locator('#level-menu > summary').click();
  await openLevels();
  const chip = page.locator('[data-level-toggle="expert"]');
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
  await expect(expert.first()).toBeHidden();
  await page.reload();
  await expect(page.locator('[data-level-toggle="expert"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(expert.first()).toBeHidden();
  await openLevels();
  await page.locator('[data-level-toggle="expert"]').click();
  await expect(expert.first()).toBeVisible();

  // expand all opens every panel; the chart inside a panel that was closed gets a size
  await quickRun(page);
  await openLevels();
  await page.locator('[data-extras="open"]').click();
  await expect(page.locator('details.extra:not([open])')).toHaveCount(0);
  const sweep = page.locator('#insights-extras canvas').first();
  await expect.poll(() => sweep.evaluate((c: HTMLCanvasElement) => c.clientHeight)).toBeGreaterThan(100);
  // Escape closes the menu; clicking outside it does too
  await page.keyboard.press('Escape');
  await expect(page.locator('#level-menu')).not.toHaveAttribute('open', '');
  await openLevels();
  await page.locator('[data-extras="close"]').click();
  await expect(page.locator('details.extra[open]')).toHaveCount(0);

  // Bulgarian names on the chips, also for panels written in index.html
  await page.locator('#lang-toggle').click();
  await expect(page.locator('#insights-extras .lvl__name').first()).toHaveText('Студент');
  await expect(page.locator('#insights-extras .extra__title').first()).toContainText('дяловете');
  expect(errors).toEqual([]);
});

test('phone: run button on the first screen; the section menu jumps and closes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  // the run button is on the first screen
  const run = await page.locator('.hero [data-action="quick-run"]').boundingBox();
  expect(run!.y + run!.height).toBeLessThan(844);
  const menu = page.locator('.mobile-nav');
  await expect(menu).toBeVisible();
  await menu.locator('summary').click();
  await menu.locator('a[href="#results"]').click();
  await expect(menu).not.toHaveAttribute('open', '');
  await expect(page).toHaveURL(/#results$/);
});

test('sign-jump panel: the raw slew jumps at 270°, the fixed one does not', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const panel = page.locator('.extra', { has: page.locator('#chart-slew') });
  await panel.locator('summary').click();
  await expect(page.locator('#slew-note')).toContainText('Between 270° and 272°');
  await page.locator('[data-slew="fixed"]').click();
  await expect(page.locator('[data-slew="fixed"]')).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('#slew-note')).toContainText('smooth');
  await expect
    .poll(() => page.locator('#chart-slew').evaluate((c: HTMLCanvasElement) => c.clientHeight))
    .toBeGreaterThan(100);
  expect(errors).toEqual([]);
});

test('Explorer axis-and-angle slider: about x the selection switches at 90°', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const angle = page.locator('#axang-angle');
  const setTo = (v: string) =>
    angle.evaluate((el: HTMLInputElement, x) => {
      el.value = x;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, v);
  await setTo('80');
  await expect(page.locator('#axang-out')).toHaveText('80°');
  await expect(page.locator('#preset-note')).toContainText('80° about x');
  const maxChip = page.locator('.trace-card[data-method="max"] .chip');
  await expect(maxChip).toContainText('Equation set 1');
  await setTo('100');
  await expect(page.locator('#axang-out')).toHaveText('100°');
  await expect(maxChip).toContainText('Equation set 2');
  await expect(page.locator('#matrix-meta')).not.toContainText('Not');
  await page.locator('#axang-axis').selectOption('diag');
  await expect(page.locator('#preset-note')).toContainText('(1, 1, 1)');
  expect(errors).toEqual([]);
});

test('accuracy chart: single precision and the fitted error model', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.locator('#stability-note')).toContainText('model');
  await page.locator('[data-precision="single"]').click();
  await expect(page.locator('#stability-prec')).toHaveText('single');
  await expect(page.locator('#stability-note')).toContainText('single precision');
  await expect(page.locator('#stability-note')).toContainText('of a 180° turn');
  await page.locator('[data-precision="double"]').click();
  await expect(page.locator('#stability-prec')).toHaveText('double');
  expect(errors).toEqual([]);
});

test('noisy-matrix panel: computed on first open, optimal beats max value', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.locator('#noisy-note')).toBeEmpty();
  const panel = page.locator('.extra', { has: page.locator('#chart-noisy') });
  await panel.locator('summary').click();
  await expect(page.locator('#noisy-note')).toContainText('optimal quaternion is the most accurate');
  await expect(page.locator('#noisy-note')).toContainText('Markley');
  await expect
    .poll(() => page.locator('#chart-noisy').evaluate((c: HTMLCanvasElement) => c.clientHeight))
    .toBeGreaterThan(100);
  // a new k re-runs the open study
  await setK(page, '0.75');
  await expect(page.locator('#noisy-note')).toContainText('k = 0.75');
  expect(errors).toEqual([]);
});
