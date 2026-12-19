import { expect, test, type Page } from '@playwright/test';

/** Collect console errors and uncaught exceptions for the whole test. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

async function horizontalOverflow(page: Page) {
  return page.evaluate(() => {
    const hasClippingAncestor = (el: HTMLElement) => {
      let parent = el.parentElement;
      while (parent && parent !== document.body) {
        if (getComputedStyle(parent).overflowX !== 'visible') return true;
        parent = parent.parentElement;
      }
      return false;
    };
    return [...document.querySelectorAll<HTMLElement>('body *')]
      .filter((el) => !el.closest('svg') && !hasClippingAncestor(el))
      .map((el) => {
        const rect = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return {
          tag: el.tagName.toLowerCase(),
          id: el.id,
          className: typeof el.className === 'string' ? el.className : '',
          left: Math.round(rect.left * 10) / 10,
          right: Math.round(rect.right * 10) / 10,
          width: Math.round(rect.width * 10) / 10,
          scrollWidth: el.scrollWidth,
          clientWidth: el.clientWidth,
          overflowX: style.overflowX,
          position: style.position,
          ancestors: (() => {
            const out: Record<string, unknown>[] = [];
            let parent = el.parentElement;
            while (parent && out.length < 5) {
              const r = parent.getBoundingClientRect();
              const s = getComputedStyle(parent);
              out.push({
                tag: parent.tagName.toLowerCase(),
                id: parent.id,
                className: typeof parent.className === 'string' ? parent.className : '',
                left: Math.round(r.left * 10) / 10,
                right: Math.round(r.right * 10) / 10,
                width: Math.round(r.width * 10) / 10,
                scrollWidth: parent.scrollWidth,
                clientWidth: parent.clientWidth,
                overflowX: s.overflowX,
              });
              parent = parent.parentElement;
            }
            return out;
          })(),
        };
      })
      .filter((el) => el.right > window.innerWidth + 0.5 || el.left < -0.5)
      .sort((a, b) => b.right - a.right)
      .slice(0, 20);
  });
}

async function quickRun(page: Page): Promise<void> {
  await page.locator('.hero [data-action="quick-run"]').click();
  await expect(page.locator('#results-body')).toBeVisible();
  // the k-sweep is filled in last
  await expect(page.locator('#sweep-table')).not.toContainText('—');
}

/** Build a rotation in the converter from its axis-and-angle control. */
async function axisAngle(page: Page, axis: string, deg: number): Promise<void> {
  await page.locator('#axang-axis').selectOption(axis);
  await page.locator('#axang-angle').evaluate((el: HTMLInputElement, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, deg);
  await expect(page.locator('#axang-out')).toHaveText(`${deg}°`);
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

test('the hero run resets k to 0.25 and updates the converter', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-conv-method="norm"]').click();
  await setK(page, '0.8');
  await expect(page.locator('#steps-title')).toContainText('k = 0.8');
  await quickRun(page);
  await expect(page.locator('#ctl-k-out')).toHaveText('0.25');
  await expect(page.locator('#steps-title')).toContainText('k = 0.25');
  await expect(page.locator('#stale-banner')).toBeHidden();
});

test('converter: the rules break ties as documented', async ({ page }) => {
  await page.goto('/');
  const sets = async () => {
    const out: (string | undefined)[] = [];
    for (const m of ['max', 'shepperd', 'norm']) {
      await page.locator(`[data-conv-method="${m}"]`).click();
      out.push((await page.locator('#steps-body .chip').innerText()).match(/Equation set (\d)/)?.[1]);
    }
    return out;
  };

  await axisAngle(page, 'x', 90); // q4 = q1: a two-way tie
  expect(await sets()).toEqual(['1', '2', '1']); // max, Shepperd, norm
  await axisAngle(page, 'diag', 120); // all four equal
  expect(await sets()).toEqual(['1', '4', '1']);
  await page.locator('[data-preset="x180"]').click();
  expect(await sets()).toEqual(['2', '2', '2']);
  await axisAngle(page, 'x', 145); // q4 = 0.30: accepted by the norm constraint only
  expect(await sets()).toEqual(['2', '2', '1']);
});

test('rotation playground keeps quaternion, DCM and Euler readouts in sync', async ({ page }) => {
  await page.goto('/');
  await page.locator('#play-axis').selectOption('x');
  await page.locator('#play-angle').evaluate((node) => {
    const input = node as HTMLInputElement;
    input.value = '180';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });

  await expect(page.locator('#play-q')).toContainText('q = (1.00000, 0.00000, 0.00000, 0.00000)');
  await expect(page.locator('#play-q-norm')).toContainText('1.00000000');
  await expect(page.locator('#play-euler')).toContainText('φ roll = 180.00°');
  await expect(page.locator('#play-matrix')).toContainText('-1.0000');
  await expect(page.locator('#play-continuity-value')).toContainText('At 180°');

  await page.locator('[data-play-answer="q₁"]').click();
  await expect(page.locator('#play-feedback')).toContainText('Correct.');
  await page.locator('#play-axis').selectOption('y');
  await page.locator('#play-angle').evaluate((node) => {
    const input = node as HTMLInputElement;
    input.value = '90';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('#play-q')).toContainText('q = (0.00000, 0.70711, 0.00000, 0.70711)');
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
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width, JSON.stringify(await horizontalOverflow(page), null, 2)).toBeLessThanOrEqual(390);
  // Bulgarian labels are longer: they wrap instead of widening the page
  await page.locator('#lang-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'bg');
  const widthBg = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(widthBg, JSON.stringify(await horizontalOverflow(page), null, 2)).toBeLessThanOrEqual(390);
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
  // the problem and the rules are taller than a screen: they are paged through, then the converter comes up
  expect(await advanceTo('converter')).toBeGreaterThan(1);
  // ← from the top of the converter pages back into the rules
  await page.keyboard.press('ArrowLeft');
  await settle();
  expect(await top('converter')).toBeGreaterThan(80);
  expect(await top('algorithms')).toBeLessThan(0);

  // no horizontal overflow, and the hero heading is readable at projector size
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('body')).not.toHaveClass(/present/);
});

test('Bulgarian: the problem, the rules, the results and the language choice', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.locator('#lang-toggle').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'bg');
  await expect(page.locator('#lang-toggle [data-lang-opt="bg"]')).toHaveClass(/is-current/);
  await expect(page.locator('#problem-title')).toHaveText('Проблемът: кой компонент първи');
  await expect(page.locator('#algorithms-title')).toHaveText('Преобразуването и три правила за първия компонент');
  await expect(page.locator('#algorithms-body')).toContainText('Три правила за избор на опорния компонент');
  await expect(page.locator('#algorithms-body')).toContainText('Преобразуването в четири стъпки');
  await expect(page.locator('#conventions')).toContainText('Ред на компонентите');
  await quickRun(page);
  await expect(page.locator('#results-summary')).toContainText('Отговорът в три реда');
  await expect(page.locator('#results-table')).toContainText('Набор 1');
  // the choice survives a reload, and switching back restores the English text
  await expect(page.locator('#findings-body')).toContainText('Изчислявайте първо най-големия компонент');
  await page.reload();
  await expect(page.locator('#problem-title')).toHaveText('Проблемът: кой компонент първи');
  await page.locator('#lang-toggle').click();
  await expect(page.locator('#problem-title')).toHaveText('The problem: which component first');
  await expect(page.locator('#algorithms-body')).toContainText('The conversion in four steps');
  expect(errors).toEqual([]);
});

test('why a small pivot fails: the problem links to the worked example, findings and chart agree', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const panel = page.locator('#a-small');
  await expect(panel).not.toHaveAttribute('open', '');
  await page.locator('#problem-body a[href="#a-small"]').click();
  await expect(panel).toHaveAttribute('open', '');
  await expect(panel).toBeInViewport();
  // eight digits in: q4 first leaves three and gives q1 > 1; the largest first keeps them
  await expect(panel.locator('.worked-pivot')).toContainText('1.0043');
  await expect(panel.locator('.worked-pivot')).toContainText('179.9000000°');
  await expect(panel).toContainText('well-conditioned');
  await expect(page.locator('.findings__answer')).toContainText('well-conditioned');
  // on a phone the open panel scrolls its table in place: the page does not scroll sideways
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.setViewportSize({ width: 1280, height: 720 });
  // single precision: the note names the band where the rotation is lost
  await page.locator('[data-precision="single"]').click();
  await expect(page.locator('#stability-note')).toContainText('lost altogether');
  expect(errors).toEqual([]);
});

test('beyond the main question: where it runs and what libraries do', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.locator('#problem-body a[href="#b-where"]').click();
  await expect(page.locator('#b-where')).toBeInViewport();
  await expect(page.locator('#beyond table.where tbody tr')).toHaveCount(5);
  await expect(page.locator('#beyond table.libraries')).toContainText('k = 1');
  // the extras come after the answer
  const answerY = await page.locator('.findings__answer').evaluate((el) => el.getBoundingClientRect().top + scrollY);
  const whereY = await page.locator('#b-where').evaluate((el) => el.getBoundingClientRect().top + scrollY);
  expect(whereY).toBeGreaterThan(answerY);
  await page.goto('/everyone.html');
  await expect(page.locator('#p-where')).toHaveText('Where this step runs');
  expect(errors).toEqual([]);
});

test('the top bar fits at every width, in both languages', async ({ page }) => {
  await page.goto('/');
  for (const lang of ['en', 'bg']) {
    if (lang === 'bg') await page.locator('#lang-toggle').click();
    for (const width of [800, 950, 1100, 1280]) {
      await page.setViewportSize({ width, height: 700 });
      const right = await page.locator('.topbar__actions').evaluate((el) => el.getBoundingClientRect().right);
      expect(right, `${lang} at ${width} px`).toBeLessThanOrEqual(width);
    }
  }
});

test('the old address of the background lands on the problem', async ({ page }) => {
  await page.goto('/#theory');
  await expect(page).toHaveURL(/#problem$/);
  await expect(page.locator('#problem-title')).toBeInViewport();
});

test('glossary terms explain themselves on focus', async ({ page }) => {
  await page.goto('/');
  const dcm = page.locator('#algorithms .term[data-term="dcm"]').first();
  await dcm.focus();
  await expect(page.locator('#term-tip')).toBeVisible();
  await expect(page.locator('#term-tip')).toContainText('rotation matrix');
  await expect(dcm).toHaveAttribute('aria-describedby', 'term-tip');
  await page.keyboard.press('Escape');
  await expect(page.locator('#term-tip')).toBeHidden();
});

test('language switch keeps the reader in place', async ({ page }) => {
  await page.goto('/');
  // a heading in the middle of a section that is re-rendered on a switch, with text of different length above it
  // dispatched, not clicked: Playwright's click scrolls the sticky top bar "into view" first, which a reader's click does not
  const toggle = page.locator('#lang-toggle');
  const y = async () => (await page.locator('#a-rules').boundingBox())!.y;
  // wait until the page has settled (charts and studies below fill in after load), then measure
  await page.waitForLoadState('networkidle');
  await page.locator('#a-rules').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  let before = await y();
  await expect
    .poll(async () => {
      const now = await y();
      const still = Math.abs(now - before) < 0.5;
      before = now;
      return still;
    })
    .toBe(true);
  await toggle.dispatchEvent('click');
  await expect(page.locator('#a-rules')).toContainText('Три правила');
  await expect.poll(async () => Math.abs((await page.locator('#a-rules').boundingBox())!.y - before)).toBeLessThan(2);
  await toggle.dispatchEvent('click');
  await expect(page.locator('#a-rules')).toContainText('Three rules');
  await expect.poll(async () => Math.abs((await page.locator('#a-rules').boundingBox())!.y - before)).toBeLessThan(2);
});

test('predict-then-run: answers are marked, and the run fills in measured values', async ({ page }) => {
  await page.goto('/');
  // the quiz is open at the start of the experiment
  const q1 = page.locator('#quiz li[data-q="shepperd4"]');
  await expect(q1).toBeVisible();
  await q1.locator('[data-opt="0"]').click();
  await expect(q1.locator('.is-wrong')).toHaveText(/0 %/);
  await expect(q1.locator('.is-correct')).toHaveText(/25 %/);
  // a plain question first: no run needed, so no measured value
  const plain = page.locator('#quiz li[data-q="divide"]');
  await plain.locator('[data-opt="1"]').click();
  await expect(plain.locator('.is-correct')).toHaveText('The biggest');
  await expect(page.locator('#quiz .quiz__measured')).toHaveCount(0);
  await quickRun(page);
  await expect(page.locator('#quiz .quiz__measured')).toHaveCount(4);
});

test('the 180° preset: the 3D view explains why set 1 fails', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.locator('[data-preset="x180"]').click();
  await expect(page.locator('[data-preset="x180"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#attitude-caption')).toContainText('θ = 180.0°');
  await expect(page.locator('#attitude-caption')).toContainText('would divide by (almost) zero');
  // the canvas was drawn
  const drawn = await page
    .locator('#attitude')
    .evaluate((c: HTMLCanvasElement) => c.width > 0 && c.toDataURL().length > 5000);
  expect(drawn).toBe(true);
  expect(errors).toEqual([]);
});

test('the three rules show their selector source code under the pseudocode', async ({ page }) => {
  await page.goto('/');
  const code = page.locator('#algorithms .extra', { hasText: 'The code behind the three rules' });
  await code.locator('summary').click();
  for (const fn of ['selectMax', 'selectShepperd', 'selectNorm'])
    await expect(code.locator('code', { hasText: `export function ${fn}` })).toHaveCount(1);
});

test('deep-dive panels are labelled by reader and the level filter hides them', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const advanced = page.locator('.extra[data-level="advanced"]');
  const n = await advanced.count();
  expect(n).toBeGreaterThan(1);
  // every panel starts closed and carries its level chip
  await expect(page.locator('details.extra[open]')).toHaveCount(0);
  await expect(page.locator('[data-level-count="advanced"]')).toHaveText(String(n));
  await expect(advanced.first().locator('.lvl')).toHaveText(/Advanced/i);

  // hide the advanced level from the reading-level menu: the panels go, and the choice survives a reload
  const openLevels = () => page.locator('#level-menu > summary').click();
  await openLevels();
  const chip = page.locator('[data-level-toggle="advanced"]');
  await chip.click();
  await expect(chip).toHaveAttribute('aria-pressed', 'false');
  await expect(advanced.first()).toBeHidden();
  await page.reload();
  await expect(page.locator('[data-level-toggle="advanced"]')).toHaveAttribute('aria-pressed', 'false');
  await expect(advanced.first()).toBeHidden();
  await openLevels();
  await page.locator('[data-level-toggle="advanced"]').click();
  await expect(advanced.first()).toBeVisible();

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
  await expect(page.locator('#insights-extras .lvl__name').first()).toHaveText('За напреднали');
  await expect(page.locator('#insights-extras .extra__title').first()).toContainText('дяловете');
  expect(errors).toEqual([]);
});

test('phone: the demo is on the first screen; the section menu jumps and closes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  // the demo comes straight after the title; its slider and its result are on the first screen
  const slider = await page.locator('#demo-angle').boundingBox();
  expect(slider!.y + slider!.height).toBeLessThan(844);
  const result = await page.locator('#demo-safe').boundingBox();
  expect(result!.y + result!.height).toBeLessThan(844);
  const menu = page.locator('.mobile-nav');
  await expect(menu).toBeVisible();
  await menu.locator('summary').click();
  await expect(menu.locator('a')).toHaveCount(7);
  await menu.locator('a[href="#experiment"]').click();
  await expect(menu).not.toHaveAttribute('open', '');
  await expect(page).toHaveURL(/#experiment$/);
});

test('sign jumps: the raw slew jumps at 270°, the fixed one does not', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.locator('#chart-slew').scrollIntoViewIfNeeded();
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
  const maxChip = page.locator('#steps-body .chip');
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

test('noisy matrices: computed when the chart comes into view, optimal beats max value', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await expect(page.locator('#noisy-note')).toBeEmpty();
  await page.locator('#chart-noisy').scrollIntoViewIfNeeded();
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

test('converter: a spacecraft attitude converts with every rule; bad matrices are flagged', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.locator('[data-preset="spacecraft"]').click();
  await expect(page.locator('#matrix-meta')).toContainText('Valid rotation');
  // q = q_z(30°) ⊗ q_y(20°) ⊗ q_x(10°)
  const q = page.locator('#conv-q');
  await expect(q).toContainText('0.951548');
  await expect(q).toContainText('0.0381345');
  for (const m of ['shepperd', 'norm']) {
    await page.locator(`[data-conv-method="${m}"]`).click();
    await expect(page.locator(`[data-conv-method="${m}"]`)).toHaveAttribute('aria-checked', 'true');
    await expect(q).toContainText('0.951548');
  }
  // noise: not a rotation, and |q| before normalising is not 1
  await page.locator('[data-preset="noisy"]').click();
  await expect(page.locator('#matrix-meta')).toContainText('Not exactly a rotation');
  await expect(page.locator('#conv-result')).toContainText('|q| before normalising');
  // a reflection has no quaternion
  const cells = page.locator('#matrix input');
  await axisAngle(page, 'x', 0);
  await cells.nth(8).fill('-1');
  await expect(page.locator('#matrix-meta')).toContainText('det C ≤ 0');
  expect(errors).toEqual([]);
});

test('converter steps: how the selected rule chose, the pivot and the other three components', async ({ page }) => {
  await page.goto('/');
  await axisAngle(page, 'x', 145);
  await page.locator('[data-conv-method="norm"]').click();
  const steps = page.locator('#steps-body');
  await expect(steps.locator('.trace-why')).toContainText('first term above k = 0.25');
  await expect(steps.locator('.trace-solve')).toContainText('0.3');
  await expect(page.locator('.tbar .eq-num').first()).toHaveText('(6)');
  await page.locator('[data-conv-method="shepperd"]').click();
  await expect(page.locator('#steps-title')).toContainText('Shepperd');
  await expect(steps.locator('.chip')).toContainText('Equation set 2');
});

test('navigation: one top link per section, contents panel and the comparison table after a run', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const links = page.locator('.topnav a');
  await expect(links).toHaveText(['Problem', 'Rules', 'Converter', 'Playground', 'Experiment', 'Findings', 'Beyond']);
  // each top link is a word of its section's heading
  for (const id of ['problem', 'algorithms', 'converter', 'playground', 'experiment', 'findings', 'beyond']) {
    const word = (await page.locator(`.topnav a[data-group="${id}"]`).textContent())!;
    await expect(page.locator(`#${id} h2`)).toContainText(new RegExp(word, 'i'));
  }
  // the problem comes first, the extras last
  const order = await page.locator('main > section').evaluateAll((s) => s.map((e) => e.id));
  expect(order).toEqual([
    'top',
    'problem',
    'algorithms',
    'converter',
    'playground',
    'experiment',
    'findings',
    'beyond',
  ]);
  await expect(page.locator('#findings-body > :first-child + .findings__answer')).toContainText(
    'Compute the largest component first',
  );
  await page.locator('#problem-body a[href="#algorithms"]').click();
  await expect(page).toHaveURL(/#algorithms$/);
  await expect(page.locator('.topnav a[data-group="algorithms"]')).toHaveClass(/is-active/);
  await page.locator('.topnav a[data-group="converter"]').click();
  await expect(page.locator('.topnav a[data-group="converter"]')).toHaveClass(/is-active/);

  // desktop: the top links are the navigation; the floating contents is for phones, past the hero
  await expect(page.locator('#toc-toggle')).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await expect(page.locator('#toc-toggle')).toBeHidden();
  await page.locator('#algorithms').evaluate((el) => el.scrollIntoView({ behavior: 'instant' }));
  await page.locator('#toc-toggle').click();
  const toc = page.locator('#toc-panel');
  await expect(toc).toBeVisible();
  await expect(toc.locator('a')).toHaveCount(
    (await page.locator('main > section.slide').count()) + (await page.locator('main h3.subhead[id]').count()),
  );
  await toc.locator('a[href="#x-stability"]').click();
  await expect(toc).toBeHidden();
  await expect(page).toHaveURL(/#x-stability$/);
  // reading down, the button steps aside so it covers nothing; scrolling up brings it back
  const tocBox = page.locator('#toc');
  await page.mouse.wheel(0, 300);
  await expect(tocBox).toHaveClass(/is-tucked/);
  await page.mouse.wheel(0, -150);
  await expect(tocBox).not.toHaveClass(/is-tucked/);
  await page.setViewportSize({ width: 1280, height: 720 });

  const comparison = page.locator('#comparison');
  await expect(comparison).toContainText('Running the experiment adds the measured time');
  await expect(comparison).not.toContainText('fastest here');
  await quickRun(page);
  await expect(comparison).not.toContainText('Running the experiment adds');
  await expect(comparison).toContainText('fastest here');
  expect(errors).toEqual([]);
  // "→ Why" in the findings opens the folded derivation it points to
  const why = page.locator('#a-same');
  await expect(why).not.toHaveAttribute('open', '');
  await page.locator('.findings__see[href="#a-same"]').click();
  await expect(why).toHaveAttribute('open', '');
  await expect(why).toBeInViewport();
});

test('the charts are downloaded only when the experiment comes near', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => /charts|chart\.js/i.test(r.url()) && asked.push(r.url()));
  await page.goto('/');
  await expect(page.locator('#demo-safe')).not.toBeEmpty();
  await page.waitForTimeout(500);
  expect(asked).toEqual([]);
  await page.locator('#chart-stability').scrollIntoViewIfNeeded();
  await expect.poll(() => asked.length).toBeGreaterThan(0);
  await expect
    .poll(() => page.locator('#chart-stability').evaluate((c: HTMLCanvasElement) => c.clientHeight))
    .toBeGreaterThan(0);
});

test('noisy-matrix table sorts by column and equations copy their LaTeX', async ({ page, context, browserName }) => {
  await page.goto('/');
  await page.locator('#chart-noisy').scrollIntoViewIfNeeded();
  const table = page.locator('#noisy-table table');
  await page.locator('#noisy-table').locator('xpath=ancestor::details[1]/summary').click();
  const first = () => table.locator('tbody tr:first-child td:first-child').getAttribute('data-v');
  const sigma = table.locator('thead tr:last-child th').first();
  const before = Number(await first());
  await sigma.locator('button').click();
  await expect(sigma).toHaveAttribute('aria-sort', 'ascending');
  await sigma.locator('button').click();
  await expect(sigma).toHaveAttribute('aria-sort', 'descending');
  expect(Number(await first())).toBeGreaterThan(before);

  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const btn = page.locator('#algorithms .eq-row .copy-btn').first();
  await btn.click();
  await expect(btn).toHaveClass(/is-copied/);
});

test('converter: always starting from q4 fails at 180° and drifts near it; the 3D views compare', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  // exactly half a turn: set 1 divides by zero, and the right-hand view has nothing to draw
  await page.locator('[data-preset="x180"]').click();
  await page.locator('[data-conv-method="naive"]').click();
  await expect(page.locator('#conv-result')).toContainText('divide by zero');
  await expect(page.locator('#attitude-q')).toBeHidden();
  await expect(page.locator('#attitude-q-empty')).toBeVisible();
  // max value on the same matrix: the attitudes agree, so one view is enough
  await page.locator('[data-conv-method="max"]').click();
  await expect(page.locator('#attitude-q-pane')).toBeHidden();
  await expect(page.locator('#attitude-agree')).toContainText('rebuilds this attitude');
  // almost half a turn: without normalising, |q| ≈ 1.66 and C(q) is not a rotation
  await page.locator('[data-preset="near180"]').click();
  await page.locator('[data-conv-method="naive"]').click();
  await page.locator('#conv-normalize').uncheck();
  await expect(page.locator('#conv-q')).toContainText('1.656');
  await expect(page.locator('#attitude-q-pane')).toBeVisible();
  await expect(page.locator('#attitude-q-caption')).toContainText('not a rotation');
  await page.locator('[data-conv-method="max"]').click();
  await expect(page.locator('#conv-q')).toContainText('1.000000000');
  expect(errors).toEqual([]);
});

test('further mathematics page: gimbal lock merges yaw and roll; the quaternion is unaffected', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await page.locator('.more-math a').click();
  await expect(page).toHaveURL(/math\.html$/);
  await expect(page.locator('#euler-title')).toHaveText('Euler angles and gimbal lock');
  await expect(page.locator('#euler-status')).toContainText('cos θ');
  await page.locator('[data-euler="lock"]').click();
  await expect(page.locator('#euler-status')).toContainText('Gimbal lock');
  const matrix = await page.locator('#euler-matrix').innerText();
  await page.locator('[data-euler="both"]').click();
  await expect(page.locator('#out-psi')).toHaveText('60°');
  // turning yaw and roll together leaves the matrix unchanged
  expect(await page.locator('#euler-matrix').innerText()).toBe(matrix);
  await expect(page.locator('#euler-quat')).toContainText('never below ½');
  // the language choice is shared with the main page
  await page.locator('#lang-toggle').click();
  await expect(page.locator('#euler-title')).toHaveText('Ойлерови ъгли и блокиране на кардана');
  await page.goto('/');
  await expect(page.locator('#problem-title')).toHaveText('Проблемът: кой компонент първи');
  expect(errors).toEqual([]);
});

test('for everyone: the plain page tells the Apollo story and has the same demo', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  // the Apollo line lands on the story
  await page.locator('.hero__apollo a').click();
  await expect(page).toHaveURL(/everyone\.html#p-apollo$/);
  await expect(page.locator('#p-apollo')).toBeInViewport();
  await page.goto('/');
  await page.locator('.hero a[href="everyone.html"]').click();
  await expect(page).toHaveURL(/everyone\.html$/);
  await expect(page.locator('#everyone-title')).toHaveText('Which way is the satellite pointing?');
  await expect(page.locator('.everyone__quote')).toContainText('fourth gimbal for Christmas');
  await page.locator('[data-demo-angle="180"]').click();
  await expect(page.locator('#demo-naive')).toHaveClass(/bad/);
  await page.locator('#lang-toggle').click();
  await expect(page.locator('#everyone-title')).toHaveText('Накъде гледа спътникът?');
  // the demo keeps its angle across the language switch
  await expect(page.locator('#demo-angle')).toHaveValue('180');
  expect(errors).toEqual([]);
});

test('results table and shares chart share the hover', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  await quickRun(page);
  const cell = page.locator('#results-table td[data-set="2"][data-method="norm"]');
  await cell.hover();
  await expect(cell).toHaveClass(/is-linked/);
  await expect(page.locator('#results-table td.is-linked')).toHaveCount(1);
  // hovering the row heading marks the set for all three rules
  await page.locator('#results-table tr[data-set-row="3"] th').hover();
  await expect(page.locator('#results-table td.is-linked')).toHaveCount(3);
  await page.locator('#problem-title').hover();
  await expect(page.locator('#results-table td.is-linked')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('hero demo: near half a turn the obvious method loses accuracy, at 180° it divides by zero', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto('/');
  const demo = page.locator('#hero-demo');
  await expect(demo.locator('#demo-out')).toHaveText('170.0°');
  await expect(demo.locator('.hero-demo__bar.is-first .hero-demo__name')).toHaveText('q₁');
  await demo.locator('[data-demo-angle="179.9"]').click();
  await expect(demo.locator('#demo-verdict')).toContainText(/times/);
  await expect(demo.locator('#demo-naive')).toHaveClass(/bad/);
  await demo.locator('[data-demo-angle="180"]').click();
  await expect(demo.locator('#demo-naive')).toContainText('divides by zero');
  await expect(demo.locator('#demo-safe')).toContainText('off by less than');
  await demo.locator('[data-demo-angle="90"]').click();
  await expect(demo.locator('#demo-verdict')).toContainText('at least as large');
  // the language switch keeps the angle
  await page.locator('#lang-toggle').click();
  await expect(demo.locator('#demo-out')).toHaveText('90.0°');
  await expect(demo.locator('h3')).toContainText('завъртете');
  expect(errors).toEqual([]);
});

test('converter: opens on half a turn and states the error in plain words', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-preset="x180"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#steps-body .chip')).toContainText('Equation set 2');
  // the axis-and-angle control shows the same rotation as the matrix
  await expect(page.locator('#axang-axis')).toHaveValue('x');
  await expect(page.locator('#axang-out')).toHaveText('180°');
  await page.locator('[data-preset="near180"]').click();
  await expect(page.locator('#axang-axis')).toHaveValue('x');
  await expect(page.locator('#axang-out')).toHaveText('179.999999°');
  await page.locator('[data-preset="spacecraft"]').click();
  await expect(page.locator('#axang-axis')).toHaveValue('random');
  await page.locator('[data-preset="x180"]').click();
  await expect(page.locator('.conv-plain')).toContainText('In plain words: the converted attitude is');
  await page.locator('[data-conv-method="naive"]').click();
  await expect(page.locator('#conv-result .bad')).toContainText('divide by zero');
  await page.locator('[data-preset="near180"]').click();
  await page.locator('#conv-normalize').uncheck();
  await expect(page.locator('.conv-plain')).toContainText('not a rotation');
});
