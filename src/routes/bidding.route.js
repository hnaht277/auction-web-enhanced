import express from 'express';
import { isAuthenticated } from '../middlewares/auth.mdw.js';
import * as biddingCtrl from '../controllers/bidding.controller.js';

const router = express.Router();

router.post('/watchlist', isAuthenticated, biddingCtrl.addToWatchlist);
router.delete('/watchlist', isAuthenticated, biddingCtrl.removeFromWatchlist);
router.post('/bid', isAuthenticated, biddingCtrl.placeBid);
router.post('/reject-bidder', isAuthenticated, biddingCtrl.rejectBidder);
router.post('/unreject-bidder', isAuthenticated, biddingCtrl.unrejectBidder);
router.post('/buy-now', isAuthenticated, biddingCtrl.buyNow);

export default router;
