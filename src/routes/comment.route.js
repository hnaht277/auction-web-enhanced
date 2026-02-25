import express from 'express';
import { isAuthenticated } from '../middlewares/auth.mdw.js';
import * as commentCtrl from '../controllers/comment.controller.js';

const router = express.Router();

router.post('/comment', isAuthenticated, commentCtrl.postComment);
router.get('/bid-history/:productId', commentCtrl.getBidHistory);

export default router;
