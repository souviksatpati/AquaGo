// ═══════════════════════════════════════════
//  AquaGo – Operations Admin Routes
// ═══════════════════════════════════════════

import { Router } from 'express';
import { adminController } from '../controllers/adminController.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { uploadProductPhoto } from '../middleware/upload.js';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole('admin'));

// Dashboard & Revenue
adminRouter.get('/dashboard', (req, res) => adminController.getDashboard(req, res));
adminRouter.get('/revenue', (req, res) => adminController.getRevenueStats(req, res));
adminRouter.get('/payments', (req, res) => adminController.getPayments(req, res));

// Profile & Password
adminRouter.get('/profile', (req, res) => adminController.getProfile(req, res));
adminRouter.put('/profile/password', (req, res) => adminController.changePassword(req, res));

// Orders
adminRouter.get('/orders', (req, res) => adminController.getOrders(req, res));
adminRouter.get('/orders/needs-action', (req, res) => adminController.getNeedsActionQueue(req, res));
adminRouter.get('/orders/:id', (req, res) => adminController.getOrderById(req, res));
adminRouter.post('/orders/:id/assign', (req, res) => adminController.assignPartnerToOrder(req, res));
adminRouter.post('/orders/:id/cancel', (req, res) => adminController.cancelOrder(req, res));

// Products CRUD
adminRouter.get('/products', (req, res) => adminController.getProducts(req, res));
adminRouter.post('/products', uploadProductPhoto.single('photo'), (req, res) => adminController.createProduct(req, res));
adminRouter.put('/products/:id', uploadProductPhoto.single('photo'), (req, res) => adminController.updateProduct(req, res));
adminRouter.delete('/products/:id', (req, res) => adminController.deleteProduct(req, res));
adminRouter.post('/products/:id/stock', (req, res) => adminController.adjustProductStock(req, res));

// Stock & Movements
adminRouter.get('/stock', (req, res) => adminController.getStockSummary(req, res));
adminRouter.get('/stock/movements', (req, res) => adminController.getMovements(req, res));
adminRouter.post('/stock/adjust', (req, res) => adminController.adjustProductStock(req, res));

// Partners Fleet
adminRouter.get('/partners', (req, res) => adminController.getPartners(req, res));
adminRouter.post('/partners', (req, res) => adminController.createPartner(req, res));
adminRouter.put('/partners/:id', (req, res) => adminController.updatePartner(req, res));
adminRouter.post('/partners/:id/approve', (req, res) => adminController.approvePartner(req, res));
adminRouter.post('/partners/:id/reject', (req, res) => adminController.rejectPartner(req, res));
adminRouter.post('/partners/:id/suspend', (req, res) => adminController.suspendPartner(req, res));
adminRouter.post('/partners/:id/reactivate', (req, res) => adminController.reactivatePartner(req, res));
adminRouter.post('/partners/:id/activate', (req, res) => adminController.reactivatePartner(req, res));

// Site Settings
adminRouter.get('/settings', (req, res) => adminController.getSettings(req, res));
adminRouter.put('/settings', (req, res) => adminController.updateSettings(req, res));

// Audit Logs
adminRouter.get('/audit-logs', (req, res) => adminController.getAuditLogs(req, res));

// Dealer Management & Pricing
adminRouter.get('/dealer-prices', (req, res) => adminController.getDealerPrices(req, res));
adminRouter.put('/dealer-prices', (req, res) => adminController.bulkUpdateDealerPrices(req, res));
adminRouter.put('/products/:id/dealer-price', (req, res) => adminController.updateProductDealerPrice(req, res));
adminRouter.get('/products/:id/price-history', (req, res) => adminController.getProductPriceHistory(req, res));

adminRouter.get('/dealers', (req, res) => adminController.getDealers(req, res));
adminRouter.post('/dealers/:id/approve', (req, res) => adminController.approveDealer(req, res));
adminRouter.post('/dealers/:id/reject', (req, res) => adminController.rejectDealer(req, res));
adminRouter.post('/dealers/:id/suspend', (req, res) => adminController.suspendDealer(req, res));
adminRouter.post('/dealers/:id/reactivate', (req, res) => adminController.reactivateDealer(req, res));

// Reporting (IST Asia/Kolkata)
adminRouter.get('/reports/summary', (req, res) => adminController.getReportSummary(req, res));
adminRouter.get('/reports/orders', (req, res) => adminController.getReportOrders(req, res));
adminRouter.get('/partners/performance', (req, res) => adminController.getPartnersPerformance(req, res));
