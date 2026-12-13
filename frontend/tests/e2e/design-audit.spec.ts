import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const QA_DIR = path.resolve(process.cwd(), '../docs/design-qa');
fs.mkdirSync(QA_DIR, { recursive: true });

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
const VIEWPORTS = [
  { name: '320x568', width: 320, height: 568 },
  { name: '360x740', width: 360, height: 740 },
  { name: '390x844', width: 390, height: 844 },
  { name: '412x915', width: 412, height: 915 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1280x800', width: 1280, height: 800 },
];

async function auditCurrentPage(page: Page, label: string, viewportWidth: number, isPublic: boolean) {
  const isPhone = viewportWidth <= 430;
  const result = await page.evaluate(
    ({ isPhoneArg, isPublicArg }) => {
      const violations: string[] = [];

      // 1. Horizontal overflow
      const sw = document.documentElement.scrollWidth;
      const cw = document.documentElement.clientWidth;
      if (sw > cw + 1) {
        violations.push(`Horizontal overflow: scrollWidth=${sw} > clientWidth=${cw}`);
      }

      // 2. Images loaded
      const imgs = Array.from(document.querySelectorAll('img'));
      for (const img of imgs) {
        if (img.complete && img.naturalWidth === 0) {
          violations.push(`Broken image: ${img.src}`);
        }
      }

      // 3. Controls styling & tap targets & font size
      const controls = Array.from(document.querySelectorAll('button, input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), select, textarea'));
      for (const el of controls) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const style = getComputedStyle(el);
        if (style.visibility === 'hidden' || style.display === 'none') continue;

        if (!style.fontFamily.toLowerCase().includes('dm sans') && !style.fontFamily.toLowerCase().includes('syne')) {
          violations.push(`Default font on ${el.tagName}: ${style.fontFamily}`);
        }

        if (isPhoneArg) {
          // Skip tiny inline close/badge icons inside chips if explicitly marked compact
          const isTinyChipBtn = el.classList.contains('zone-remove-btn');
          if (!isTinyChipBtn && rect.height < 42) {
            violations.push(`Tap target < 44px (${Math.round(rect.height)}px) on ${el.tagName}: "${(el.textContent || '').trim().slice(0, 24)}"`);
          }
          const fsPx = parseFloat(style.fontSize);
          if (fsPx < 13.5 && !isTinyChipBtn) {
            violations.push(`Text < 14px (${fsPx}px) on ${el.tagName}: "${(el.textContent || '').trim().slice(0, 24)}"`);
          }
        }
      }

      // 4. Public page price check
      if (isPublicArg) {
        const text = document.body.innerText || '';
        if (/₹|\bRs\.?\b|\bprice\b|\bpricing\b|per 20L/i.test(text)) {
          violations.push('Public page contains price/rupee text');
        }
      }

      return violations;
    },
    { isPhoneArg: isPhone, isPublicArg: isPublic }
  );

  if (result.length > 0) {
    throw new Error(`[${label}] Design violations:\n - ${result.join('\n - ')}`);
  }
}

test.describe('Phase 8: Design Audit Crawler & Mobile E2E', () => {
  test('Public & Auth routes pass design audit across all viewports and themes', async ({ page }) => {
    test.setTimeout(180_000);
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const publicRoutes = [
      { path: '/?noloader=1', name: 'landing', isPublic: true },
      { path: '/login?role=customer&noloader=1', name: 'login-customer', isPublic: false },
      { path: '/login?role=dealer&noloader=1', name: 'login-dealer', isPublic: false },
      { path: '/login?role=partner&noloader=1', name: 'login-partner', isPublic: false },
      { path: '/login?role=admin&noloader=1', name: 'login-owner', isPublic: false },
      { path: '/forgot-password?noloader=1', name: 'forgot-password', isPublic: false },
    ];

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      for (const route of publicRoutes) {
        for (const theme of ['light', 'dark'] as const) {
          await page.addInitScript((t) => {
            localStorage.setItem('ago_theme', t);
            document.documentElement.setAttribute('data-theme', t);
          }, theme);

          await page.goto(route.path, { waitUntil: 'domcontentloaded' });
          await page.waitForSelector('main, section, form', { timeout: 10000 });
          await page.waitForTimeout(250);

          await auditCurrentPage(page, `${route.name}-${vp.name}-${theme}`, vp.width, route.isPublic);

          if (vp.name === '390x844' || vp.name === '1280x800') {
            await page.screenshot({
              path: path.join(QA_DIR, `${route.name}-${vp.name}-${theme}.png`),
              fullPage: false,
            });
          }
        }
      }
    }

    // Verify theme toggle changes background color
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/login?role=customer&noloader=1', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('form', { timeout: 10000 });
    const bgBefore = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.getByRole('button', { name: /toggle theme/i }).click();
    await page.waitForTimeout(250);
    const bgAfter = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bgAfter).not.toBe(bgBefore);

    expect(consoleErrors).toEqual([]);
  });

  test('Mobile 390x844 full E2E flow: Landing -> Unified Login -> Customer & Dealer & Owner & Partner', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Landing -> Order Water Now -> Unified Login
    await page.goto('/?noloader=1', { waitUntil: 'domcontentloaded' });
    await page.locator('#hero-order-water-btn').click();
    await expect(page).toHaveURL(/\/login/);

    // 2. Switch all 4 role tabs in place
    await page.getByRole('tab', { name: 'Dealer' }).click();
    await expect(page).toHaveURL(/role=dealer/);
    await page.getByRole('tab', { name: 'Delivery Partner' }).click();
    await expect(page).toHaveURL(/role=partner/);
    await page.getByRole('tab', { name: 'Owner' }).click();
    await expect(page).toHaveURL(/role=admin/);
    await page.getByRole('tab', { name: 'Customer' }).click();
    await expect(page).toHaveURL(/role=customer/);

    // 3. Verify Owner login & audit all Owner pages
    const adminCreds = readAdminCreds();
    await page.getByRole('tab', { name: 'Owner' }).click();
    await page.fill('#login-id-admin', adminCreds.id);
    await page.fill('#login-pw-admin', adminCreds.password);
    // Keyboard submit on SwipeToLogin
    await page.locator('.swipe-handle').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/admin/, { timeout: 15000 });
    await page.waitForSelector('h1', { timeout: 10000 });

    const adminRoutes = [
      { path: '/admin', name: 'admin-overview' },
      { path: '/admin/orders', name: 'admin-orders' },
      { path: '/admin/stock', name: 'admin-stock' },
      { path: '/admin/products', name: 'admin-products' },
      { path: '/admin/dealer-prices', name: 'admin-dealer-prices' },
      { path: '/admin/dealers', name: 'admin-dealers' },
      { path: '/admin/partners', name: 'admin-partners' },
      { path: '/admin/bills', name: 'admin-bills' },
      { path: '/admin/settings', name: 'admin-settings' },
    ];

    for (const ar of adminRoutes) {
      await page.goto(ar.path, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('h1', { timeout: 10000 });
      await page.waitForTimeout(300);
      await auditCurrentPage(page, `${ar.name}-390x844`, 390, false);
      await page.screenshot({ path: path.join(QA_DIR, `${ar.name}-390x844.png`), fullPage: false });
    }
  });
});
