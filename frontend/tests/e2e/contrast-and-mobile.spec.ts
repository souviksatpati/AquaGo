import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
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

async function checkAxeContrast(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withRules(['color-contrast'])
    .analyze();

  const severe = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical'
  );
  if (severe.length > 0) {
    const details = severe
      .flatMap((v) =>
        v.nodes.map(
          (n) => `${n.target.join(' ')} :: ${n.failureSummary?.replace(/\n/g, ' ')}`
        )
      )
      .join('\n  - ');
    throw new Error(`[${label}] Color-contrast violations (${severe[0].nodes.length}):\n  - ${details}`);
  }
}

test.describe('Axe-Core Color Contrast & Mobile Landing/Login Verification', () => {
  test('Landing height reduced >=40%, Google SVG 4-color check, and axe-core contrast on public & login pages', async ({
    browser,
  }) => {
    test.setTimeout(150_000);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();

    // 1. Measure landing height at 390x844
    await page.goto('/?noloader=1', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('footer', { timeout: 10000 });
    await page.waitForTimeout(300);
    const height390 = await page.evaluate(() => document.documentElement.scrollHeight);
    console.log('NEW_LANDING_HEIGHT_390:', height390);
    expect(height390).toBeLessThanOrEqual(Math.round(4591 * 0.6)); // >= 40% shorter (<= 2755px)
    expect(height390).toBeLessThanOrEqual(844 * 4); // <= 4 screens

    // Check 0 price/rupee text on landing
    const landingText = await page.evaluate(() => document.body.innerText);
    expect(landingText).not.toMatch(/₹|\bRs\.?\b|\bprice\b|\bpricing\b|per 20L/i);

    // Screenshots & axe-core on Landing (390x844 & 1280x800, light & dark)
    await checkAxeContrast(page, 'landing-390-light');
    await page.screenshot({ path: path.join(VERIFY_DIR, 'mobile-landing-light.png'), fullPage: true });
    await page.locator('footer').scrollIntoViewIfNeeded();
    await page.screenshot({ path: path.join(VERIFY_DIR, 'mobile-footer-light.png') });

    await page.getByRole('button', { name: /toggle theme/i }).click();
    await page.waitForTimeout(250);
    await checkAxeContrast(page, 'landing-390-dark');
    await page.screenshot({ path: path.join(VERIFY_DIR, 'mobile-landing-dark.png'), fullPage: true });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.waitForTimeout(200);
    await checkAxeContrast(page, 'landing-1280-dark');
    await page.getByRole('button', { name: /toggle theme/i }).click();
    await page.waitForTimeout(200);
    await checkAxeContrast(page, 'landing-1280-light');

    // 2. Unified Login + Google 4-color SVG check at 360x740 & 390x844
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto('/login?role=customer&noloader=1', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.google-oauth-btn', { timeout: 10000 });

    const googleFills = await page
      .locator('.google-g-svg path')
      .evaluateAll((paths) => paths.map((p) => p.getAttribute('fill')));
    expect(googleFills).toEqual(['#4285F4', '#34A853', '#FBBC05', '#EA4335']);
    await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible();

    await page.screenshot({ path: path.join(VERIFY_DIR, 'mobile-login-360-light.png') });
    await checkAxeContrast(page, 'login-customer-360-light');

    // Sign Up tab label check
    await page.getByRole('tab', { name: 'Sign Up' }).click();
    await expect(page.getByRole('button', { name: 'Sign up with Google' })).toBeVisible();
    await page.getByRole('tab', { name: 'Log In' }).click();

    // Dark mode login check
    await page.getByRole('button', { name: /toggle theme/i }).click();
    await page.waitForTimeout(200);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'mobile-login-360-dark.png') });
    await checkAxeContrast(page, 'login-customer-360-dark');

    for (const r of ['dealer', 'partner', 'admin']) {
      await page.goto(`/login?role=${r}&noloader=1`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('form', { timeout: 10000 });
      await checkAxeContrast(page, `login-${r}-360-dark`);
    }

    await context.close();
  });

  test('Axe-core color contrast across all 9 Owner pages (390x844 & 1280x800, light & dark)', async ({
    browser,
  }) => {
    test.setTimeout(150_000);
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();

    const adminCreds = readAdminCreds();
    await page.goto('/login?role=admin&noloader=1', { waitUntil: 'domcontentloaded' });
    await page.fill('#login-id-admin', adminCreds.id);
    await page.fill('#login-pw-admin', adminCreds.password);
    await page.locator('.swipe-handle').focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/admin/, { timeout: 15000 });
    await page.getByRole('heading', { name: 'Operations Overview' }).waitFor({ timeout: 15000 });

    const routes = [
      '/admin?noloader=1',
      '/admin/orders?noloader=1',
      '/admin/stock?noloader=1',
      '/admin/products?noloader=1',
      '/admin/dealer-prices?noloader=1',
      '/admin/dealers?noloader=1',
      '/admin/partners?noloader=1',
      '/admin/bills?noloader=1',
      '/admin/settings?noloader=1',
    ];

    for (const r of routes) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(r, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(350);
      await checkAxeContrast(page, `${r}-390-light`);

      await page.getByRole('button', { name: /toggle theme/i }).click();
      await page.waitForTimeout(200);
      await checkAxeContrast(page, `${r}-390-dark`);

      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForTimeout(200);
      await checkAxeContrast(page, `${r}-1280-dark`);

      // Toggle back to light for next route
      await page.getByRole('button', { name: /toggle theme/i }).click();
      await page.waitForTimeout(150);
    }

    await context.close();
  });
});
