import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma, productRepo, stockRepo, settingsRepo } from '../repositories/index.js';
import { runSeed } from '../seed/seed.js';
import { codProvider, razorpayProvider } from '../services/paymentProvider.js';
import { authService } from '../services/authService.js';

describe('AquaGo Production Foundation & Portals E2E Tests', () => {
  const uniqueSuffix = Date.now().toString(36);
  const customerEmail = `cust.${uniqueSuffix}@example.com`;
  const partner1Email = `part1.${uniqueSuffix}@example.com`;
  const partner2Email = `part2.${uniqueSuffix}@example.com`;
  const adminId = process.env.ADMIN_EMAIL || process.env.ADMIN_ID || '';
  const adminPassword = process.env.ADMIN_PASSWORD || '';

  let adminToken = '';
  let customerToken = '';
  let partner1Token = '';
  let partner2Token = '';
  let partner1Id = '';
  let testProductId = '';
  let pendingOrderId = '';
  let assignedOrderId = '';

  beforeAll(async () => {
    await runSeed();

    // Clean up any leftover test users/orders from interrupted runs
    const oldUsers = await prisma.user.findMany({
      where: {
        OR: [
          { email: { startsWith: 'cust.' } },
          { email: { startsWith: 'part1.' } },
          { email: { startsWith: 'part2.' } },
        ],
      },
      select: { id: true },
    });
    if (oldUsers.length > 0) {
      const ids = oldUsers.map((u) => u.id);
      const oldOrders = await prisma.order.findMany({ where: { customerId: { in: ids } }, select: { id: true } });
      const oIds = oldOrders.map((o) => o.id);
      if (oIds.length > 0) {
        await prisma.bill.deleteMany({ where: { orderId: { in: oIds } } }).catch(() => { });
        await prisma.payment.deleteMany({ where: { orderId: { in: oIds } } }).catch(() => { });
        await prisma.orderTimeline.deleteMany({ where: { orderId: { in: oIds } } }).catch(() => { });
        await prisma.stockMovement.deleteMany({ where: { orderId: { in: oIds } } }).catch(() => { });
        await prisma.orderItem.deleteMany({ where: { orderId: { in: oIds } } }).catch(() => { });
      }
      await prisma.bill.deleteMany({ where: { customerId: { in: ids } } }).catch(() => { });
      await prisma.order.deleteMany({ where: { customerId: { in: ids } } }).catch(() => { });
      await prisma.user.deleteMany({ where: { id: { in: ids } } }).catch(() => { });
    }

    // Ensure a test product with stock exists
    const prod = await productRepo.create({
      name: `Test 20L Jar ${uniqueSuffix}`,
      size: '20L',
      description: 'Test RO+UV Jar',
      pricePaise: 6000,
      minStock: 5,
      isActive: true,
      initialStock: 10,
    });
    testProductId = prod.id;
  });

  afterAll(async () => {
    // Clean up test records safely
    await prisma.orderItem.deleteMany({ where: { productId: testProductId } }).catch(() => { });
    await prisma.stockMovement.deleteMany({ where: { productId: testProductId } }).catch(() => { });
    if (pendingOrderId) {
      await prisma.bill.deleteMany({ where: { orderId: pendingOrderId } }).catch(() => { });
      await prisma.payment.deleteMany({ where: { orderId: pendingOrderId } }).catch(() => { });
      await prisma.orderTimeline.deleteMany({ where: { orderId: pendingOrderId } }).catch(() => { });
      await prisma.order.deleteMany({ where: { id: pendingOrderId } }).catch(() => { });
    }
    if (assignedOrderId) {
      await prisma.bill.deleteMany({ where: { orderId: assignedOrderId } }).catch(() => { });
      await prisma.payment.deleteMany({ where: { orderId: assignedOrderId } }).catch(() => { });
      await prisma.orderTimeline.deleteMany({ where: { orderId: assignedOrderId } }).catch(() => { });
      await prisma.order.deleteMany({ where: { id: assignedOrderId } }).catch(() => { });
    }
    await prisma.product.deleteMany({ where: { id: testProductId } }).catch(() => { });
    await prisma.user.deleteMany({
      where: { email: { in: [customerEmail, partner1Email, partner2Email] } },
    }).catch(() => { });
    await prisma.$disconnect();
  });

  describe('1. PaymentProvider Abstraction', () => {
    it('CodProvider is active and RazorpayProvider is inactive without keys', async () => {
      expect(codProvider.isActive()).toBe(true);
      const intent = await codProvider.createIntent('TEST-ORD', 6000);
      expect(intent.status).toBe('PENDING');

      if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
        expect(razorpayProvider.isActive()).toBe(false);
        await expect(razorpayProvider.createIntent('TEST-ORD', 6000)).rejects.toThrow(/not configured/i);
      }

      const res = await request(app).get('/api/v1/payment-methods');
      expect(res.status).toBe(200);
      expect(res.body.paymentMethods.cod.active).toBe(true);
    });
  });

  describe('2. Auth & Strict Role Separation', () => {
    it('registers a customer, registers two partners, and logs in admin', async () => {
      const custRes = await request(app).post('/api/v1/auth/customer/register').send({
        name: 'Test Customer',
        email: customerEmail,
        password: 'Password@123',
        phone: '9876543210',
      });
      expect(custRes.status).toBe(201);
      customerToken = custRes.body.token;

      const p1Res = await request(app).post('/api/v1/auth/partner/register').send({
        name: 'Partner One',
        email: partner1Email,
        password: 'Password@123',
        phone: '9876543211',
        homeAddress: 'Sarenga Main Road',
        homeLat: 22.77,
        homeLng: 86.73,
      });
      expect(p1Res.status).toBe(201);
      expect(p1Res.body.status).toBe('pending');
      partner1Token = p1Res.body.token;
      partner1Id = p1Res.body.user.id;

      const p2Res = await request(app).post('/api/v1/auth/partner/register').send({
        name: 'Partner Two',
        email: partner2Email,
        password: 'Password@123',
        phone: '9876543212',
        homeAddress: 'Bankura Road',
      });
      expect(p2Res.status).toBe(201);
      partner2Token = p2Res.body.token;

      const admRes = await request(app).post('/api/v1/auth/admin/login').send({
        id: adminId,
        password: adminPassword,
      });
      expect(admRes.status).toBe(200);
      adminToken = admRes.body.token;
    });

    it('supports Google OAuth redirect, CSRF state check, cross-role isolation, and admin generic error', async () => {
      // 1. Google OAuth start sets signed state cookie and redirects to Google
      const oauthStart = await request(app).get('/auth/google?role=customer');
      expect(oauthStart.status).toBe(302);
      expect(oauthStart.headers.location).toContain('accounts.google.com');
      expect(oauthStart.headers['set-cookie']?.some((c: string) => c.includes('aquago_oauth_state'))).toBe(true);

      // 2. Callback with missing/invalid state rejects (CSRF protection)
      const badCallback = await request(app).get('/auth/google/callback?state=tampered&code=fake');
      expect(badCallback.status).toBe(302);
      expect(badCallback.headers.location).toContain('oauthError=');

      // 3. Google user creation + cross-role isolation
      const gEmail = `guser.${uniqueSuffix}@example.com`;
      const gCust = await authService.handleGoogleUser({
        googleId: `gid-${uniqueSuffix}`,
        email: gEmail,
        name: 'Google Test User',
        photoUrl: 'https://example.com/photo.jpg',
        role: 'customer',
      });
      expect(gCust.user.role).toBe('customer');
      expect(gCust.needsProfile).toBe(false);

      // Same Google account cannot register as Delivery Partner
      await expect(
        authService.handleGoogleUser({
          googleId: `gid-${uniqueSuffix}`,
          email: gEmail,
          name: 'Google Test User',
          role: 'partner',
        })
      ).rejects.toThrow(/already registered as a Customer/i);

      // New Google Delivery Partner requires profile completion and starts pending
      const gpEmail = `gpart.${uniqueSuffix}@example.com`;
      const gPart = await authService.handleGoogleUser({
        googleId: `gpid-${uniqueSuffix}`,
        email: gpEmail,
        name: 'Google Partner',
        role: 'partner',
      });
      expect(gPart.user.role).toBe('partner');
      expect((gPart.user as any).status).toBe('pending');
      expect(gPart.needsProfile).toBe(true);

      await prisma.user.deleteMany({ where: { email: { in: [gEmail, gpEmail] } } }).catch(() => { });

      // 4. Generic error on wrong admin credentials
      const badAdm = await request(app).post('/api/v1/auth/admin/login').send({
        id: 'wrong-id',
        password: 'wrong-password',
      });
      expect(badAdm.status).toBe(401);
      expect(badAdm.body.error).toBe('Invalid credentials');
    });

    it('rejects cross-role login and cross-role endpoints', async () => {
      const badLogin = await request(app).post('/api/v1/auth/admin/login').send({
        email: customerEmail,
        password: 'Password@123',
      });
      expect(badLogin.status).toBe(401);

      const badAdminAccess = await request(app)
        .get('/api/v1/admin/orders')
        .set('Authorization', `Bearer ${customerToken}`);
      expect(badAdminAccess.status).toBe(403);
    });
  });

  describe('3. Order Flow: No Partner Online -> Pending Assignment -> Partner Online Auto-Assign -> Deliver', () => {
    it('rejects invalid pincode outside delivery zones', async () => {
      const settings = await settingsRepo.getSettings();
      if (settings.deliveryZones && settings.deliveryZones.length > 0) {
        const badOrder = await request(app)
          .post('/api/v1/customer/orders')
          .set('Authorization', `Bearer ${customerToken}`)
          .send({
            deliveryAddress: 'Far Away Street',
            deliveryArea: 'UnknownAreaXYZ',
            pincode: '999999',
            items: [{ productId: testProductId, quantity: 1 }],
            paymentMethod: 'COD',
          });
        expect(badOrder.status).toBe(400);
      }
    });

    it('rejects ONLINE payment when Razorpay is not configured', async () => {
      if (!razorpayProvider.isActive()) {
        const res = await request(app)
          .post('/api/v1/customer/orders')
          .set('Authorization', `Bearer ${customerToken}`)
          .send({
            deliveryAddress: 'Near Post Office',
            deliveryArea: 'Sarenga',
            pincode: '722150',
            items: [{ productId: testProductId, quantity: 1 }],
            paymentMethod: 'ONLINE',
          });
        expect(res.status).toBe(400);
        expect(res.body.error).toMatch(/coming soon|not configured/i);
      }
    });

    it('creates order in PENDING_ASSIGNMENT when no partner is online, and deduplicates idempotencyKey', async () => {
      const idemKey = `IDEM-${uniqueSuffix}`;
      const res1 = await request(app)
        .post('/api/v1/customer/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          deliveryAddress: 'Flat 2B, Sarenga',
          deliveryArea: 'Sarenga',
          pincode: '722150',
          deliveryLat: 22.771,
          deliveryLng: 86.731,
          items: [{ productId: testProductId, quantity: 2 }],
          paymentMethod: 'COD',
          idempotencyKey: idemKey,
        });

      expect(res1.status).toBe(201);
      expect(res1.body.order.status).toBe('PENDING_ASSIGNMENT');
      expect(res1.body.order.partnerId).toBeUndefined();
      expect(res1.body.order.totalAmountPaise).toBe(12000);
      pendingOrderId = res1.body.order.id;

      // Duplicate submission with same idempotencyKey returns same order
      const res2 = await request(app)
        .post('/api/v1/customer/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          deliveryAddress: 'Flat 2B, Sarenga',
          deliveryArea: 'Sarenga',
          pincode: '722150',
          items: [{ productId: testProductId, quantity: 2 }],
          paymentMethod: 'COD',
          idempotencyKey: idemKey,
        });
      expect(res2.status).toBe(201);
      expect(res2.body.order.id).toBe(pendingOrderId);
    });

    it('approves partner 1, goes online, auto-assigns pending order, and completes delivery', async () => {
      const approveRes = await request(app)
        .post(`/api/v1/admin/partners/${partner1Id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(approveRes.status).toBe(200);

      const onlineRes = await request(app)
        .post('/api/v1/partner/toggle-online')
        .set('Authorization', `Bearer ${partner1Token}`)
        .send({ isOnline: true });
      expect(onlineRes.status).toBe(200);
      expect(onlineRes.body.isOnline).toBe(true);

      // Give background queue a moment to assign
      await new Promise((r) => setTimeout(r, 400));

      const myOrdersRes = await request(app)
        .get('/api/v1/partner/orders/my')
        .set('Authorization', `Bearer ${partner1Token}`);
      expect(myOrdersRes.status).toBe(200);
      const assigned = myOrdersRes.body.orders.find((o: any) => o.id === pendingOrderId);
      expect(assigned).toBeDefined();
      expect(assigned.status).toBe('ASSIGNED');

      // Partner 2 cannot see or accept Partner 1's order (pending partner gets 403)
      const p2Orders = await request(app)
        .get('/api/v1/partner/orders/my')
        .set('Authorization', `Bearer ${partner2Token}`);
      expect(p2Orders.status === 403 || !p2Orders.body.orders?.some((o: any) => o.id === pendingOrderId)).toBe(true);

      // Accept -> Start Delivery -> Mark Delivered (COD)
      const accRes = await request(app)
        .post(`/api/v1/partner/orders/${pendingOrderId}/accept`)
        .set('Authorization', `Bearer ${partner1Token}`);
      expect(accRes.status).toBe(200);
      expect(accRes.body.order.status).toBe('ACCEPTED');

      const startRes = await request(app)
        .post(`/api/v1/partner/orders/${pendingOrderId}/start`)
        .set('Authorization', `Bearer ${partner1Token}`);
      expect(startRes.status).toBe(200);
      expect(startRes.body.order.status).toBe('OUT_FOR_DELIVERY');

      const delivRes = await request(app)
        .post(`/api/v1/partner/orders/${pendingOrderId}/deliver`)
        .set('Authorization', `Bearer ${partner1Token}`)
        .send({ cashCollected: true });
      expect(delivRes.status).toBe(200);
      expect(delivRes.body.order.status).toBe('DELIVERED');
      expect(delivRes.body.order.paymentStatus).toBe('PAID');

      // Customer sees partner name, mobile, and DELIVERED status
      const custOrdRes = await request(app)
        .get(`/api/v1/customer/orders/${pendingOrderId}`)
        .set('Authorization', `Bearer ${customerToken}`);
      expect(custOrdRes.status).toBe(200);
      expect(custOrdRes.body.order.status).toBe('DELIVERED');
      expect(custOrdRes.body.order.partnerName).toBe('Partner One');
      expect(custOrdRes.body.order.partnerPhone).toBe('9876543211');
    });

    it('customer cancellation before OUT_FOR_DELIVERY restores stock', async () => {
      const stockBefore = await stockRepo.getStock(testProductId);
      const createRes = await request(app)
        .post('/api/v1/customer/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          deliveryAddress: 'Cancel Test Addr',
          deliveryArea: 'Sarenga',
          pincode: '722150',
          items: [{ productId: testProductId, quantity: 3 }],
          paymentMethod: 'COD',
        });
      expect(createRes.status).toBe(201);
      assignedOrderId = createRes.body.order.id;

      const stockReserved = await stockRepo.getStock(testProductId);
      expect(stockReserved).toBe(stockBefore - 3);

      const cancelRes = await request(app)
        .post(`/api/v1/customer/orders/${assignedOrderId}/cancel`)
        .set('Authorization', `Bearer ${customerToken}`)
        .send({ reason: 'Changed my mind' });
      expect(cancelRes.status).toBe(200);
      expect(cancelRes.body.order.status).toBe('CANCELLED');

      const stockRestored = await stockRepo.getStock(testProductId);
      expect(stockRestored).toBe(stockBefore);
    });
  });

  describe('4. Owner Operations, Price Snapshot, Deactivated Partner & Customer Isolation', () => {
    it('admin price change affects new orders only and preserves old order snapshot price', async () => {
      const updRes = await request(app)
        .put(`/api/v1/admin/products/${testProductId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ price: 85 });
      expect(updRes.status).toBe(200);
      expect(updRes.body.product.pricePaise).toBe(8500);

      // Old delivered order still has 12000 paise (2 x 60)
      const oldOrdRes = await request(app)
        .get(`/api/v1/customer/orders/${pendingOrderId}`)
        .set('Authorization', `Bearer ${customerToken}`);
      expect(oldOrdRes.body.order.totalAmountPaise).toBe(12000);

      // New order uses new price 8500 paise
      const newOrdRes = await request(app)
        .post('/api/v1/customer/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          deliveryAddress: 'Price Check Addr',
          deliveryArea: 'Sarenga',
          pincode: '722150',
          items: [{ productId: testProductId, quantity: 1 }],
          paymentMethod: 'COD',
        });
      expect(newOrdRes.status).toBe(201);
      expect(newOrdRes.body.order.totalAmountPaise).toBe(8500);

      // Admin cancel restores stock
      const stockBeforeCancel = await stockRepo.getStock(testProductId);
      const admCancel = await request(app)
        .post(`/api/v1/admin/orders/${newOrdRes.body.order.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Test admin cancel' });
      expect(admCancel.status).toBe(200);
      expect(admCancel.body.order.status).toBe('CANCELLED');
      const stockAfterCancel = await stockRepo.getStock(testProductId);
      expect(stockAfterCancel).toBe(stockBeforeCancel + 1);

      // Clean up extra test order
      await prisma.bill.deleteMany({ where: { orderId: newOrdRes.body.order.id } }).catch(() => { });
      await prisma.payment.deleteMany({ where: { orderId: newOrdRes.body.order.id } }).catch(() => { });
      await prisma.orderTimeline.deleteMany({ where: { orderId: newOrdRes.body.order.id } }).catch(() => { });
      await prisma.orderItem.deleteMany({ where: { orderId: newOrdRes.body.order.id } }).catch(() => { });
      await prisma.order.deleteMany({ where: { id: newOrdRes.body.order.id } }).catch(() => { });
    });

    it('deactivated partner gets no orders and another customer cannot open someone else order', async () => {
      // Suspend/deactivate partner 1
      const suspRes = await request(app)
        .post(`/api/v1/admin/partners/${partner1Id}/suspend`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(suspRes.status).toBe(200);

      // New order should wait in PENDING_ASSIGNMENT since partner 1 is suspended
      const waitOrdRes = await request(app)
        .post('/api/v1/customer/orders')
        .set('Authorization', `Bearer ${customerToken}`)
        .send({
          deliveryAddress: 'Wait Queue Addr',
          deliveryArea: 'Sarenga',
          pincode: '722150',
          items: [{ productId: testProductId, quantity: 1 }],
          paymentMethod: 'COD',
        });
      expect(waitOrdRes.status).toBe(201);
      expect(waitOrdRes.body.order.status).toBe('PENDING_ASSIGNMENT');

      // Another customer cannot view customer 1's order
      const otherCustEmail = `cust.other.${uniqueSuffix}@example.com`;
      const otherCustRes = await request(app).post('/api/v1/auth/customer/register').send({
        name: 'Other Customer',
        email: otherCustEmail,
        password: 'Password@123',
        phone: '9876543299',
      });
      expect(otherCustRes.status).toBe(201);

      const forbiddenRes = await request(app)
        .get(`/api/v1/customer/orders/${waitOrdRes.body.order.id}`)
        .set('Authorization', `Bearer ${otherCustRes.body.token}`);
      expect(forbiddenRes.status).toBe(403);

      // Clean up
      await prisma.bill.deleteMany({ where: { orderId: waitOrdRes.body.order.id } }).catch(() => { });
      await prisma.payment.deleteMany({ where: { orderId: waitOrdRes.body.order.id } }).catch(() => { });
      await prisma.orderTimeline.deleteMany({ where: { orderId: waitOrdRes.body.order.id } }).catch(() => { });
      await prisma.orderItem.deleteMany({ where: { orderId: waitOrdRes.body.order.id } }).catch(() => { });
      await prisma.order.deleteMany({ where: { id: waitOrdRes.body.order.id } }).catch(() => { });
      await prisma.user.deleteMany({ where: { email: otherCustEmail } }).catch(() => { });
    });
  });
});
