import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const SCREENSHOT_DIR = path.join(process.cwd(), 'test-results', 'screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const API_BASE = 'http://localhost:5000/api/v1';

async function assertPageHealth(page: Page, label: string) {
  const health = await page.evaluate(() => {
    const docEl = document.documentElement;
    const body = document.body;
    const bodyBg = getComputedStyle(body).backgroundColor;
    const bodyColor = getComputedStyle(body).color;
    const overflow = docEl.scrollWidth > docEl.clientWidth + 1;
    const imgs = Array.from(document.querySelectorAll('img'))
      .filter((img) => !img.src.includes('tile.openstreetmap.org'))
      .map((img) => ({
        src: img.getAttribute('src') || '',
        complete: img.complete,
        naturalWidth: img.naturalWidth,
      }));
    const brokenImgs = imgs.filter((i) => !i.complete || i.naturalWidth === 0);
    return { bodyBg, bodyColor, overflow, scrollWidth: docEl.scrollWidth, clientWidth: docEl.clientWidth, brokenImgs };
  });

  expect(health.overflow, `[${label}] Horizontal overflow: ${health.scrollWidth} > ${health.clientWidth}`).toBe(false);
  expect(health.brokenImgs, `[${label}] Broken images: ${JSON.stringify(health.brokenImgs)}`).toEqual([]);
  return health;
}

async function assertThemeToggleWorks(page: Page, label: string) {
  const toggleBtn = page.locator('button[aria-label="Toggle theme"]').first();
  await expect(toggleBtn).toBeVisible();

  const beforeTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  const beforeBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await toggleBtn.click();
  await page.waitForTimeout(200);

  const afterTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
  const afterBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  expect(afterTheme).not.toBe(beforeTheme);
  expect(afterBg, `[${label}] Theme toggle should change computed background`).not.toBe(beforeBg);
}

test.describe('Prompt 2 E2E & Visual QA (Mobile 360x740 & Desktop 1280x800)', () => {
  const suffix = Date.now().toString(36);
  const rand8 = String(Date.now()).slice(-8);
  const custEmail = `e2e_cust_${suffix}@aquago-test.in`;
  const custPhone = `91${rand8}`;
  const dealerEmail = `e2e_dealer_${suffix}@aquago-test.in`;
  const dealerPhone = `92${rand8}`;
  const strongPw = 'AquaGoE2E#2026!';

  test('Role chooser, theme toggle, customer signup/swipe-login/reload/order, forgot password', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 740 },
      geolocation: { latitude: 23.2324, longitude: 87.0716 },
      permissions: ['geolocation'],
    });
    const page = await context.newPage();
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    // 1. Role Chooser (/login) - mobile 360x740 light & dark
    await page.goto('/login');
    await expect(page.getByText('Customer', { exact: true })).toBeVisible();
    await page.waitForTimeout(1600); // wait for splash LoadingScreen fade out
    await expect(page.getByText('Dealer', { exact: true })).toBeVisible();
    await expect(page.getByText('Delivery Partner', { exact: true })).toBeVisible();
    await expect(page.getByText('Admin (Owner)', { exact: true })).toBeVisible();
    expect(await page.locator('text=1-Click Demo').count()).toBe(0);

    await assertPageHealth(page, 'login-mobile-light');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-role-chooser-mobile-light.png'), fullPage: true });
    await assertThemeToggleWorks(page, 'login-mobile');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-role-chooser-mobile-dark.png'), fullPage: true });

    // Switch back to light for signup
    await page.locator('button[aria-label="Toggle theme"]').first().click();

    // 2. Customer Sign Up
    await page.goto('/register/customer');
    await page.fill('#cust-reg-name', 'E2E Customer');
    await page.fill('#cust-reg-mobile', custPhone);
    await page.fill('#cust-reg-email', custEmail);
    await page.fill('#cust-reg-password', strongPw);
    await page.fill('#cust-reg-confirm', strongPw);

    const swipeHandle = page.locator('.swipe-handle');
    await swipeHandle.focus();
    await swipeHandle.press('ArrowRight');

    await page.waitForURL((url) => url.pathname === '/portal', { timeout: 15000 });
    await expect(page.getByText('Order Pure Water')).toBeVisible();

    // 3. Reload page -> session restored automatically via cookie/storage
    await page.reload();
    await expect(page.getByText('Order Pure Water')).toBeVisible();
    await page.locator('.skeleton-card').first().waitFor({ state: 'detached', timeout: 10000 }).catch(() => {});
    await assertPageHealth(page, 'portal-mobile-light');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-customer-portal-mobile-light.png'), fullPage: true });

    // Toggle dark theme on Customer Portal
    await assertThemeToggleWorks(page, 'portal-mobile');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '04-customer-portal-mobile-dark.png'), fullPage: true });

    // 4. Add item & checkout with mocked geolocation
    const addBtn = page.locator('.fk-add-btn:not([disabled])').first();
    if ((await addBtn.count()) > 0) {
      await addBtn.click();
      await expect(page.locator('.sticky-cart-bar')).toBeVisible();
      await page.locator('.btn-cart-checkout').click();
      await expect(page.getByText('1. Delivery Location')).toBeVisible();
      await assertPageHealth(page, 'checkout-location-mobile');
    }

    // 5. Logout customer & test keyboard Swipe-to-Login
    await page.evaluate(() => localStorage.clear());
    await page.goto('/login/customer');
    await page.fill('#cust-identifier', custEmail);
    await page.fill('#cust-password', strongPw);
    await page.locator('.swipe-handle').focus();
    await page.locator('.swipe-handle').press('Enter');
    await page.waitForURL((url) => url.pathname === '/portal', { timeout: 15000 });

    // 6. Desktop 1280x800 check
    await page.setViewportSize({ width: 1280, height: 800 });
    await assertPageHealth(page, 'portal-desktop');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '05-customer-portal-desktop.png'), fullPage: true });

    // 7. Forgot password screen
    await page.goto('/forgot-password');
    await page.fill('#forgot-identifier', custEmail);
    await page.click('button[type="submit"]');
    await expect(page.getByText('If an account exists, we sent a password reset link.')).toBeVisible();

    expect(consoleErrors.filter((e) => !e.includes('nominatim'))).toEqual([]);
    await context.close();
  });

  test('Dealer signup -> pending screen -> owner approval -> dealer order & Partner portal check', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 740 },
    });
    const page = await context.newPage();

    // 1. Dealer Sign Up
    await page.goto('/register/dealer');
    await page.fill('#dealer-biz-name', 'E2E Aqua Depot');
    await page.fill('#dealer-contact-name', 'E2E Dealer');
    await page.fill('#dealer-mobile', dealerPhone);
    await page.fill('#dealer-email', dealerEmail);
    await page.fill('#dealer-address', 'Station Road, Bankura');
    await page.fill('#dealer-reg-password', strongPw);
    await page.fill('#dealer-reg-confirm', strongPw);

    await page.locator('.swipe-handle').focus();
    await page.locator('.swipe-handle').press('ArrowRight');

    await page.waitForURL((url) => url.pathname === '/dealer', { timeout: 15000 });
    await expect(page.getByRole('heading', { name: 'Waiting for owner approval' })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '06-dealer-pending-mobile.png'), fullPage: true });

    // 2. Approve dealer via backend API as Admin
    const adminLoginRes = await page.request.post(`${API_BASE}/auth/admin/login`, {
      data: {
        id: process.env.ADMIN_ID || 'Prasanta@AquaGo2026',
        password: process.env.ADMIN_PASSWORD || 'Prasanta@2026',
      },
    });
    expect(adminLoginRes.ok()).toBe(true);
    const { token: adminToken } = await adminLoginRes.json();

    const dealersRes = await page.request.get(`${API_BASE}/admin/dealers`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const { dealers } = await dealersRes.json();
    const myDealer = dealers.find((d: any) => d.email === dealerEmail);
    expect(myDealer).toBeTruthy();

    const approveRes = await page.request.post(`${API_BASE}/admin/dealers/${myDealer.id}/approve`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(approveRes.ok()).toBe(true);

    // Clear stale localStorage user so refresh cookie reloads approved dealer status
    await page.evaluate(() => localStorage.removeItem('ago_session_dealer'));
    await page.reload();
    await expect(page.getByText('Dealer Wholesale Order')).toBeVisible();
    await assertPageHealth(page, 'dealer-portal-mobile');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '07-dealer-portal-mobile.png'), fullPage: true });

    // 3. Partner login page health check
    await page.goto('/login/partner');
    await assertPageHealth(page, 'partner-login-mobile');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '08-partner-login-mobile.png'), fullPage: true });

    await context.close();
  });
});
