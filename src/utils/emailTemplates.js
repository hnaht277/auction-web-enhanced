/**
 * Email Templates — shared base layout and per-email content generators.
 * All functions return an HTML string.
 */

const formatPrice = (price) => new Intl.NumberFormat('en-US').format(price);

// ─── Base template ───────────────────────────────────────────────
function baseTemplate(title, headerGradient, bodyHtml) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: linear-gradient(135deg, ${headerGradient}); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">${title}</h1>
      </div>
      <div style="background-color: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px;">
        ${bodyHtml}
      </div>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="color: #888; font-size: 12px; text-align: center;">This is an automated message from Online Auction. Please do not reply to this email.</p>
    </div>
  `;
}

function ctaButton(url, label, gradient = '#72AEC8 0%, #5a9ab8 100%') {
  return `
    <div style="text-align: center; margin: 30px 0;">
      <a href="${url}" style="display: inline-block; background: linear-gradient(135deg, ${gradient}); color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; font-weight: bold;">
        ${label}
      </a>
    </div>
  `;
}

function ctaButtonLarge(url, label, gradient = '#72AEC8 0%, #5a9ab8 100%') {
  return `
    <div style="text-align: center; margin: 30px 0;">
      <a href="${url}" style="display: inline-block; background: linear-gradient(135deg, ${gradient}); color: white; padding: 15px 40px; text-decoration: none; border-radius: 5px; font-weight: bold; font-size: 16px;">
        ${label}
      </a>
    </div>
  `;
}

function infoBox(borderColor, contentHtml) {
  return `
    <div style="background-color: white; padding: 20px; border-radius: 10px; margin: 20px 0; border-left: 4px solid ${borderColor};">
      ${contentHtml}
    </div>
  `;
}

function alertBox(bgColor, textColor, html) {
  return `
    <div style="background-color: ${bgColor}; padding: 15px; border-radius: 5px; margin: 15px 0;">
      <p style="margin: 0; color: ${textColor};">${html}</p>
    </div>
  `;
}

// ─── 1. New Bid — sent to SELLER ──────────────────────────────
export function newBidEmail({ sellerName, productName, bidderName, newCurrentPrice, previousPrice, productSold, productUrl }) {
  const priceChanged = previousPrice !== newCurrentPrice;
  return baseTemplate('New Bid Received!', '#72AEC8 0%, #5a9ab8 100%', `
    <p>Dear <strong>${sellerName}</strong>,</p>
    <p>Great news! Your product has received a new bid:</p>
    ${infoBox('#72AEC8', `
      <h3 style="margin: 0 0 15px 0; color: #333;">${productName}</h3>
      <p style="margin: 5px 0;"><strong>Bidder:</strong> ${bidderName}</p>
      <p style="margin: 5px 0;"><strong>Current Price:</strong></p>
      <p style="font-size: 28px; color: #72AEC8; margin: 5px 0; font-weight: bold;">
        ${formatPrice(newCurrentPrice)} VND
      </p>
      ${priceChanged ? `
      <p style="margin: 5px 0; color: #666; font-size: 14px;">
        <i>Previous: ${formatPrice(previousPrice)} VND</i>
      </p>
      ` : ''}
    `)}
    ${productSold ? alertBox('#d4edda', '#155724', '<strong>🎉 Buy Now price reached!</strong> Auction has ended.') : ''}
    ${ctaButton(productUrl, 'View Product')}
  `);
}

// ─── 2. Bid Confirmation — sent to CURRENT BIDDER ─────────────
export function bidConfirmationEmail({ bidderName, productName, bidAmount, newCurrentPrice, isWinning, productSold, productUrl }) {
  const accentColor = isWinning ? '#28a745' : '#ffc107';
  const darkColor = isWinning ? '#218838' : '#e0a800';
  const title = isWinning ? "You're Winning!" : 'Bid Placed';

  return baseTemplate(title, `${accentColor} 0%, ${darkColor} 100%`, `
    <p>Dear <strong>${bidderName}</strong>,</p>
    <p>${isWinning
      ? 'Congratulations! Your bid has been placed and you are currently the highest bidder!'
      : 'Your bid has been placed. However, another bidder has a higher maximum bid.'}</p>
    ${infoBox(accentColor, `
      <h3 style="margin: 0 0 15px 0; color: #333;">${productName}</h3>
      <p style="margin: 5px 0;"><strong>Your Max Bid:</strong> ${formatPrice(bidAmount)} VND</p>
      <p style="margin: 5px 0;"><strong>Current Price:</strong></p>
      <p style="font-size: 28px; color: ${accentColor}; margin: 5px 0; font-weight: bold;">
        ${formatPrice(newCurrentPrice)} VND
      </p>
    `)}
    ${productSold && isWinning ? alertBox('#d4edda', '#155724',
      `<strong>🎉 Congratulations! You won this product!</strong></p>
       <p style="margin: 10px 0 0 0; color: #155724;">Please proceed to complete your payment.`) : ''}
    ${!isWinning ? alertBox('#fff3cd', '#856404',
      '<strong>💡 Tip:</strong> Consider increasing your maximum bid to improve your chances of winning.') : ''}
    ${ctaButton(productUrl, productSold && isWinning ? 'Complete Payment' : 'View Auction')}
  `);
}

// ─── 3. Outbid / Price Update — sent to PREVIOUS BIDDER ──────
export function outbidEmail({ previousBidderName, productName, newCurrentPrice, previousPrice, wasOutbid, productUrl }) {
  const accentColor = wasOutbid ? '#dc3545' : '#ffc107';
  const darkColor = wasOutbid ? '#c82333' : '#e0a800';
  const title = wasOutbid ? "You've Been Outbid!" : 'Price Updated';

  return baseTemplate(title, `${accentColor} 0%, ${darkColor} 100%`, `
    <p>Dear <strong>${previousBidderName}</strong>,</p>
    ${wasOutbid
      ? `<p>Unfortunately, another bidder has placed a higher bid on the product you were winning:</p>`
      : `<p>Good news! You're still the highest bidder, but the current price has been updated due to a new bid:</p>`
    }
    ${infoBox(accentColor, `
      <h3 style="margin: 0 0 15px 0; color: #333;">${productName}</h3>
      ${!wasOutbid ? `<p style="margin: 5px 0; color: #28a745;"><strong>✓ You're still winning!</strong></p>` : ''}
      <p style="margin: 5px 0;"><strong>New Current Price:</strong></p>
      <p style="font-size: 28px; color: ${accentColor}; margin: 5px 0; font-weight: bold;">
        ${formatPrice(newCurrentPrice)} VND
      </p>
      <p style="margin: 10px 0 0 0; color: #666; font-size: 14px;">
        <i>Previous price: ${formatPrice(previousPrice)} VND</i>
      </p>
    `)}
    ${wasOutbid
      ? alertBox('#fff3cd', '#856404', "<strong>💡 Don't miss out!</strong> Place a new bid to regain the lead.")
      : alertBox('#d4edda', '#155724', '<strong>💡 Tip:</strong> Your automatic bidding is working! Consider increasing your max bid if you want more protection.')
    }
    ${ctaButtonLarge(productUrl, wasOutbid ? 'Place New Bid' : 'View Auction',
      wasOutbid ? '#28a745 0%, #218838 100%' : '#72AEC8 0%, #5a9ab8 100%')}
  `);
}

// ─── 4. Seller Answer — sent to bidders/commenters ────────────
export function sellerAnswerEmail({ recipientName, productName, sellerName, answerContent, productUrl }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #667eea;">Seller Response on Product</h2>
      <p>Dear <strong>${recipientName}</strong>,</p>
      <p>The seller has responded to a question on a product you're interested in:</p>
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 10px; margin: 20px 0;">
        <p><strong>Product:</strong> ${productName}</p>
        <p><strong>Seller:</strong> ${sellerName}</p>
        <p><strong>Answer:</strong></p>
        <p style="background-color: white; padding: 15px; border-radius: 5px; border-left: 4px solid #667eea;">${answerContent}</p>
      </div>
      ${ctaButton(productUrl, 'View Product', '#667eea 0%, #667eea 100%')}
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="color: #888; font-size: 12px;">This is an automated message from Online Auction. Please do not reply to this email.</p>
    </div>
  `;
}

// ─── 5. New Reply on product — sent to SELLER ─────────────────
export function newReplyEmail({ productName, commenterName, content, productUrl }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #667eea;">New Reply on Your Product</h2>
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 10px; margin: 20px 0;">
        <p><strong>Product:</strong> ${productName}</p>
        <p><strong>From:</strong> ${commenterName}</p>
        <p><strong>Reply:</strong></p>
        <p style="background-color: white; padding: 15px; border-radius: 5px;">${content}</p>
      </div>
      ${ctaButton(productUrl, 'View Product & Reply', '#667eea 0%, #667eea 100%')}
    </div>
  `;
}

// ─── 6. New Question on product — sent to SELLER ──────────────
export function newQuestionEmail({ productName, commenterName, content, productUrl }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #667eea;">New Question About Your Product</h2>
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 10px; margin: 20px 0;">
        <p><strong>Product:</strong> ${productName}</p>
        <p><strong>From:</strong> ${commenterName}</p>
        <p><strong>Question:</strong></p>
        <p style="background-color: white; padding: 15px; border-radius: 5px;">${content}</p>
      </div>
      ${ctaButton(productUrl, 'View Product & Answer', '#667eea 0%, #667eea 100%')}
    </div>
  `;
}

// ─── 7. Bid Rejected — sent to rejected bidder ────────────────
export function bidRejectedEmail({ bidderName, productName, sellerName, browseUrl }) {
  return baseTemplate('Bid Rejected', '#dc3545 0%, #c82333 100%', `
    <p>Dear <strong>${bidderName}</strong>,</p>
    <p>We regret to inform you that the seller has rejected your bid on the following product:</p>
    ${infoBox('#dc3545', `
      <h3 style="margin: 0 0 10px 0; color: #333;">${productName}</h3>
      <p style="margin: 5px 0; color: #666;"><strong>Seller:</strong> ${sellerName}</p>
    `)}
    <p style="color: #666;">This means you can no longer place bids on this specific product. Your previous bids on this product have been removed.</p>
    <p style="color: #666;">You can still participate in other auctions on our platform.</p>
    ${ctaButton(browseUrl, 'Browse Other Auctions')}
    <p style="color: #888; font-size: 13px;">If you believe this was done in error, please contact our support team.</p>
  `);
}

// ─── 8. Auction Won — sent to WINNER ──────────────────────────
export function auctionWonEmail({ winnerName, productName, currentPrice, productUrl }) {
  return baseTemplate('🎉 You Won!', '#667eea 0%, #764ba2 100%', `
    <p>Dear <strong>${winnerName}</strong>,</p>
    <p>Congratulations! You have won the auction for:</p>
    ${infoBox('#28a745', `
      <h3 style="margin: 0 0 10px 0; color: #333;">${productName}</h3>
      <p style="font-size: 24px; color: #28a745; margin: 0; font-weight: bold;">
        ${formatPrice(currentPrice)} VND
      </p>
    `)}
    <p>Please complete your payment to finalize the purchase.</p>
    ${ctaButtonLarge(productUrl, 'Complete Payment', '#28a745 0%, #218838 100%')}
    <p style="color: #666; font-size: 14px;">Please complete payment within 3 days to avoid order cancellation.</p>
  `);
}

// ─── 9. Auction Ended (with winner) — sent to SELLER ──────────
export function auctionEndedWithWinnerEmail({ sellerName, productName, winnerName, currentPrice, productUrl }) {
  return baseTemplate('Auction Ended', '#72AEC8 0%, #5a9ab8 100%', `
    <p>Dear <strong>${sellerName}</strong>,</p>
    <p>Your auction has ended with a winner!</p>
    ${infoBox('#72AEC8', `
      <h3 style="margin: 0 0 10px 0; color: #333;">${productName}</h3>
      <p style="margin: 5px 0;"><strong>Winner:</strong> ${winnerName}</p>
      <p style="font-size: 24px; color: #72AEC8; margin: 10px 0 0 0; font-weight: bold;">
        ${formatPrice(currentPrice)} VND
      </p>
    `)}
    <p>The winner has been notified to complete payment. You will receive another notification once payment is confirmed.</p>
    ${ctaButton(productUrl, 'View Product')}
  `);
}

// ─── 10. Auction Ended (no bids) — sent to SELLER ────────────
export function auctionEndedNoBidsEmail({ sellerName, productName, createAuctionUrl }) {
  return baseTemplate('Auction Ended', '#6c757d 0%, #495057 100%', `
    <p>Dear <strong>${sellerName}</strong>,</p>
    <p>Unfortunately, your auction has ended without any bidders.</p>
    ${infoBox('#6c757d', `
      <h3 style="margin: 0 0 10px 0; color: #333;">${productName}</h3>
      <p style="color: #6c757d; margin: 0;">No bids received</p>
    `)}
    <p>You can relist this product or create a new auction with adjusted pricing.</p>
    ${ctaButton(createAuctionUrl, 'Create New Auction')}
  `);
}

// ─── 11. Password Reset — sent to USER by admin ───────────────
export function passwordResetEmail({ userName, newPassword }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #333;">Password Reset Notification</h2>
      <p>Dear <strong>${userName}</strong>,</p>
      <p>Your account password has been reset by an administrator.</p>
      <div style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0;">
        <p style="margin: 0;"><strong>Your new temporary password:</strong></p>
        <p style="font-size: 24px; color: #e74c3c; margin: 10px 0; font-weight: bold;">${newPassword}</p>
      </div>
      <p style="color: #e74c3c;"><strong>Important:</strong> Please log in and change your password immediately for security purposes.</p>
      <p>If you did not request this password reset, please contact our support team immediately.</p>
      <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
      <p style="color: #888; font-size: 12px;">This is an automated message from Online Auction. Please do not reply to this email.</p>
    </div>
  `;
}
