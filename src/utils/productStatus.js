/**
 * Determine the display status of a product based on its current state.
 * @param {object} product - Product object with is_sold, end_at, closed_at, highest_bidder_id
 * @returns {'ACTIVE'|'SOLD'|'CANCELLED'|'PENDING'|'EXPIRED'} Product status string
 */
export function getProductStatus(product) {
  const now = new Date();
  const endDate = new Date(product.end_at);

  if (product.is_sold === true) {
    return 'SOLD';
  } else if (product.is_sold === false) {
    return 'CANCELLED';
  } else if ((endDate <= now || product.closed_at) && product.highest_bidder_id) {
    return 'PENDING';
  } else if (endDate <= now && !product.highest_bidder_id) {
    return 'EXPIRED';
  }
  return 'ACTIVE';
}
