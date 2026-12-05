import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = path.join(process.cwd(), 'test-results', 'screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

async function assertAdminPageHealth(page: Page, label: string) {
  const health = await page.evaluate(() => {
    const docEl = document.documentElement;
    return {
      overflow: docEl.scrollWidth > docEl.clientWidth + 1,
      scrollWidth: docEl.scrollWidth,
      clientWidth: docEl.clientWidth,
      bodyBg: getComputedStyle(document.body).backgroundColor,
    };
  });
  expect(health.overflow, `[${label}] Horizontal overflow: ${health.scrollWidth} > ${health.clientWidth}`).toBe(false);
}

test.describe('Prompt 3 Admin Portal E2E & Visual QA (360x740 & 1280x800, Light & Dark)', () => {
  test('Admin login, all pages, theme toggle, date filter URL/custom, print view, Price for Dealer, Dealers, Partner Fleet', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 740 },
    });
    const page = await context.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const adminId = process.env.ADMIN_ID || 'Prasanta@AquaGo2026';
    const adminPassword = process.env.ADMIN_PASSWORD || 'Prasanta@2026';

    // 1. Admin Login via SwipeToLogin keyboard
    await page.goto('/login/admin');
    await page.fill('#admin-id', adminId);
    await page.fill('#admin-password', adminPassword);
    await page.locator('.swipe-handle').focus();
    await page.locator('.swipe-handle').press('Enter');
    await page.waitForURL((u) => u.pathname === '/admin', { timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Operations Overview' })).toBeVisible();

    // 2. Date Filter Bar -> URL updates & Print button works
    await page.getByRole('button', { name: 'This Week' }).click();
    await expect(page).toHaveURL(/range=week/);
    await page.getByRole('button', { name: 'Custom' }).click();
    await expect(page).toHaveURL(/range=custom/);

    // Verify single Print button in filter bar
    expect(await page.locator('.btn-print-report').count()).toBe(1);

    // Trigger Print (stub window.print to avoid blocking dialog)
    await page.evaluate(() => {
      (window as any).__printCalled = false;
      window.print = () => {
        (window as any).__printCalled = true;
      };
    });
    await page.locator('.btn-print-report').click();
    await expect(page.locator('.print-only-report')).toBeAttached({ timeout: 10000 });
    const printed = await page.evaluate(() => (window as any).__printCalled);
    expect(printed).toBe(true);

    // 3. Theme Toggle on Mobile + Screenshot
    const beforeBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.locator('button[aria-label="Toggle theme"]').first().click();
    await page.waitForTimeout(200);
    const afterBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(afterBg).not.toBe(beforeBg);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '09-admin-overview-mobile-dark.png'), fullPage: true });

    // Toggle back to light
    await page.locator('button[aria-label="Toggle theme"]').first().click();

    // 4. Visit every Admin route on Mobile 360x740 and check overflow
    const routes = [
      '/admin',
      '/admin/orders',
      '/admin/stock',
      '/admin/products',
      '/admin/dealer-prices',
      '/admin/dealers',
      '/admin/partners',
      '/admin/bills',
      '/admin/settings',
    ];
    for (const r of routes) {
      await page.goto(r);
      await page.waitForTimeout(400);
      await assertAdminPageHealth(page, `mobile-${r}`);
    }

    // 5. Desktop 1280x800 check on Price for Dealer & Dealers & Bills
    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/admin/dealer-prices');
    await expect(page.getByRole('heading', { name: 'Price for Dealer' })).toBeVisible();
    await assertAdminPageHealth(page, 'desktop-dealer-prices');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '10-admin-dealer-prices-desktop.png'), fullPage: true });

    await page.goto('/admin/dealers');
    await expect(page.getByRole('heading', { name: 'Dealers' })).toBeVisible();
    await assertAdminPageHealth(page, 'desktop-dealers');

    await page.goto('/admin/partners');
    await expect(page.getByRole('heading', { name: 'Partner Fleet' })).toBeVisible();
    await assertAdminPageHealth(page, 'desktop-partners');

    await page.goto('/admin/bills');
    await expect(page.getByRole('heading', { name: 'Payments & Bills' })).toBeVisible();
    await assertAdminPageHealth(page, 'desktop-bills');

    expect(consoleErrors).toEqual([]);
    await context.close();
  });
});
