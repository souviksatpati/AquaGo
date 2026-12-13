import { Router } from 'express';
import { dealerController } from '../controllers/dealerController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

export const dealerRouter = Router();

dealerRouter.use(authenticate, requireRole('DEALER'));

dealerRouter.get('/profile', (req, res) => dealerController.getProfile(req, res));
dealerRouter.put('/reapply', (req, res) => dealerController.reapply(req, res));
dealerRouter.get('/products', (req, res) => dealerController.getProducts(req, res));
dealerRouter.post('/orders', (req, res) => dealerController.createOrder(req, res));
dealerRouter.get('/orders', (req, res) => dealerController.getOrders(req, res));
dealerRouter.get('/orders/:id', (req, res) => dealerController.getOrderById(req, res));
dealerRouter.get('/bills', (req, res) => dealerController.getBills(req, res));
