import express from 'express';
import { isAuthenticated } from '../middlewares/auth.mdw.js';
import * as orderCtrl from '../controllers/order.controller.js';

const router = express.Router();

router.get('/complete-order', isAuthenticated, orderCtrl.completeOrderPage);
router.post('/order/upload-images', isAuthenticated, orderCtrl.upload.array('images', 5), orderCtrl.uploadImages);
router.post('/order/:orderId/submit-payment', isAuthenticated, orderCtrl.submitPayment);
router.post('/order/:orderId/confirm-payment', isAuthenticated, orderCtrl.confirmPayment);
router.post('/order/:orderId/submit-shipping', isAuthenticated, orderCtrl.submitShipping);
router.post('/order/:orderId/confirm-delivery', isAuthenticated, orderCtrl.confirmDelivery);
router.post('/order/:orderId/submit-rating', isAuthenticated, orderCtrl.submitRating);
router.post('/order/:orderId/complete-transaction', isAuthenticated, orderCtrl.completeTransaction);
router.post('/order/:orderId/send-message', isAuthenticated, orderCtrl.sendMessage);
router.get('/order/:orderId/messages', isAuthenticated, orderCtrl.getMessages);

export default router;
