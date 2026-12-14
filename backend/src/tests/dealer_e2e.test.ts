import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../repositories/prisma/client.js';
import { runSeed } from '../seed/seed.js';

describe('Phase 5: Dealer Reject/Reapply & End-to-End Dealer Order Flow', () => {
  const suffix = Date.now().toString(36);
  const dealerEmail = `dealer.${suffix}@example.com`;
  const dealerPhone = `98${Math.floor(10000000 + Math.random() * 89999999)}`;
  const partnerEmail = `part.${suffix}@example.com`;
  const partnerPhone = `97${Math.floor(10000000 + Math.random() * 89999999)}`;

  let adminToken = '';
  let dealerToken = '';
  let dealerId = '';
  let partnerToken = '';
  let partnerId = '';
  let productId = '';
  let orderId = '';

  beforeAll(async () => {
    await runSeed();

    const adminLogin = await request(app).post('/api/v1/auth/admin/login').send({
      email: process.env.ADMIN_EMAIL || process.env.ADMIN_ID || 'admin@aquago.in',
      password: process.env.ADMIN_PASSWORD || 'admin',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;

    // Create a product with dealer price and stock
    const prodRes = await request(app)
      .post('/api/v1/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: `E2E Dealer Jar ${suffix}`,
        size: '20L',
        price: 60,
        dealerPrice: 35,
        initialStock: 50,
      });
    expect(prodRes.status).toBe(201);
    productId = prodRes.body.product.id;

    const dpRes = await request(app)
      .put(`/api/v1/admin/products/${productId}/dealer-price`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ dealerPricePaise: 3500 });
    expect(dpRes.status).toBe(200);

    // Register & approve partner, bring online
    const partReg = await request(app).post('/api/v1/auth/partner/register').send({
      name: `E2E Partner ${suffix}`,
      phone: partnerPhone,
      email: partnerEmail,
      password: 'PartnerPass!123',
      address: 'Sarenga Main Road',
    });
    expect(partReg.status).toBe(201);
    partnerId = partReg.body.user.id;
    partnerToken = partReg.body.token;

    const partApp = await request(app)
      .post(`/api/v1/admin/partners/${partnerId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(partApp.status).toBe(200);

    const partOnline = await request(app)
      .post('/api/v1/partner/online')
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({ isOnline: true });
    expect(partOnline.status).toBe(200);
  });

  afterAll(async () => {
    try {
      if (orderId) {
        await prisma.bill.deleteMany({ where: { orderId } }).catch(() => {});
        await prisma.payment.deleteMany({ where: { orderId } }).catch(() => {});
        await prisma.orderTimeline.deleteMany({ where: { orderId } }).catch(() => {});
        await prisma.stockMovement.deleteMany({ where: { orderId } }).catch(() => {});
        await prisma.orderItem.deleteMany({ where: { orderId } }).catch(() => {});
        await prisma.order.deleteMany({ where: { id: orderId } }).catch(() => {});
      }
      if (productId) {
        await prisma.stockMovement.deleteMany({ where: { productId } }).catch(() => {});
        await prisma.productPriceHistory.deleteMany({ where: { productId } }).catch(() => {});
        await prisma.stock.deleteMany({ where: { productId } }).catch(() => {});
        await prisma.product.deleteMany({ where: { id: productId } }).catch(() => {});
      }
      if (dealerId) {
        await prisma.auditLog.deleteMany({ where: { entityId: dealerId } }).catch(() => {});
        await prisma.user.deleteMany({ where: { id: dealerId } }).catch(() => {});
      }
      if (partnerId) {
        await prisma.auditLog.deleteMany({ where: { entityId: partnerId } }).catch(() => {});
        await prisma.user.deleteMany({ where: { id: partnerId } }).catch(() => {});
      }
    } finally {
      await prisma.$disconnect();
    }
  });

  it('registers dealer -> rejects with reason & audit -> edits & reapplies -> approves -> places order -> partner delivers', async () => {
    // 1. Register dealer
    const regRes = await request(app).post('/api/v1/auth/dealer/register').send({
      businessName: 'Posikrot',
      contactName: 'Prashanta Chaudhary',
      mobile: dealerPhone,
      email: dealerEmail,
      businessAddress: 'Near Bus Stand, Sarenga',
      password: 'DealerPass!123',
    });
    expect(regRes.status).toBe(201);
    dealerId = regRes.body.user.id;
    dealerToken = regRes.body.token;

    // 2. Admin sees dealer with businessName and contactName
    const listRes = await request(app)
      .get('/api/v1/admin/dealers')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    const found = listRes.body.dealers.find((d: any) => d.id === dealerId);
    expect(found).toBeDefined();
    expect(found.businessName).toBe('Posikrot');
    expect(found.contactName).toBe('Prashanta Chaudhary');

    // 3. Admin rejects dealer with reason
    const rejRes = await request(app)
      .post(`/api/v1/admin/dealers/${dealerId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Please add full landmark to business address' });
    expect(rejRes.status).toBe(200);
    expect(rejRes.body.dealer.status).toBe('REJECTED');
    expect(rejRes.body.dealer.rejectionReason).toBe('Please add full landmark to business address');

    let audit = null;
    for (let i = 0; i < 20; i++) {
      audit = await prisma.auditLog.findFirst({
        where: { entityId: dealerId, action: 'DEALER_REJECTED' },
      });
      if (audit) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    expect(audit).not.toBeNull();

    // 4. Dealer sees rejectionReason and re-applies
    const profRes = await request(app)
      .get('/api/v1/dealer/profile')
      .set('Authorization', `Bearer ${dealerToken}`);
    expect(profRes.status).toBe(200);
    expect(profRes.body.dealer.rejectionReason).toBe('Please add full landmark to business address');

    const reapplyRes = await request(app)
      .put('/api/v1/dealer/reapply')
      .set('Authorization', `Bearer ${dealerToken}`)
      .send({
        businessName: 'Posikrot Traders',
        contactName: 'Prashanta Chaudhary',
        mobile: dealerPhone,
        businessAddress: 'Near Bus Stand, Opp. Bank, Sarenga',
      });
    expect(reapplyRes.status).toBe(200);
    expect(reapplyRes.body.dealer.status).toBe('PENDING');
    expect(reapplyRes.body.dealer.businessName).toBe('Posikrot Traders');

    // 5. Admin approves dealer
    const appRes = await request(app)
      .post(`/api/v1/admin/dealers/${dealerId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(appRes.status).toBe(200);
    expect(appRes.body.dealer.status).toBe('APPROVED');

    // 6. Dealer places wholesale order at dealer price (₹35 * 10 = ₹350 = 35000 paise)
    const ordRes = await request(app)
      .post('/api/v1/dealer/orders')
      .set('Authorization', `Bearer ${dealerToken}`)
      .send({
        deliveryAddress: 'Near Bus Stand, Opp. Bank, Sarenga',
        deliveryArea: 'Sarenga',
        pincode: '722150',
        latitude: 22.771,
        longitude: 87.032,
        items: [{ productId, quantity: 10 }],
        paymentMethod: 'COD',
      });
    if (ordRes.status !== 201) console.error('DEALER ORDER ERROR:', ordRes.status, ordRes.body);
    expect(ordRes.status).toBe(201);
    orderId = ordRes.body.order.id;
    expect(ordRes.body.order.orderType).toBe('DEALER');
    expect(ordRes.body.order.totalAmountPaise).toBe(35000);
    expect(ordRes.body.order.dealerBusinessName).toBe('Posikrot Traders');
    expect(ordRes.body.order.partnerId).toBe(partnerId);

    // 7. Partner sees dealer order with businessName + contactName + phone + address
    const pOrdersRes = await request(app)
      .get('/api/v1/partner/orders')
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(pOrdersRes.status).toBe(200);
    const partnerOrder = pOrdersRes.body.orders.find((o: any) => o.id === orderId);
    expect(partnerOrder).toBeDefined();
    expect(partnerOrder.dealerBusinessName).toBe('Posikrot Traders');
    expect(partnerOrder.dealerContactName).toBe('Prashanta Chaudhary');
    expect(partnerOrder.customerPhone).toBe(dealerPhone);

    // 8. Partner accepts -> starts delivery -> marks delivered
    const accRes = await request(app)
      .post(`/api/v1/partner/orders/${orderId}/accept`)
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(accRes.status).toBe(200);

    const outRes = await request(app)
      .post(`/api/v1/partner/orders/${orderId}/start`)
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(outRes.status).toBe(200);

    const delRes = await request(app)
      .post(`/api/v1/partner/orders/${orderId}/deliver`)
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({ paymentCollected: true });
    expect(delRes.status).toBe(200);
    expect(delRes.body.order.status).toBe('DELIVERED');

    // 9. Dealer's My Bills & Admin orders show DELIVERED with businessName
    const dealerBills = await request(app)
      .get('/api/v1/dealer/orders')
      .set('Authorization', `Bearer ${dealerToken}`);
    expect(dealerBills.status).toBe(200);
    const delivered = dealerBills.body.orders.find((o: any) => o.id === orderId);
    expect(delivered.status).toBe('DELIVERED');
  });
});
