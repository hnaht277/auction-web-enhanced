import * as reviewModel from '../models/review.model.js';
import * as systemSettingModel from '../models/systemSetting.model.js';

/**
 * Kiểm tra bidder có đủ điều kiện đặt giá hay không.
 * Throw Error nếu không đủ điều kiện, return void nếu OK.
 *
 * @param {number} userId - ID của bidder
 * @param {object} product - Product object (cần có: allow_unrated_bidder)
 * @param {object} [trx] - Knex transaction (optional, dùng cho rejected check bên ngoài)
 */
export async function validateBidderEligibility(userId, product) {
  // 1. Check rating point
  const ratingData = await reviewModel.calculateRatingPoint(userId);
  const userReviews = await reviewModel.getReviewsByUserId(userId);
  const hasReviews = userReviews.length > 0;

  if (!hasReviews) {
    // User chưa có review nào (unrated)
    if (!product.allow_unrated_bidder) {
      throw new Error('This seller does not allow unrated bidders to bid on this product.');
    }
    return; // Unrated nhưng được phép → OK
  }

  // 2. Đọc threshold từ system settings, fallback = 0.8
  const settings = await systemSettingModel.getSettings();
  const minRatingThreshold = settings?.min_rating_threshold ?? 0.8;

  const ratingPoint = ratingData.rating_point;

  // Gộp điều kiện: rating <= 0 hoặc <= threshold
  if (ratingPoint <= 0) {
    throw new Error('You are not eligible to place bids due to your rating.');
  }

  if (ratingPoint <= minRatingThreshold) {
    throw new Error(`Your rating point is not greater than ${Math.round(minRatingThreshold * 100)}%. You cannot place bids.`);
  }
}
