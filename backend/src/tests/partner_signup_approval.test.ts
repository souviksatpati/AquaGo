import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../repositories/prisma/client.js';
import { runSeed } from '../seed/seed.js';

describe('Bug 1: Delivery Partner Sign-up, Approval, Reject/Re-apply & Access Control', () => {
  const unique = Date.now().toString(36);
  const partnerEmail = `partner_${unique}@aquago-test.in`;
  const partnerPhone = `97${String(Date.now()).slice(-8)}`;
  let adminToken = '';
  let partnerToken = '';
  let partnerId = '';

  beforeAll(async () => {
    await runSeed();
    const adminRes = await request(app).post('/api/v1/auth/admin/login').send({
      email: process.env.ADMIN_EMAIL || process.env.ADMIN_ID || 'aquago@email.com',
      password: process.env.ADMIN_PASSWORD || '',
    });
    expect(adminRes.status).toBe(200);
    adminToken = adminRes.body.token;
  });

  afterAll(async () => {
    if (partnerId) {
      await prisma.auditLog.deleteMany({ where: { entityId: partnerId } }).catch(() => {});
      await prisma.session.deleteMany({ where: { userId: partnerId } }).catch(() => {});
      await prisma.partnerProfile.deleteMany({ where: { userId: partnerId } }).catch(() => {});
      await prisma.user.deleteMany({ where: { id: partnerId } }).catch(() => {});
    }
    await prisma.$disconnect();
  });

  it('rejects invalid sign-up data with clear fieldErrors', async () => {
    const res = await request(app).post('/api/v1/auth/partner/register').send({
      name: 'A',
      phone: '123',
      email: 'bad-email',
      password: '123',
      homeAddress: 'AB',
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeTruthy();
    expect(res.body.fieldErrors).toBeDefined();
  });

  it('registers a new partner as PENDING (inactive, offline, with homeLat/homeLng) and blocks duplicate email/mobile', async () => {
    const res = await request(app).post('/api/v1/auth/partner/register').send({
      name: 'Ramesh Delivery',
      phone: partnerPhone,
      email: partnerEmail,
      password: 'PartnerPass@2026',
      homeAddress: 'Sarenga Main Road, Bankura',
      homeLat: 22.7712,
      homeLng: 87.0312,
    });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(res.body.user.status).toBe('pending');
    expect(res.body.user.isActive).toBe(false);
    expect(res.body.user.isOnline).toBe(false);
    expect(res.body.user.homeLat).toBeCloseTo(22.7712, 3);
    expect(res.body.user.homeLng).toBeCloseTo(87.0312, 3);

    partnerId = res.body.user.id;
    partnerToken = res.body.token;

    // Duplicate email rejected with clear message
    const dupEmail = await request(app).post('/api/v1/auth/partner/register').send({
      name: 'Another Name',
      phone: `96${String(Date.now()).slice(-8)}`,
      email: partnerEmail,
      password: 'PartnerPass@2026',
      homeAddress: 'Bankura Road',
    });
    expect(dupEmail.status).toBe(409);
    expect(dupEmail.body.error).toMatch(/email/i);
    expect(dupEmail.body.fieldErrors?.email).toMatch(/already registered/i);

    // Duplicate mobile rejected with clear message
    const dupPhone = await request(app).post('/api/v1/auth/partner/register').send({
      name: 'Another Name',
      phone: partnerPhone,
      email: `other_${unique}@aquago-test.in`,
      password: 'PartnerPass@2026',
      homeAddress: 'Bankura Road',
    });
    expect(dupPhone.status).toBe(409);
    expect(dupPhone.body.error).toMatch(/mobile/i);
    expect(dupPhone.body.fieldErrors?.phone).toMatch(/already registered/i);
  });

  it('pending partner can log in (by email or mobile) and poll profile, but gets 403 on order/online routes', async () => {
    const loginRes = await request(app).post('/api/v1/auth/partner/login').send({
      email: partnerPhone,
      password: 'PartnerPass@2026',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.status).toBe('pending');
    partnerToken = loginRes.body.token;

    const profRes = await request(app)
      .get('/api/v1/partner/profile')
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(profRes.status).toBe(200);
    expect(profRes.body.partner.status).toBe('pending');

    const ordersRes = await request(app)
      .get('/api/v1/partner/orders/my')
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(ordersRes.status).toBe(403);

    const onlineRes = await request(app)
      .post('/api/v1/partner/toggle-online')
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({ isOnline: true });
    expect(onlineRes.status).toBe(403);
  });

  it('owner rejects with required reason -> partner re-applies -> owner approves -> partner accesses portal & suspend blocks', async () => {
    // Reject without reason fails
    const emptyRej = await request(app)
      .post(`/api/v1/admin/partners/${partnerId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: '   ' });
    expect(emptyRej.status).toBe(400);

    // Reject with reason succeeds
    const rejRes = await request(app)
      .post(`/api/v1/admin/partners/${partnerId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Please add nearby landmark to address' });
    expect(rejRes.status).toBe(200);
    expect(rejRes.body.partner.status).toBe('rejected');
    expect(rejRes.body.partner.rejectionReason).toBe('Please add nearby landmark to address');

    // Rejected partner re-applies with updated address
    const reapplyRes = await request(app)
      .post('/api/v1/partner/reapply')
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({
        name: 'Ramesh Delivery',
        phone: partnerPhone,
        homeAddress: 'Sarenga Main Road, Near Bus Stand, Bankura',
      });
    expect(reapplyRes.status).toBe(200);
    expect(reapplyRes.body.partner.status).toBe('pending');

    // Owner approves partner
    const appRes = await request(app)
      .post(`/api/v1/admin/partners/${partnerId}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(appRes.status).toBe(200);
    expect(appRes.body.partner.status).toBe('approved');
    expect(appRes.body.partner.isActive).toBe(true);

    // Approved partner can access order routes and toggle online
    const ordersRes = await request(app)
      .get('/api/v1/partner/orders/my')
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(ordersRes.status).toBe(200);

    const onlineRes = await request(app)
      .post('/api/v1/partner/toggle-online')
      .set('Authorization', `Bearer ${partnerToken}`)
      .send({ isOnline: true });
    expect(onlineRes.status).toBe(200);
    expect(onlineRes.body.isOnline).toBe(true);

    // Owner suspends partner -> blocked (403)
    const suspRes = await request(app)
      .post(`/api/v1/admin/partners/${partnerId}/suspend`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(suspRes.status).toBe(200);

    const blockedOrders = await request(app)
      .get('/api/v1/partner/orders/my')
      .set('Authorization', `Bearer ${partnerToken}`);
    expect(blockedOrders.status).toBe(403);
  });
});
