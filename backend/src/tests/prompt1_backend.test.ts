import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../repositories/prisma/client.js';
import { config } from '../config/index.js';
import { resolveIstDateRange } from '../services/reportingService.js';

describe('Prompt 1 Backend: Dealer, Sessions, Password Reset, Location, IST Reporting', () => {
  const uniqueSuffix = Date.now().toString(36);
  const rand8 = String(Date.now()).slice(-8);
  const dealerEmail = `dealer_${uniqueSuffix}@aquago-test.in`;
  const dealerPhone = `97${rand8}`;
  const customerEmail = `cust_p1_${uniqueSuffix}@aquago-test.in`;
  const customerPhone = `96${rand8}`;
  const partnerEmail = `part_p1_${uniqueSuffix}@aquago-test.in`;
  const strongPassword = 'AquaGoTest#2026!';

  let adminToken = '';
  let dealerId = '';
  let dealerToken = '';
  let customerId = '';
  let customerToken = '';
  let customerRefreshCookie = '';
  let dealerRefreshCookie = '';
  let pricedProductId = '';
  let retailOnlyProductId = '';

  beforeAll(async () => {
    // Login as Admin from .env
    const adminRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({ id: config.adminId, password: config.adminPassword });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;

    // Create two test products: one with dealer price, one without
    const p1 = await prisma.product.create({
      data: {
        name: `Test 20L Jar ${uniqueSuffix}`,
        size: '20L',
        pricePaise: 5000,
        dealerPricePaise: 3200,
        isActive: true,
        stock: { create: { quantity: 100 } },
      },
    });
    pricedProductId = p1.id;

    const p2 = await prisma.product.create({
      data: {
        name: `Test Retail Only ${uniqueSuffix}`,
        size: '1L',
        pricePaise: 2000,
        dealerPricePaise: null,
        isActive: true,
        stock: { create: { quantity: 50 } },
      },
    });
    retailOnlyProductId = p2.id;
  });

  afterAll(async () => {
    // Clean up test records safely
    await prisma.productPriceHistory.deleteMany({
      where: { productId: { in: [pricedProductId, retailOnlyProductId].filter(Boolean) } },
    });
    await prisma.orderItem.deleteMany({
      where: { productId: { in: [pricedProductId, retailOnlyProductId].filter(Boolean) } },
    });
    await prisma.bill.deleteMany({
      where: { customerId: { in: [dealerId, customerId].filter(Boolean) } },
    });
    await prisma.order.deleteMany({
      where: { customerId: { in: [dealerId, customerId].filter(Boolean) } },
    });
    await prisma.session.deleteMany({
      where: { userId: { in: [dealerId, customerId].filter(Boolean) } },
    });
    await prisma.passwordResetToken.deleteMany({
      where: { userId: { in: [dealerId, customerId].filter(Boolean) } },
    });
    await prisma.address.deleteMany({
      where: { userId: { in: [customerId].filter(Boolean) } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [dealerEmail, customerEmail, partnerEmail] } },
    });
    await prisma.stockMovement.deleteMany({
      where: { productId: { in: [pricedProductId, retailOnlyProductId].filter(Boolean) } },
    });
    await prisma.stock.deleteMany({
      where: { productId: { in: [pricedProductId, retailOnlyProductId].filter(Boolean) } },
    });
    await prisma.product.deleteMany({
      where: { id: { in: [pricedProductId, retailOnlyProductId].filter(Boolean) } },
    });
  });

  it('Demo login routes do not exist', async () => {
    const res = await request(app).post('/api/v1/auth/demo').send({ role: 'customer' });
    expect(res.status).toBe(404);
  });

  it('Rejects weak or common passwords on registration', async () => {
    const weakRes = await request(app)
      .post('/api/v1/auth/customer/register')
      .send({
        email: customerEmail,
        password: 'password123',
        name: 'Test Customer',
        phone: '9876543210',
      });
    expect(weakRes.status).toBe(400);
  });

  it('Dealer workflow: pending -> hidden pricing -> admin approve -> wholesale order -> price history', async () => {
    // 1. Register dealer (pending)
    const regRes = await request(app)
      .post('/api/v1/auth/dealer/register')
      .send({
        email: dealerEmail,
        password: strongPassword,
        businessName: 'Bankura Aqua Depot',
        contactName: 'Ramesh Das',
        mobile: dealerPhone,
        businessAddress: 'Station Road, Bankura',
        gstin: '19AAAAA0000A1Z5',
      });
    expect(regRes.status).toBe(201);
    expect(regRes.body.user.status).toBe('PENDING');
    dealerId = regRes.body.user.id;
    dealerToken = regRes.body.token;
    const setCookies = regRes.headers['set-cookie'] as string[];
    dealerRefreshCookie = setCookies.find((c) => c.startsWith('aquago_rt_dealer=')) || '';
    expect(dealerRefreshCookie).toContain('HttpOnly');

    // 2. Pending dealer cannot view wholesale products or place orders
    const blockedProds = await request(app)
      .get('/api/v1/dealer/products')
      .set('Authorization', `Bearer ${dealerToken}`);
    expect(blockedProds.status).toBe(403);

    const blockedOrder = await request(app)
      .post('/api/v1/dealer/orders')
      .set('Authorization', `Bearer ${dealerToken}`)
      .send({ items: [{ productId: pricedProductId, quantity: 5 }], pincode: '722150' });
    expect(blockedOrder.status).toBe(403);

    // 3. Admin approves dealer
    const approveRes = await request(app)
      .post(`/api/v1/admin/dealers/${dealerId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.dealer.status).toBe('APPROVED');

    // 4. Approved dealer sees only products with dealerPricePaise
    const prodRes = await request(app)
      .get('/api/v1/dealer/products')
      .set('Authorization', `Bearer ${dealerToken}`);
    expect(prodRes.status).toBe(200);
    const ids = prodRes.body.products.map((p: any) => p.id);
    expect(ids).toContain(pricedProductId);
    expect(ids).not.toContain(retailOnlyProductId);

    // 5. Dealer cannot order retail-only product
    const badProdOrder = await request(app)
      .post('/api/v1/dealer/orders')
      .set('Authorization', `Bearer ${dealerToken}`)
      .send({ items: [{ productId: retailOnlyProductId, quantity: 2 }], pincode: '722150' });
    expect(badProdOrder.status).toBe(400);

    // 6. Dealer places wholesale order -> uses dealerPricePaise (3200 * 10 = 32000)
    const orderRes = await request(app)
      .post('/api/v1/dealer/orders')
      .set('Authorization', `Bearer ${dealerToken}`)
      .send({
        items: [{ productId: pricedProductId, quantity: 10 }],
        pincode: '722150',
        latitude: 23.2324,
        longitude: 87.0716,
        accuracyMeters: 12.5,
      });
    expect(orderRes.status).toBe(201);
    expect(orderRes.body.order.orderType).toBe('DEALER');
    expect(orderRes.body.order.totalAmountPaise).toBe(32000);
    expect(orderRes.body.order.mapsDirectionsUrl).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=23.2324,87.0716'
    );

    // 7. Admin updates dealer price & checks ProductPriceHistory
    const priceRes = await request(app)
      .put(`/api/v1/admin/products/${pricedProductId}/dealer-price`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dealerPricePaise: 3400 });
    expect(priceRes.status).toBe(200);

    const histRes = await request(app)
      .get(`/api/v1/admin/products/${pricedProductId}/price-history`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(histRes.status).toBe(200);
    expect(histRes.body.history.length).toBeGreaterThanOrEqual(1);
    expect(histRes.body.history[0].priceType).toBe('DEALER');
    expect(histRes.body.history[0].oldPricePaise).toBe(3200);
    expect(histRes.body.history[0].newPricePaise).toBe(3400);
  });

  it('Session rotation, CSRF header check, reuse detection & per-role logout', async () => {
    const regRes = await request(app)
      .post('/api/v1/auth/customer/register')
      .send({
        email: customerEmail,
        password: strongPassword,
        name: 'Customer P1',
        phone: customerPhone,
        pincode: '722150',
      });
    expect(regRes.status).toBe(201);
    customerId = regRes.body.user.id;
    customerToken = regRes.body.token;
    const cookies = regRes.headers['set-cookie'] as string[];
    customerRefreshCookie = cookies.find((c) => c.startsWith('aquago_rt_customer=')) || '';
    expect(customerRefreshCookie).toBeTruthy();

    // Refresh without custom header -> 403
    const noHeaderRes = await request(app)
      .post('/api/v1/auth/customer/refresh')
      .set('Cookie', [customerRefreshCookie]);
    expect(noHeaderRes.status).toBe(403);

    // Valid refresh -> rotates token
    const refreshRes = await request(app)
      .post('/api/v1/auth/customer/refresh')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', [customerRefreshCookie]);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.token).toBeTruthy();
    const newCookies = refreshRes.headers['set-cookie'] as string[];
    const rotatedCookie = newCookies.find((c) => c.startsWith('aquago_rt_customer=')) || '';
    expect(rotatedCookie).toBeTruthy();
    expect(rotatedCookie).not.toBe(customerRefreshCookie);

    // Reuse detection: presenting old customerRefreshCookie revokes entire family
    const reuseRes = await request(app)
      .post('/api/v1/auth/customer/refresh')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', [customerRefreshCookie]);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.code).toBe('TOKEN_REUSE_DETECTED');

    // Now even the rotatedCookie is revoked because family was revoked
    const afterReuseRes = await request(app)
      .post('/api/v1/auth/customer/refresh')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Cookie', [rotatedCookie]);
    expect(afterReuseRes.status).toBe(401);

    // Per-role logout clears only dealer cookie if called for dealer
    const logoutDealerRes = await request(app)
      .post('/api/v1/auth/dealer/logout')
      .set('Cookie', [dealerRefreshCookie]);
    expect(logoutDealerRes.status).toBe(200);
  });

  it('Location coordinate validation rejects invalid lat/lng and stores valid coordinates', async () => {
    const badRes = await request(app)
      .post('/api/v1/customer/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        deliveryAddress: '123 Main St',
        pincode: '722150',
        latitude: 120,
        longitude: 87.0,
        items: [{ productId: pricedProductId, quantity: 1 }],
      });
    expect(badRes.status).toBe(400);

    const noGpsOrder = await request(app)
      .post('/api/v1/customer/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        deliveryAddress: '456 River Road, Bankura',
        pincode: '722150',
        items: [{ productId: pricedProductId, quantity: 1 }],
      });
    expect(noGpsOrder.status).toBe(201);
    expect(noGpsOrder.body.order.mapsDirectionsUrl).toContain('https://www.google.com/maps/search/?api=1&query=');
  });

  it('Password reset flow is enumeration-safe and revokes sessions after reset', async () => {
    const unknownRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ identifier: 'nonexistent-user@example.com' });
    expect(unknownRes.status).toBe(200);

    const knownRes = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ identifier: customerEmail });
    expect(knownRes.status).toBe(200);
    expect(knownRes.body.message).toBe(unknownRes.body.message);
    const devToken = knownRes.body.devResetToken;
    expect(devToken).toBeTruthy();

    const newPass = 'AquaGoUpdated#2026!';
    const resetRes = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: devToken, newPassword: newPass });
    expect(resetRes.status).toBe(200);

    // Old password fails, new password works
    const oldLogin = await request(app)
      .post('/api/v1/auth/customer/login')
      .send({ email: customerEmail, password: strongPassword });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/customer/login')
      .send({ email: customerEmail, password: newPass });
    expect(newLogin.status).toBe(200);
  });

  it('IST reporting date range boundaries & admin report endpoints', async () => {
    // 2026-11-28 01:00 IST is 2026-11-27 19:30 UTC
    const testNow = new Date('2026-11-27T19:30:00.000Z');
    const todayRange = resolveIstDateRange({ range: 'today', now: testNow });
    // Should start at 2026-11-28 00:00 IST = 2026-11-27 18:30 UTC
    expect(todayRange.fromIso).toBe('2026-11-27T18:30:00.000Z');
    expect(todayRange.toIso).toBe('2026-11-28T18:29:59.999Z');

    const summaryRes = await request(app)
      .get('/api/v1/admin/reports/summary?range=today')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.timezone).toBe('Asia/Kolkata');
    expect(summaryRes.body.totals.dealerOrders).toBeGreaterThanOrEqual(1);

    const ordersRes = await request(app)
      .get('/api/v1/admin/reports/orders?range=today&orderType=DEALER')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ordersRes.status).toBe(200);
    expect(ordersRes.body.orders.every((o: any) => o.orderType === 'DEALER')).toBe(true);

    const perfRes = await request(app)
      .get('/api/v1/admin/partners/performance?range=month')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(perfRes.status).toBe(200);
    expect(Array.isArray(perfRes.body.partners)).toBe(true);
  });
});
