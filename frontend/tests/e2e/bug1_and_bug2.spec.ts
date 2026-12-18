import { test, expect, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const VERIFY_DIR = path.resolve(process.cwd(), '../docs/verification');
fs.mkdirSync(VERIFY_DIR, { recursive: true });

function readAdminCreds(): { id: string; password: string } {
  let id = process.env.ADMIN_EMAIL || process.env.ADMIN_ID || '';
  let password = process.env.ADMIN_PASSWORD || '';
  if (!id || !password) {
    try {
      const envText = fs.readFileSync(path.resolve(process.cwd(), '../backend/.env'), 'utf8');
      const mEmail = envText.match(/^ADMIN_EMAIL=["']?([^\r\n"']+)/m);
      const mId = envText.match(/^ADMIN_ID=["']?([^\r\n"']+)/m);
      const mPw = envText.match(/^ADMIN_PASSWORD=["']?([^\r\n"']+)/m);
      if (mEmail) id = mEmail[1].trim();
      else if (mId) id = mId[1].trim();
      if (mPw) password = mPw[1].trim();
    } catch {
      // ignore
    }
  }
  return { id: id || 'aquago@email.com', password: password || 'AquaGo@2026' };
}

async function assertMobileLayoutHealthy(page: Page, label: string, primaryBtnSelector?: string) {
  await page.waitForTimeout(250);
  const stats = await page.evaluate((btnSel) => {
    const docEl = document.documentElement;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const overflowX = docEl.scrollWidth > docEl.clientWidth ? docEl.scrollWidth - docEl.clientWidth : 0;

    const fixedIssues: string[] = [];
    for (const el of document.querySelectorAll('*')) {
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed' || cs.position === 'sticky') {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0 || cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (el.classList.contains('dashboard-sidebar') && !el.classList.contains('open')) continue;
        if (r.right > vw + 2 || r.left < -2) {
          fixedIssues.push(`${el.className || el.tagName} x=[${Math.round(r.left)},${Math.round(r.right)}] vw=${vw}`);
        }
        if (cs.position === 'fixed' && (r.bottom > vh + 2 || r.top < -2)) {
          fixedIssues.push(`${el.className || el.tagName} y=[${Math.round(r.top)},${Math.round(r.bottom)}] vh=${vh}`);
        }
      }
    }

    const smallInputs: string[] = [];
    for (const inp of document.querySelectorAll('input, select, textarea')) {
      const r = inp.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const fs = parseFloat(getComputedStyle(inp).fontSize);
      if (fs < 16) smallInputs.push(`${inp.id || inp.className}:${fs}px`);
    }

    const tallSheets: string[] = [];
    for (const sheet of document.querySelectorAll('.cart-sheet-panel, .modal-card, .portal-modal-card')) {
      const r = sheet.getBoundingClientRect();
      if (r.height > vh + 2) tallSheets.push(`${sheet.className}:${Math.round(r.height)}>${vh}`);
    }

    let primaryCovered = false;
    if (btnSel) {
      const btn = btnSel.startsWith('text:')
        ? (Array.from(document.querySelectorAll('button')).find((b) =>
            b.textContent?.includes(btnSel.slice(5))
          ) as HTMLElement | undefined) || null
        : (document.querySelector(btnSel) as HTMLElement | null);
      if (btn) {
        btn.scrollIntoView({ block: 'center' });
        const br = btn.getBoundingClientRect();
        const cx = br.left + br.width / 2;
        const cy = br.top + br.height / 2;
        const topEl = document.elementFromPoint(cx, cy);
        if (topEl && topEl !== btn && !btn.contains(topEl)) {
          primaryCovered = true;
        }
      }
    }

    return { overflowX, fixedIssues, smallInputs, tallSheets, primaryCovered };
  }, primaryBtnSelector || null);

  expect(stats.overflowX, `[${label}] horizontal overflow`).toBe(0);
  expect(stats.fixedIssues, `[${label}] fixed/sticky outside viewport`).toEqual([]);
  expect(stats.smallInputs, `[${label}] inputs < 16px`).toEqual([]);
  expect(stats.tallSheets, `[${label}] sheet taller than viewport`).toEqual([]);
  expect(stats.primaryCovered, `[${label}] primary button covered`).toBe(false);
}

test.describe('Bug 1 & Bug 2 E2E Verification', () => {
  test.beforeAll(async ({ request }) => {
    // Wake Neon compute before running UI assertions
    await request.get('/health/ready').catch(() => {});
  });

  test('Bug 1: Partner sign-up -> waiting screen -> reject/re-apply -> owner approve -> portal', async ({ browser }) => {
    test.setTimeout(120_000);
    const ts = Date.now().toString(36);
    const partnerEmail = `e2e_part_${ts}@aquago-test.in`;
    const partnerPhone = `97${String(Date.now()).slice(-8)}`;
    const partnerName = `Partner ${ts}`;

    const partnerCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pPage = await partnerCtx.newPage();

    // 1. Partner Sign Up at 390x844
    await pPage.goto('/login?role=partner&mode=signup&noloader=1', { waitUntil: 'domcontentloaded' });
    await pPage.fill('#reg-name-partner', partnerName);
    await pPage.fill('#reg-mobile-partner', partnerPhone);
    await pPage.fill('#reg-email-partner', partnerEmail);
    await pPage.fill('#reg-addr-partner', 'Sarenga Bus Stand, Bankura');
    await pPage.fill('#reg-pw-partner', 'PartnerPass@2026');
    await pPage.fill('#reg-confirm-pw', 'PartnerPass@2026');

    await pPage.locator('.swipe-handle').scrollIntoViewIfNeeded();
    await pPage.locator('.swipe-handle').focus();
    await pPage.locator('.swipe-handle').press('Enter');
    await pPage.waitForTimeout(1000);
    console.log('BUG1_AFTER_SUBMIT_URL=', pPage.url());

    await pPage.getByRole('heading', { name: 'Waiting for owner approval' }).waitFor({ timeout: 30000 });
    await pPage.screenshot({ path: path.join(VERIFY_DIR, 'bug1-partner-pending-390.png') });

    // 2. Owner logs in and rejects with reason
    const adminCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const aPage = await adminCtx.newPage();
    const adminCreds = readAdminCreds();

    await aPage.goto('/login?role=admin&noloader=1', { waitUntil: 'domcontentloaded' });
    await aPage.fill('#login-id-admin', adminCreds.id);
    await aPage.fill('#login-pw-admin', adminCreds.password);
    await aPage.locator('.swipe-handle').scrollIntoViewIfNeeded();
    await aPage.locator('.swipe-handle').focus();
    await aPage.locator('.swipe-handle').press('Enter');
    await aPage.waitForURL(/\/admin/, { timeout: 30000 });

    await aPage.goto('/admin/partners?noloader=1', { waitUntil: 'domcontentloaded' });
    await aPage.getByRole('tab', { name: /Pending/i }).first().click();
    await aPage.getByText(partnerName).waitFor({ timeout: 25000 });

    // Reject partner
    const card = aPage.locator('.fleet-partner-card, tr').filter({ hasText: partnerName }).first();
    await card.getByRole('button', { name: /Reject/i }).click();
    await aPage.locator('textarea, input[placeholder*="reason" i]').first().fill('Add house number to address');
    await aPage.getByRole('button', { name: /Confirm Reject|Reject Application/i }).click();
    await aPage.getByRole('button', { name: /Confirm Reject|Reject Application/i }).waitFor({ state: 'hidden', timeout: 15000 });

    // 3. Partner refreshes -> sees rejection reason -> edits & re-applies
    await pPage.reload({ waitUntil: 'domcontentloaded' });
    await pPage.getByRole('heading', { name: 'Application Rejected' }).waitFor({ timeout: 10000 });
    await expect(pPage.getByText('Add house number to address')).toBeVisible();
    await pPage.getByRole('button', { name: /Edit Details & Re-apply/i }).click();
    await pPage.fill('#reapply-addr', 'House 12, Sarenga Bus Stand, Bankura');
    await pPage.getByRole('button', { name: /Submit Re-application/i }).click();
    await pPage.getByRole('heading', { name: 'Waiting for owner approval' }).waitFor({ timeout: 10000 });

    // 4. Owner approves partner -> partner reaches portal
    await aPage.reload({ waitUntil: 'domcontentloaded' });
    await aPage.getByRole('tab', { name: /Pending/i }).first().click();
    const card2 = aPage.locator('.fleet-partner-card, tr').filter({ hasText: partnerName }).first();
    await card2.getByRole('button', { name: /Approve/i }).click();
    await aPage.getByText('Partner approved.').waitFor({ timeout: 15000 });

    // Partner polling (every 10s) transitions automatically to Partner Portal
    await pPage.getByRole('button', { name: /Go Online|Go Offline/i }).first().waitFor({ timeout: 20000 });
    await pPage.screenshot({ path: path.join(VERIFY_DIR, 'bug1-partner-approved-390.png') });

    await partnerCtx.close();
    await adminCtx.close();
  });

  test('Bug 2: Customer & Dealer mobile order flow layout across phone viewports', async ({ browser }) => {
    test.setTimeout(240_000);
    const viewports = [
      { name: '320x568', width: 320, height: 568 },
      { name: '360x740', width: 360, height: 740 },
      { name: '390x844', width: 390, height: 844 },
      { name: '412x915', width: 412, height: 915 },
    ];

    for (const vp of viewports) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();

      // Register customer inside browser
      const ts = `${vp.width}_${Date.now().toString(36)}`;
      await page.goto('/?noloader=1', { waitUntil: 'domcontentloaded' });
      await page.evaluate(
        async ({ email, phone }) => {
          const r = await fetch('/api/v1/auth/customer/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ name: 'Mobile Buyer', phone, email, password: 'Password@123' }),
          });
          const j = await r.json();
          localStorage.setItem('ago_session_customer', JSON.stringify({ token: j.token, user: j.user }));
        },
        { email: `mob_${ts}@aquago-test.in`, phone: `92${String(Date.now()).slice(-8)}` }
      );

      await page.goto('/portal?noloader=1', { waitUntil: 'domcontentloaded' });
      await page.locator('button:has-text("Add Item")').first().waitFor({ timeout: 25000 });
      await assertMobileLayoutHealthy(page, `${vp.name}-catalog`);

      // Add Item -> Sticky Cart Bar
      await page.locator('button:has-text("Add Item")').first().click();
      await page.waitForSelector('.sticky-cart-bar', { timeout: 5000 });
      await assertMobileLayoutHealthy(page, `${vp.name}-cartbar`, '.btn-cart-checkout');

      // Open Cart Sheet & verify Cart Sheet sits ABOVE sticky cart bar
      await page.locator('.cart-bar-trigger').click();
      await page.waitForSelector('.cart-sheet-panel', { timeout: 5000 });
      const sheetOverBar = await page.evaluate(() => {
        const panel = document.querySelector('.cart-sheet-panel');
        if (!panel) return false;
        const r = panel.getBoundingClientRect();
        const topEl = document.elementFromPoint(r.left + r.width / 2, r.bottom - 10);
        return Boolean(topEl && (topEl === panel || panel.contains(topEl)));
      });
      expect(sheetOverBar, `[${vp.name}] cart-sheet-panel covered by sticky cart bar`).toBe(true);
      await assertMobileLayoutHealthy(page, `${vp.name}-cartsheet`);
      if (vp.name === '390x844') {
        await page.screenshot({ path: path.join(VERIFY_DIR, 'bug2-fixed-390-cartsheet.png') });
      }

      // Proceed to Checkout Step 1
      await page.locator('.cart-sheet-panel button:has-text("Checkout"), .cart-sheet-backdrop').first().press('Escape').catch(() => {});
      await page.locator('.cart-sheet-panel button:has-text("Close")').click().catch(() => {});
      await page.locator('.btn-cart-checkout').click();
      await page.waitForSelector('.checkout-stepper', { timeout: 5000 });
      await assertMobileLayoutHealthy(page, `${vp.name}-step1`);

      // Map has non-zero bounding box
      const mapBox = await page.locator('.location-leaflet-canvas').boundingBox();
      expect(mapBox && mapBox.width > 100 && mapBox.height >= 180, `[${vp.name}] map size invalid`).toBe(true);

      await page.fill('#chk-addr', 'Near Bus Stand, Sarenga');
      await page.fill('#chk-area', 'Sarenga');
      await page.fill('#chk-pin', '722150');
      if (vp.name === '390x844') {
        await page.screenshot({ path: path.join(VERIFY_DIR, 'bug2-fixed-390-step1.png') });
      }

      // Step 2 (Payment)
      await page.getByRole('button', { name: /Continue to Payment/i }).click();
      await assertMobileLayoutHealthy(page, `${vp.name}-step2`);

      // Step 3 (Confirm) & Place Order
      await page.getByRole('button', { name: /Review & Confirm|Review Order/i }).click();
      await assertMobileLayoutHealthy(page, `${vp.name}-step3`, 'text:Place Order');
      await page.getByRole('button', { name: /Place Order/i }).click();

      await page.getByText(/Order Placed|Order Confirmed|Order #/i).first().waitFor({ timeout: 45000 });
      await assertMobileLayoutHealthy(page, `${vp.name}-success`);

      // My Bills
      await page.goto('/portal/bills?noloader=1', { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(400);
      await assertMobileLayoutHealthy(page, `${vp.name}-bills`);

      await ctx.close();
    }

    // Dealer mobile order flow at 390x844
    const dCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const dPage = await dCtx.newPage();
    const dTs = Date.now().toString(36);
    const dEmail = `mob_dealer_${dTs}@aquago-test.in`;
    const dPhone = `93${String(Date.now()).slice(-8)}`;
    const adminCreds = readAdminCreds();

    await dPage.goto('/?noloader=1', { waitUntil: 'domcontentloaded' });
    await dPage.evaluate(
      async ({ email, phone, adminEmail, adminPw }) => {
        const reg = await fetch('/api/v1/auth/dealer/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            businessName: 'Mobile Dealer Co',
            contactName: 'Mobile Dealer',
            mobile: phone,
            email,
            businessAddress: 'Bankura Market',
            password: 'Password@123',
          }),
        });
        const regJson = await reg.json();
        const adm = await fetch('/api/v1/auth/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: adminEmail, password: adminPw }),
        });
        const admJson = await adm.json();
        await fetch(`/api/v1/admin/dealers/${regJson.user.id}/approve`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${admJson.token}` },
        });
        const log = await fetch('/api/v1/auth/dealer/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email, password: 'Password@123' }),
        });
        const logJson = await log.json();
        localStorage.setItem('ago_session_dealer', JSON.stringify({ token: logJson.token, user: logJson.user }));
      },
      { email: dEmail, phone: dPhone, adminEmail: adminCreds.id, adminPw: adminCreds.password }
    );

    await dPage.goto('/dealer?noloader=1', { waitUntil: 'domcontentloaded' });
    await dPage.locator('button:has-text("Add Item")').first().waitFor({ timeout: 20000 });
    await assertMobileLayoutHealthy(dPage, 'dealer-390-catalog');
    await dPage.locator('button:has-text("Add Item")').first().click();
    await dPage.waitForSelector('.sticky-cart-bar-wrap .sticky-cart-bar', { timeout: 5000 });
    await assertMobileLayoutHealthy(dPage, 'dealer-390-cartbar', '.sticky-checkout-btn');
    await dPage.screenshot({ path: path.join(VERIFY_DIR, 'bug2-fixed-390-dealer.png') });
    await dCtx.close();
  });
});
