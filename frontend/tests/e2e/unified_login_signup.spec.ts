import { test, expect, type Page } from '@playwright/test';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const VERIFY_DIR = path.resolve(__dirname, '../../../docs/verification');

async function swipeByMouse(page: Page) {
  const track = page.locator('.swipe-track').first();
  const handle = page.locator('.swipe-handle').first();
  await handle.scrollIntoViewIfNeeded();
  const trackBox = await track.boundingBox();
  const handleBox = await handle.boundingBox();
  if (!trackBox || !handleBox) throw new Error('Swipe track/handle not visible');
  const startX = handleBox.x + handleBox.width / 2;
  const startY = handleBox.y + handleBox.height / 2;
  const endX = trackBox.x + trackBox.width - 10;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(endX, startY, { steps: 12 });
  await page.mouse.up();
}

async function swipeByTouchPointer(page: Page) {
  const track = page.locator('.swipe-track').first();
  const handle = page.locator('.swipe-handle').first();
  await handle.scrollIntoViewIfNeeded();
  const trackBox = await track.boundingBox();
  const handleBox = await handle.boundingBox();
  if (!trackBox || !handleBox) throw new Error('Swipe track/handle not visible');
  const startX = handleBox.x + handleBox.width / 2;
  const startY = handleBox.y + handleBox.height / 2;
  const endX = trackBox.x + trackBox.width - 8;

  await handle.dispatchEvent('pointerdown', {
    pointerId: 1,
    pointerType: 'touch',
    clientX: startX,
    clientY: startY,
  });
  await handle.dispatchEvent('pointermove', {
    pointerId: 1,
    pointerType: 'touch',
    clientX: endX,
    clientY: startY,
  });
  await handle.dispatchEvent('pointerup', {
    pointerId: 1,
    pointerType: 'touch',
    clientX: endX,
    clientY: startY,
  });
}

async function assertUnifiedLayout(page: Page) {
  // 1. No horizontal overflow
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  expect(overflow).toBe(false);

  // 2. "Fill in required fields" must never appear
  await expect(page.locator('body')).not.toContainText('Fill in required fields');

  // 3. Log In | Sign Up toggle is fully inside viewport and not covered
  const modeSwitch = page.locator('.unified-mode-switch');
  if (await modeSwitch.count()) {
    const box = await modeSwitch.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      const vp = page.viewportSize()!;
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
      expect(box.y + box.height).toBeLessThanOrEqual(vp.height);

      // Center of Log In and Sign Up buttons should not be occluded by top tabs
      const signupTab = page.locator('.unified-mode-btn').nth(1);
      const sBox = await signupTab.boundingBox();
      if (sBox) {
        const hit = await page.evaluate(({ x, y }) => {
          const el = document.elementFromPoint(x, y);
          return !!el?.closest('.unified-mode-switch');
        }, { x: sBox.x + sBox.width / 2, y: sBox.y + sBox.height / 2 });
        expect(hit).toBe(true);
      }
    }
  }

  // 4. Swipe control does not overlap bottom role tabs and has >= 16px clearance
  const swipeTrack = page.locator('.swipe-track').first();
  const bottomTabs = page.locator('.unified-role-pair--bottom');
  if ((await swipeTrack.count()) && (await bottomTabs.count())) {
    await page.locator('.swipe-submit-wrap').scrollIntoViewIfNeeded();
    const sBox = await swipeTrack.boundingBox();
    const bBox = await bottomTabs.boundingBox();
    if (sBox && bBox) {
      expect(bBox.y - (sBox.y + sBox.height)).toBeGreaterThanOrEqual(16);
    }
  }
}

test.describe('Unified Login & Sign Up Fixes', () => {
  test('layout, missing address bounce-back, mocked reverse-geocode + mouse swipe on Partner (390x844 light & 360x740 dark)', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      permissions: ['geolocation'],
      geolocation: { latitude: 22.7712, longitude: 87.0315 },
    });
    const page = await context.newPage();

    let registerCalls = 0;
    await page.route('**/api/v1/auth/partner/register', async (route) => {
      registerCalls += 1;
      await route.continue();
    });
    await page.route('**/api/v1/auth/reverse-geocode**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          address: 'Sarenga Main Road, Bankura, West Bengal 722150',
        }),
      });
    });

    await page.goto('/login?role=partner&mode=signup&noloader=1');
    await expect(page.locator('.unified-mode-switch')).toBeVisible();
    await assertUnifiedLayout(page);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'unified-partner-signup-390.png') });

    // Check 360x740 dark theme layout
    await page.setViewportSize({ width: 360, height: 740 });
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await assertUnifiedLayout(page);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'unified-partner-signup-360-dark.png') });

    // Back to 390x844 light for interaction flow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));

    const suffix = Date.now().toString(36);
    const phone = `95${Math.floor(10000000 + Math.random() * 89999999)}`;
    const email = `p_uni_${suffix}@aquago-test.in`;

    await page.fill('#reg-name-partner', 'Arjun Partner');
    await page.fill('#reg-mobile-partner', phone);
    await page.fill('#reg-email-partner', email);
    await page.fill('#reg-pw-partner', 'PartnerPass@2026');
    await page.fill('#reg-confirm-pw', 'PartnerPass@2026');

    // Submit with address missing -> handle bounces back, error shows under field, nothing sent to server
    await swipeByMouse(page);
    expect(registerCalls).toBe(0);
    await expect(page.locator('.unified-validation-summary')).toContainText('Home Address');
    await expect(page.locator('[data-field="homeAddress"] .field-inline-error')).toBeVisible();
    await expect(page.locator('#reg-addr-partner')).toBeFocused();
    await page.screenshot({ path: path.join(VERIFY_DIR, 'unified-validation-error-390.png') });

    // Click "Use my current location" -> reverse geocoding fills #reg-addr-partner automatically
    await page.getByRole('button', { name: /Use my current location/i }).click();
    await expect(page.getByRole('button', { name: /Location pinned/i })).toBeVisible();
    await expect(page.locator('#reg-addr-partner')).toHaveValue('Sarenga Main Road, Bankura, West Bengal 722150');

    // Swipe to sign up by mouse -> submits once and reaches waiting screen
    await swipeByMouse(page);
    await expect(page.getByRole('heading', { name: /Waiting for owner approval/i })).toBeVisible({ timeout: 30000 });
    expect(registerCalls).toBe(1);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'unified-partner-waiting-390.png') });

    await context.close();
  });

  test('reverse geocode failure shows hint, focuses field, manual entry + fallback tap button succeeds (360x740)', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 360, height: 740 },
      permissions: ['geolocation'],
      geolocation: { latitude: 22.7712, longitude: 87.0315 },
    });
    const page = await context.newPage();

    await page.route('**/api/v1/auth/reverse-geocode**', async (route) => {
      await route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ error: 'Down' }) });
    });

    await page.goto('/login?role=partner&mode=signup&noloader=1');
    const suffix = Date.now().toString(36);
    const phone = `94${Math.floor(10000000 + Math.random() * 89999999)}`;
    const email = `p_fail_${suffix}@aquago-test.in`;

    await page.fill('#reg-name-partner', 'Suman Partner');
    await page.fill('#reg-mobile-partner', phone);
    await page.fill('#reg-email-partner', email);
    await page.fill('#reg-pw-partner', 'PartnerPass@2026');
    await page.fill('#reg-confirm-pw', 'PartnerPass@2026');

    await page.getByRole('button', { name: /Use my current location/i }).click();
    await expect(page.getByRole('button', { name: /Location pinned/i })).toBeVisible();
    await expect(page.locator('.unified-loc-hint')).toContainText('We pinned your location. Please also type your address.');
    await expect(page.locator('#reg-addr-partner')).toBeFocused();
    await page.screenshot({ path: path.join(VERIFY_DIR, 'unified-geocode-fail-390.png') });

    await page.fill('#reg-addr-partner', 'Near Sarenga Market, Bankura 722150');
    await page.getByRole('button', { name: /Trouble swiping\? Tap here to sign up/i }).click();
    await expect(page.getByRole('heading', { name: /Waiting for owner approval/i })).toBeVisible({ timeout: 30000 });

    await context.close();
  });

  test('Dealer Sign Up via keyboard, Customer Sign Up via touch + duplicate error, and Log In swipe', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      permissions: ['geolocation'],
      geolocation: { latitude: 22.7712, longitude: 87.0315 },
    });
    const page = await context.newPage();

    await page.route('**/api/v1/auth/reverse-geocode**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ address: 'Station Road, Sarenga, Bankura 722150' }),
      });
    });

    // 1. Dealer Sign Up with mocked geolocation + keyboard ArrowRight on swipe handle
    const suffix = Date.now().toString(36);
    const dealerPhone = `93${Math.floor(10000000 + Math.random() * 89999999)}`;
    const dealerEmail = `d_uni_${suffix}@aquago-test.in`;

    await page.goto('/login?role=dealer&mode=signup&noloader=1');
    await assertUnifiedLayout(page);
    await page.fill('#reg-biz-name', 'Sarenga Pure Traders');
    await page.fill('#reg-contact-name', 'Prashanta Dealer');
    await page.fill('#reg-mobile-dealer', dealerPhone);
    await page.fill('#reg-email-dealer', dealerEmail);
    await page.getByRole('button', { name: /Use my current location/i }).click();
    await expect(page.locator('#reg-addr-dealer')).toHaveValue('Station Road, Sarenga, Bankura 722150');
    await page.fill('#reg-pw-dealer', 'DealerPass@2026');

    const handle = page.locator('.swipe-handle').first();
    await handle.scrollIntoViewIfNeeded();
    await handle.focus();
    await handle.press('ArrowRight');
    await expect(page.getByRole('heading', { name: /Waiting for owner approval/i })).toBeVisible({ timeout: 30000 });

    // 2. Customer Sign Up via touch pointer swipe -> logs into /portal
    const custPhone = `92${Math.floor(10000000 + Math.random() * 89999999)}`;
    const custEmail = `c_uni_${suffix}@aquago-test.in`;
    await page.goto('/login?role=customer&mode=signup&noloader=1');
    await assertUnifiedLayout(page);
    await page.fill('#reg-name-customer', 'Riya Customer');
    await page.fill('#reg-mobile-customer', custPhone);
    await page.fill('#reg-email-customer', custEmail);
    await page.fill('#reg-pw-customer', 'CustPass@2026');
    await page.fill('#reg-confirm-pw', 'CustPass@2026');
    await swipeByTouchPointer(page);
    await page.waitForURL('**/portal**', { timeout: 15000 });

    // Log out customer (clear session + HTTP-only cookie) and test duplicate email inline error
    await page.evaluate(async () => {
      localStorage.removeItem('ago_session_customer');
      await fetch('/api/v1/auth/customer/logout', { method: 'POST', credentials: 'include' });
    });
    await page.goto('/login?role=customer&mode=signup&noloader=1');
    await page.fill('#reg-name-customer', 'Riya Duplicate');
    await page.fill('#reg-mobile-customer', `91${Math.floor(10000000 + Math.random() * 89999999)}`);
    await page.fill('#reg-email-customer', custEmail);
    await page.fill('#reg-pw-customer', 'CustPass@2026');
    await page.fill('#reg-confirm-pw', 'CustPass@2026');
    await page.getByRole('button', { name: /Trouble swiping\? Tap here to sign up/i }).click();
    await expect(page.locator('[data-field="email"] .field-inline-error')).toContainText('already registered', { timeout: 10000 });

    // 3. Log In swipe: wrong password shows error and resets, valid password logs in
    await page.goto('/login?role=customer&noloader=1');
    await assertUnifiedLayout(page);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'unified-login-390.png') });
    await page.fill('#login-id-customer', custEmail);
    await page.fill('#login-pw-customer', 'WrongPass@999');
    await swipeByMouse(page);
    await expect(page.locator('.water-auth-error')).toBeVisible({ timeout: 10000 });

    await page.fill('#login-pw-customer', 'CustPass@2026');
    await swipeByMouse(page);
    await page.waitForURL('**/portal**', { timeout: 15000 });

    await context.close();
  });
});
