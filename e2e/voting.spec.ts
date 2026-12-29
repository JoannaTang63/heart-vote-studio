import { expect, test, type Page } from '@playwright/test';

function collectBrowserErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('response', (response) => {
    const isExpectedAnonymousProbe = response.url().endsWith('/api/auth/me') && response.status() === 401;
    if (response.status() >= 400 && !isExpectedAnonymousProbe) {
      errors.push(`http ${response.status()}: ${response.url()}`);
    }
  });
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    const text = message.text();
    const isBrowserAuthProbeLog = text.includes('status of 401');
    if (!isBrowserAuthProbeLog) errors.push(`console.error: ${text}`);
  });
  return errors;
}

async function loginWithDemoButton(page: Page, username: 'boss' | 'employee01' | 'employee03' | 'employee04' | 'employee05' | 'employee06' | 'employee10' | 'employee12'): Promise<void> {
  await page.goto('/');
  await page.getByTestId(`fill-${username}`).click();
  await page.getByTestId('login-submit').click();
  await expect(page.getByTestId('project-card-1')).toBeVisible();
}

test.describe('心愿投票所浏览器验收', () => {
  test('登录后固定 10 项，赞同可爱互动与额度提示、否定叠投与一键撤回可用', async ({ page }) => {
    const pageErrors = collectBrowserErrors(page);
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/');
    await page.screenshot({ path: 'test-results/login-desktop.png', fullPage: true });
    await page.getByTestId('fill-employee01').click();
    await page.getByTestId('login-submit').click();
    await expect(page.getByTestId('project-card-1')).toBeVisible();
    await expect(page.locator('[data-testid^="project-card-"]')).toHaveCount(10);
    await expect(page.getByText('新增项目')).toHaveCount(0);

    for (const id of [1, 2, 3]) {
      await page.getByTestId(`approve-btn-${id}`).click();
      await expect(page.getByTestId(`approve-btn-${id}`)).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(page.getByTestId('approvals-remaining')).toHaveText('0');

    await page.getByTestId('approve-btn-4').click();
    await expect(page.getByTestId('toast')).toContainText('赞同票用完');

    for (let i = 0; i < 3; i += 1) {
      await page.getByTestId('negative-plus-1').click();
    }
    await expect(page.getByTestId('my-negative-1')).toHaveText('3');
    await expect(page.getByTestId('negative-count-1')).toHaveText('3');
    await expect(page.getByTestId('approve-btn-1')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('approve-btn-1').click();
    await expect(page.getByTestId('approve-btn-1')).toHaveAttribute('aria-pressed', 'false');
    await page.getByTestId('approve-btn-1').click();
    await expect(page.getByTestId('approve-btn-1')).toHaveAttribute('aria-pressed', 'true');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: 'test-results/active-wallet-and-cards.png' });

    await page.getByTestId('negative-plus-1').click();
    await expect(page.getByTestId('toast')).toContainText('小乌云');

    await page.getByTestId('negative-minus-1').click();
    await expect(page.getByTestId('my-negative-1')).toHaveText('2');
    await page.getByTestId('negative-plus-2').click();
    await expect(page.getByTestId('my-negative-2')).toHaveText('1');
    await expect(page.getByTestId('negatives-remaining')).toHaveText('0');

    await page.getByTestId('clear-my-votes').click();
    await page.getByTestId('confirm-action').click();
    await expect(page.getByTestId('approvals-remaining')).toHaveText('3');
    await expect(page.getByTestId('negatives-remaining')).toHaveText('3');
    expect(pageErrors).toEqual([]);
  });

  test('多用户 SSE 实时更新，赞同名单公开，纯否定者身份对同事与老板隐藏', async ({ browser }) => {
    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const contextBoss = await browser.newContext();
    try {
      const secretPage = await contextA.newPage();
      const observerPage = await contextB.newPage();
      const bossPage = await contextBoss.newPage();
      const browserErrorLogs = [collectBrowserErrors(secretPage), collectBrowserErrors(observerPage), collectBrowserErrors(bossPage)];

      await Promise.all([
        loginWithDemoButton(secretPage, 'employee12'),
        loginWithDemoButton(observerPage, 'employee04'),
        loginWithDemoButton(bossPage, 'boss'),
      ]);

      await secretPage.getByTestId('negative-plus-6').click();
      await secretPage.getByTestId('negative-plus-6').click();
      await expect(secretPage.getByTestId('my-negative-6')).toHaveText('2');

      await expect(observerPage.getByTestId('negative-count-6')).toHaveText('2');
      await expect(bossPage.getByTestId('negative-count-6')).toHaveText('2');
      expect(await observerPage.locator('body').innerText()).not.toContain('程小鹿');
      expect(await bossPage.locator('body').innerText()).not.toContain('程小鹿');

      const apiSnapshot = await (await observerPage.request.get('/api/state')).text();
      expect(apiSnapshot).not.toContain('程小鹿');

      await observerPage.getByTestId('approve-btn-7').click();
      await expect(secretPage.getByTestId('approval-count-7')).toHaveText('1');
      await expect(secretPage.getByTestId('supporters-7')).toContainText('周知夏');

      await secretPage.getByTestId('negative-plus-7').click();
      await secretPage.getByTestId('approve-btn-7').click();
      await expect(observerPage.getByTestId('negative-count-7')).toHaveText('1');
      await expect(secretPage.getByTestId('approve-btn-7')).toHaveAttribute('aria-pressed', 'true');
      await expect(secretPage.getByTestId('my-negative-7')).toHaveText('1');
      expect(browserErrorLogs.flat()).toEqual([]);
    } finally {
      await Promise.all([contextA.close(), contextB.close(), contextBoss.close()]);
    }
  });

  test('老板开关与员工权限隔离，改密后可用新密码重新登录，移动端无横向溢出', async ({ browser }) => {
    const bossContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    try {
      const bossPage = await bossContext.newPage();
      const mobilePage = await mobileContext.newPage();
      const browserErrorLogs = [collectBrowserErrors(bossPage), collectBrowserErrors(mobilePage)];
      await loginWithDemoButton(bossPage, 'boss');
      await expect(bossPage.getByTestId('election-toggle')).toBeVisible();

      const desktopRail = await bossPage.evaluate(() => {
        const wallet = document.querySelector('.wallet-card')!.getBoundingClientRect();
        const ranking = document.querySelector('.ranking-card')!.getBoundingClientRect();
        return { gap: ranking.top - wallet.bottom, leftOffset: Math.abs(ranking.left - wallet.left) };
      });
      expect(desktopRail.gap).toBeGreaterThanOrEqual(10);
      expect(desktopRail.gap).toBeLessThan(60);
      expect(desktopRail.leftOffset).toBeLessThan(2);

      await loginWithDemoButton(mobilePage, 'employee06');
      await expect(mobilePage.getByTestId('election-toggle')).toHaveCount(0);

      await bossPage.getByTestId('election-toggle').click();
      await bossPage.getByTestId('confirm-action').click();
      await expect(bossPage.getByTestId('election-status')).toContainText('已截止');
      await expect(mobilePage.getByTestId('election-status')).toContainText('已截止');
      await expect(mobilePage.getByTestId('approve-btn-1')).toBeDisabled();

      await bossPage.getByTestId('election-toggle').click();
      await bossPage.getByTestId('confirm-action').click();
      await expect(mobilePage.getByTestId('election-status')).toContainText('进行中');

      await mobilePage.getByTestId('password-button').click();
      await mobilePage.getByTestId('current-password').fill('Vote@2026');
      await mobilePage.getByTestId('new-password').fill('CuteVote@2026');
      await mobilePage.getByTestId('password-submit').click();
      await expect(mobilePage.getByTestId('password-modal')).toHaveCount(0);
      await mobilePage.getByTestId('logout-button').click();
      await expect(mobilePage.getByTestId('login-submit')).toBeVisible();

      await mobilePage.getByTestId('login-username').fill('employee06');
      await mobilePage.getByTestId('login-password').fill('CuteVote@2026');
      await mobilePage.getByTestId('login-submit').click();
      await expect(mobilePage.getByTestId('project-card-1')).toBeVisible();

      const layout = await mobilePage.evaluate(() => {
        const card1 = document.querySelector('[data-testid="project-card-1"]')!.getBoundingClientRect();
        const card2 = document.querySelector('[data-testid="project-card-2"]')!.getBoundingClientRect();
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          sameColumn: Math.abs(card1.left - card2.left) < 2,
          stacked: card2.top > card1.bottom,
        };
      });
      expect(layout.scrollWidth).toBeLessThanOrEqual(layout.innerWidth + 1);
      expect(layout.sameColumn).toBe(true);
      expect(layout.stacked).toBe(true);

      const mobileOrder = await mobilePage.evaluate(() => {
        const wallet = document.querySelector('.wallet-card')!.getBoundingClientRect();
        const firstCard = document.querySelector('[data-testid="project-card-1"]')!.getBoundingClientRect();
        const ranking = document.querySelector('.ranking-card')!.getBoundingClientRect();
        return { walletTop: wallet.top, cardTop: firstCard.top, rankingTop: ranking.top };
      });
      expect(mobileOrder.walletTop).toBeLessThan(mobileOrder.cardTop);
      expect(mobileOrder.cardTop).toBeLessThan(mobileOrder.rankingTop);

      await mobilePage.getByTestId('approve-btn-1').click();
      await mobilePage.evaluate(() => window.scrollTo(0, 0));
      await mobilePage.screenshot({ path: 'test-results/mobile-top-viewport.png' });
      await mobilePage.getByTestId('project-card-1').scrollIntoViewIfNeeded();
      await mobilePage.screenshot({ path: 'test-results/mobile-card-viewport.png' });
      await mobilePage.screenshot({ path: 'test-results/mobile-verified.png', fullPage: true });

      await bossPage.getByTestId('approve-btn-1').click();
      await bossPage.getByTestId('approve-btn-2').click();
      for (let index = 0; index < 3; index += 1) {
        await bossPage.getByTestId('negative-plus-1').click();
      }
      await expect(bossPage.getByTestId('my-negative-1')).toHaveText('3');
      await bossPage.evaluate(() => window.scrollTo(0, 0));
      await bossPage.screenshot({ path: 'test-results/desktop-active-viewport.png' });
      await bossPage.screenshot({ path: 'test-results/desktop-verified.png', fullPage: true });
      expect(browserErrorLogs.flat()).toEqual([]);
    } finally {
      await Promise.all([bossContext.close(), mobileContext.close()]);
    }
  });
});
