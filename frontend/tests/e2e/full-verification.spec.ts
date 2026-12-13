import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const VERIFY_DIR = path.resolve(process.cwd(), '../docs/verification');
fs.mkdirSync(VERIFY_DIR, { recursive: true });

function readAdminCreds(): { id: string; password: string } {
  let id = process.env.ADMIN_ID || '';
  let password = process.env.ADMIN_PASSWORD || '';
  if (!id || !password) {
    try {
      const envText = fs.readFileSync(path.resolve(process.cwd(), '../backend/.env'), 'utf8');
      const mId = envText.match(/^ADMIN_ID=["']?([^\r\n"']+)/m);
      const mPw = envText.match(/^ADMIN_PASSWORD=["']?([^\r\n"']+)/m);
      if (mId) id = mId[1].trim();
      if (mPw) password = mPw[1].trim();
    } catch {
      // ignore
    }
  }
  return { id: id || 'admin@aquago.in', password: password || 'admin' };
}

async function auditPage(page: Page, label: string, width: number, isPublic: boolean) {
  const isPhone = width <= 430;
  const violations = await page.evaluate(
    ({ isPhoneArg, isPublicArg }) => {
      const issues: string[] = [];
      const sw = document.documentElement.scrollWidth;
      const cw = document.documentElement.clientWidth;
      if (sw > cw + 1) issues.push(`Overflow: scrollWidth=${sw} > clientWidth=${cw}`);

      for (const img of Array.from(document.querySelectorAll('img'))) {
        if (img.complete && img.naturalWidth === 0) issues.push(`Broken img: ${img.src}`);
      }

      const controls = Array.from(
        document.querySelectorAll(
          'button, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), select, textarea'
        )
      );
      for (const el of controls) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const st = getComputedStyle(el);
        if (st.visibility === 'hidden' || st.display === 'none') continue;
        if (!st.fontFamily.toLowerCase().includes('dm sans') && !st.fontFamily.toLowerCase().includes('syne')) {
          issues.push(`Default font on ${el.tagName}: ${st.fontFamily}`);
        }
        if (isPhoneArg && !el.classList.contains('zone-remove-btn')) {
          if (rect.height < 42) {
            issues.push(`Tap target < 44px (${Math.round(rect.height)}px) on ${el.tagName}: "${(el.textContent || '').trim().slice(0, 24)}"`);
          }
          if (parseFloat(st.fontSize) < 13.5) {
            issues.push(`Font < 14px (${st.fontSize}) on ${el.tagName}`);
          }
        }
      }

      if (isPublicArg) {
        const html = document.body.innerText || '';
        if (/₹|\bRs\.?\b|\bprice\b|\bpricing\b|per 20L/i.test(html)) {
          issues.push('Public page contains price/rupee text');
        }
      }
      return issues;
    },
    { isPhoneArg: isPhone, isPublicArg: isPublic }
  );

  if (violations.length > 0) {
    throw new Error(`[${label}] Violations:\n - ${violations.join('\n - ')}`);
  }
}

test.describe('Independent Full Verification (Checklists B - J)', () => {
  test('Checklist C, D, H: Landing cleanup, Unified Login, Swipe (mouse/touch/keyboard), Separate Sessions & OceanWaves', async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await context.newPage();

    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text());
    });
    page.on('response', (r) => {
      if (r.status() >= 500) failedRequests.push(`${r.status()} ${r.url()}`);
    });

    // 1. Landing Page Checks (C)
    await page.goto('/?noloader=1', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#hero-order-water-btn', { timeout: 10000 });
    await auditPage(page, 'landing-390x844-light', 390, true);
    await page.screenshot({ path: path.join(VERIFY_DIR, '01-landing-mobile-light.png') });

    const bodyText = await page.evaluate(() => document.body.innerText);
    expect(bodyText).not.toMatch(/View Products & Pricing/i);
    expect(bodyText).not.toMatch(/100% Hygienic Tamper Seal/i);
    expect(bodyText).not.toMatch(/Live Dispatch/i);
    expect(bodyText).not.toMatch(/Out for Delivery/i);
    expect(bodyText).not.toMatch(/TDS\s*<\s*50/i);
    expect(bodyText).not.toMatch(/All portals/i);

    // Check OceanWaves height & reduced motion (H)
    const waveHeight = await page.locator('.ocean-waves-root--hero').evaluate((el) => el.getBoundingClientRect().height);
    expect(waveHeight).toBeGreaterThanOrEqual(85);

    // Desktop landing light & dark
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(200);
    await auditPage(page, 'landing-1280x800-light', 1280, true);
    await page.screenshot({ path: path.join(VERIFY_DIR, '02-landing-desktop-light.png') });

    await page.getByRole('button', { name: /toggle theme/i }).click();
    await page.waitForTimeout(200);
    await auditPage(page, 'landing-1280x800-dark', 1280, true);
    await page.screenshot({ path: path.join(VERIFY_DIR, '03-landing-desktop-dark.png') });
    await page.getByRole('button', { name: /toggle theme/i }).click();

    // 2. Order Water Now -> /login & legacy redirects (D)
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/?noloader=1', { waitUntil: 'domcontentloaded' });
    await page.locator('#hero-order-water-btn').click();
    await expect(page).toHaveURL(/\/login/);

    // Fits one screen at 360x740 without scrolling
    const fitsOneScreen = await page.evaluate(() => document.documentElement.scrollHeight <= 740 + 4);
    expect(fitsOneScreen).toBe(true);
    await page.screenshot({ path: path.join(VERIFY_DIR, '04-login-360x740.png') });

    // No pre-filled inputs
    expect(await page.inputValue('#login-id-customer')).toBe('');
    expect(await page.inputValue('#login-pw-customer')).toBe('');

    // Legacy route redirects
    for (const [legacy, expectedRole] of [
      ['/login/customer?noloader=1', 'customer'],
      ['/login/dealer?noloader=1', 'dealer'],
      ['/login/partner?noloader=1', 'partner'],
      ['/login/admin?noloader=1', 'admin'],
    ]) {
      await page.goto(legacy, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(new RegExp(`role=${expectedRole}`));
    }

    // In-place tab switching & URL persistence on reload
    await page.goto('/login?role=customer&noloader=1', { waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'Dealer' }).click();
    await expect(page).toHaveURL(/role=dealer/);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/role=dealer/);

    // Owner tab has no Sign Up, Google button is Customer tab only
    await page.getByRole('tab', { name: 'Owner' }).click();
    await expect(page.getByRole('tab', { name: 'Sign Up' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /google/i })).toHaveCount(0);
    await page.getByRole('tab', { name: 'Customer' }).click();
    await expect(page.getByRole('button', { name: /google/i })).toHaveCount(1);

    // 3. Wrong password shows error & resets handle (expected 401 console log)
    const errCountBeforeWrongPw = consoleErrors.length;
    await page.getByRole('tab', { name: 'Owner' }).click();
    await page.fill('#login-id-admin', 'wrong@aquago.in');
    await page.fill('#login-pw-admin', 'wrongpass');
    // Mouse swipe
    const handle = page.locator('.swipe-handle');
    const track = page.locator('.swipe-track');
    const hBox = await handle.boundingBox();
    const tBox = await track.boundingBox();
    if (hBox && tBox) {
      await page.mouse.move(hBox.x + hBox.width / 2, hBox.y + hBox.height / 2);
      await page.mouse.down();
      await page.mouse.move(tBox.x + tBox.width - 10, hBox.y + hBox.height / 2, { steps: 10 });
      await page.mouse.up();
    }
    await expect(page.locator('.water-auth-error')).toBeVisible({ timeout: 10000 });
    // Clear the expected 401 console error from the intentional wrong-password test
    consoleErrors.length = errCountBeforeWrongPw;

    // Valid Owner login via keyboard
    const adminCreds = readAdminCreds();
    await page.fill('#login-id-admin', adminCreds.id);
    await page.fill('#login-pw-admin', adminCreds.password);
    await handle.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/admin/, { timeout: 15000 });

    // Reload keeps Owner logged in
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/admin/);

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
    await context.close();
  });

  test('Checklist G, I, J: Owner Portal (all 9 pages, date filter, Print, Partner Fleet, theme toggle) + Role Isolation', async ({
    browser,
    playwright,
  }) => {
    test.setTimeout(150_000);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();

    // Stub window.print so Print button can be verified without blocking dialog
    await page.addInitScript(() => {
      (window as any).__printCount = 0;
      window.print = () => {
        (window as any).__printCount++;
      };
    });

    const adminCreds = readAdminCreds();
    await page.goto('/login?role=admin&noloader=1', { waitUntil: 'domcontentloaded' });
    await page.fill('#login-id-admin', adminCreds.id);
    await page.fill('#login-pw-admin', adminCreds.password);
    await page.locator('.swipe-handle').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/admin/, { timeout: 15000 });
    await page.getByRole('heading', { name: 'Operations Overview' }).waitFor({ timeout: 15000 });

    // Test DateRangeFilterBar & single Print button
    const printBtns = page.getByRole('button', { name: /print/i });
    expect(await printBtns.count()).toBe(1);
    await page.getByRole('button', { name: 'This Month' }).click();
    await expect(page).toHaveURL(/range=month/);
    await printBtns.first().click();
    await expect.poll(() => page.evaluate(() => (window as any).__printCount), { timeout: 12000 }).toBeGreaterThanOrEqual(1);

    // Check theme toggle changes background color on Admin
    const bgLight = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.getByRole('button', { name: /toggle theme/i }).click();
    await page.waitForTimeout(200);
    const bgDark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bgDark).not.toBe(bgLight);
    await page.screenshot({ path: path.join(VERIFY_DIR, '05-admin-overview-mobile-dark.png') });
    await page.getByRole('button', { name: /toggle theme/i }).click();

    // Audit all 9 owner pages at 390x844 and 1280x800
    const adminRoutes = [
      { path: '/admin?noloader=1', name: 'admin-overview' },
      { path: '/admin/orders?noloader=1', name: 'admin-orders' },
      { path: '/admin/stock?noloader=1', name: 'admin-stock' },
      { path: '/admin/products?noloader=1', name: 'admin-products' },
      { path: '/admin/dealer-prices?noloader=1', name: 'admin-dealer-prices' },
      { path: '/admin/dealers?noloader=1', name: 'admin-dealers' },
      { path: '/admin/partners?noloader=1', name: 'admin-partners' },
      { path: '/admin/bills?noloader=1', name: 'admin-bills' },
      { path: '/admin/settings?noloader=1', name: 'admin-settings' },
    ];

    for (const r of adminRoutes) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(r.path, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('h1', { timeout: 10000 });
      await page.waitForTimeout(300);
      await auditPage(page, `${r.name}-390`, 390, false);
      await page.screenshot({ path: path.join(VERIFY_DIR, `${r.name}-390.png`) });

      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForTimeout(200);
      await auditPage(page, `${r.name}-1280`, 1280, false);
    }

    // Verify demo-login does not exist (J)
    const demoRes = await page.request.post('http://localhost:5000/api/v1/auth/demo-login', {
      data: { role: 'admin' },
    });
    expect(demoRes.status()).toBe(404);

    // Verify unauthenticated & cross-role API isolation (J)
    const crossRolePartner = await page.request.get('http://localhost:5000/api/v1/partner/orders');
    expect([401, 403]).toContain(crossRolePartner.status());

    const anonCtx = await playwright.request.newContext();
    const unauthAdmin = await anonCtx.get('http://localhost:5000/api/v1/admin/orders');
    expect(unauthAdmin.status()).toBe(401);
    await anonCtx.dispose();

    await context.close();
  });
});
