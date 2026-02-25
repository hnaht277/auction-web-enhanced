import express from 'express';
import { isAuthenticated } from '../middlewares/auth.mdw.js';
import * as productCtrl from '../controllers/product.controller.js';
import * as ratingCtrl from '../controllers/rating.controller.js';

const router = express.Router();

// Product browsing
router.get('/category', productCtrl.listByCategory);
router.get('/search', productCtrl.search);
router.get('/detail', productCtrl.detail);
router.get('/bidding-history', isAuthenticated, productCtrl.biddingHistoryPage);

// Ratings
router.get('/seller/:sellerId/ratings', ratingCtrl.sellerRatings);
router.get('/bidder/:bidderId/ratings', ratingCtrl.bidderRatings);

export default router;
