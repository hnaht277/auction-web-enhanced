import db from '../utils/db.js';
import * as productModel from '../models/product.model.js';

/**
 * Cancel một sản phẩm đấu giá.
 * Bao gồm: xác thực quyền, hủy orders liên quan, đánh dấu sản phẩm cancelled.
 *
 * @param {number} productId
 * @param {number} sellerId
 * @returns {object} Product data gốc
 */
export async function cancelProduct(productId, sellerId) {
  // 1. Get product to verify seller
  const product = await db('products')
    .where('id', productId)
    .first();

  if (!product) {
    throw new Error('Product not found');
  }

  if (product.seller_id !== sellerId) {
    throw new Error('Unauthorized');
  }

  // 2. Cancel any active orders for this product
  const activeOrders = await db('orders')
    .where('product_id', productId)
    .whereNotIn('status', ['completed', 'cancelled']);

  for (let order of activeOrders) {
    await db('orders')
      .where('id', order.id)
      .update({
        status: 'cancelled',
        cancelled_by: sellerId,
        cancellation_reason: 'Seller cancelled the product',
        cancelled_at: new Date()
      });
  }

  // 3. Update product - mark as cancelled
  await productModel.updateProduct(productId, {
    is_sold: false,
    closed_at: new Date()
  });

  // Return product data for caller to use
  return product;
}

/**
 * Tính toán thống kê tổng hợp cho seller dashboard.
 *
 * @param {number} sellerId
 * @returns {object} Stats object
 */
export async function getSellerStats(sellerId) {
  const [total, active, sold, pending, expired, pendingRevenue, completedRevenue] = await Promise.all([
    productModel.countProductsBySellerId(sellerId),
    productModel.countActiveProductsBySellerId(sellerId),
    productModel.countSoldProductsBySellerId(sellerId),
    productModel.countPendingProductsBySellerId(sellerId),
    productModel.countExpiredProductsBySellerId(sellerId),
    // Pending Revenue
    db('products')
      .where('seller_id', sellerId)
      .where(function() {
        this.where('end_at', '<=', new Date())
          .orWhereNotNull('closed_at');
      })
      .whereNotNull('highest_bidder_id')
      .whereNull('is_sold')
      .sum('current_price as revenue')
      .first(),
    // Completed Revenue
    db('products')
      .where('seller_id', sellerId)
      .where('is_sold', true)
      .sum('current_price as revenue')
      .first()
  ]);

  const pendingRev = parseFloat(pendingRevenue.revenue) || 0;
  const completedRev = parseFloat(completedRevenue.revenue) || 0;

  return {
    total_products: parseInt(total.count) || 0,
    active_products: parseInt(active.count) || 0,
    sold_products: parseInt(sold.count) || 0,
    pending_products: parseInt(pending.count) || 0,
    expired_products: parseInt(expired.count) || 0,
    pending_revenue: pendingRev,
    completed_revenue: completedRev,
    total_revenue: pendingRev + completedRev
  };
}
