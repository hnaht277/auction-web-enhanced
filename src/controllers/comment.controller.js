import * as productModel from '../models/product.model.js';
import * as userModel from '../models/user.model.js';
import * as biddingHistoryModel from '../models/biddingHistory.model.js';
import * as productCommentModel from '../models/productComment.model.js';
import { sendMail } from '../utils/mailer.js';
import { sellerAnswerEmail, newReplyEmail, newQuestionEmail } from '../utils/emailTemplates.js';

export async function postComment(req, res) {
  const { productId, content, parentId } = req.body;
  const userId = req.session.authUser.id;

  try {
    if (!content || content.trim().length === 0) {
      req.session.error_message = 'Comment cannot be empty';
      return res.redirect(`/products/detail?id=${productId}`);
    }

    await productCommentModel.createComment(productId, userId, content.trim(), parentId || null);

    const product = await productModel.findByProductId2(productId, null);
    const commenter = await userModel.findById(userId);
    const seller = await userModel.findById(product.seller_id);
    const productUrl = `${req.protocol}://${req.get('host')}/products/detail?id=${productId}`;

    const isSellerReplying = userId === product.seller_id;

    if (isSellerReplying && parentId) {
      const bidders = await biddingHistoryModel.getUniqueBidders(productId);
      const commenters = await productCommentModel.getUniqueCommenters(productId);

      const recipientsMap = new Map();
      
      bidders.forEach(b => {
        if (b.id !== product.seller_id && b.email) {
          recipientsMap.set(b.id, { email: b.email, fullname: b.fullname });
        }
      });
      
      commenters.forEach(c => {
        if (c.id !== product.seller_id && c.email) {
          recipientsMap.set(c.id, { email: c.email, fullname: c.fullname });
        }
      });

      for (const [recipientId, recipient] of recipientsMap) {
        try {
          await sendMail({
            to: recipient.email,
            subject: `Seller answered a question on: ${product.name}`,
            html: sellerAnswerEmail({
              recipientName: recipient.fullname,
              productName: product.name,
              sellerName: seller.fullname,
              answerContent: content,
              productUrl
            })
          });
        } catch (emailError) {
          console.error(`Failed to send email to ${recipient.email}:`, emailError);
        }
      }
      console.log(`Seller reply notification sent to ${recipientsMap.size} recipients`);
    } else if (seller && seller.email && userId !== product.seller_id) {
      if (parentId) {
        await sendMail({
          to: seller.email,
          subject: `New reply on your product: ${product.name}`,
          html: newReplyEmail({
            productName: product.name,
            commenterName: commenter.fullname,
            content,
            productUrl
          })
        });
      } else {
        await sendMail({
          to: seller.email,
          subject: `New question about your product: ${product.name}`,
          html: newQuestionEmail({
            productName: product.name,
            commenterName: commenter.fullname,
            content,
            productUrl
          })
        });
      }
    }

    req.session.success_message = 'Comment posted successfully!';
    res.redirect(`/products/detail?id=${productId}`);

  } catch (error) {
    console.error('Post comment error:', error);
    req.session.error_message = 'Failed to post comment. Please try again.';
    res.redirect(`/products/detail?id=${productId}`);
  }
}

export async function getBidHistory(req, res) {
  try {
    const productId = parseInt(req.params.productId);
    const history = await biddingHistoryModel.getBiddingHistory(productId);
    res.json({ success: true, data: history });
  } catch (error) {
    console.error('Get bid history error:', error);
    res.status(500).json({ success: false, message: 'Unable to load bidding history' });
  }
}
