# Source Code Analysis Report — Auction Web Project

## Introduction

| Field | Value |
|-------|-------|
| Project | Auction Web (online auction platform, Node.js/Express) |
| Principles Checked | SOLID, KISS, DRY, YAGNI |
| Analysis Date | 2026-02-25 |
| Violations Found | 12 |

---

## Violations

### Violation 1: [SRP] — Route file `product.route.js` là God File (1860 dòng)

- **Location**: `src/routes/product.route.js`, lines 1–1860
- **Problematic Code**:
  ```js
  // Một file duy nhất chứa TẤT CẢ logic:
  // - Danh sách sản phẩm, tìm kiếm (lines 46–140)
  // - Chi tiết sản phẩm (lines 142–270)
  // - Đặt giá (bidding) với auto-bid phức tạp (lines 330–780)
  // - Bình luận (comments) + gửi email (lines 790–930)
  // - Thanh toán (payment/shipping/delivery) (lines 1100–1400)
  // - Đánh giá (rating) (lines 1260–1350)
  // - Chat messages (lines 1400–1470)
  // - Reject/Unreject bidder (lines 1470–1670)
  // - Buy Now (lines 1670–1770)
  // - Seller/Bidder ratings pages (lines 1770–1860)
  router.post('/bid', isAuthenticated, async (req, res) => { /* ~450 dòng */ });
  router.post('/comment', isAuthenticated, async (req, res) => { /* ~130 dòng */ });
  router.post('/order/:orderId/submit-payment', isAuthenticated, async (req, res) => { /* ... */ });
  router.post('/order/:orderId/submit-rating', isAuthenticated, async (req, res) => { /* ... */ });
  router.post('/reject-bidder', isAuthenticated, async (req, res) => { /* ~200 dòng */ });
  router.post('/buy-now', isAuthenticated, async (req, res) => { /* ~100 dòng */ });
  ```
- **Violated Principle**: SRP (Single Responsibility Principle)
- **Reason**: File `product.route.js` đảm nhận ít nhất 10 trách nhiệm khác nhau: hiển thị sản phẩm, đặt giá, bình luận, thanh toán, đánh giá, chat, quản lý bidder, buy now. Mỗi route handler chứa cả business logic, email notification, và database transaction trực tiếp.
- **Impact**: File quá lớn (1860 dòng) khiến việc tìm kiếm, debug, và maintain rất khó khăn. Một thay đổi nhỏ ở logic bidding có thể vô tình ảnh hưởng đến các route khác. Nhiều developer không thể làm việc song song trên cùng file mà không bị conflict.
- **Proposed Improvement**: Tách file thành nhiều route module riêng biệt, mỗi module quản lý một nhóm chức năng. Đồng thời tách business logic ra service layer.
- **Improved Code**:
  ```js
  // src/routes/product.route.js — CHỈ hiển thị sản phẩm
  import express from 'express';
  import { listByCategory, search, detail } from '../controllers/product.controller.js';
  const router = express.Router();
  router.get('/category', listByCategory);
  router.get('/search', search);
  router.get('/detail', detail);
  export default router;

  // src/routes/bidding.route.js — Logic đặt giá
  import { placeBid, buyNow } from '../controllers/bidding.controller.js';
  router.post('/bid', isAuthenticated, placeBid);
  router.post('/buy-now', isAuthenticated, buyNow);

  // src/routes/order.route.js — Logic thanh toán
  import { submitPayment, confirmPayment, submitShipping } from '../controllers/order.controller.js';
  router.post('/order/:orderId/submit-payment', isAuthenticated, submitPayment);
  router.post('/order/:orderId/confirm-payment', isAuthenticated, confirmPayment);
  ```

---

### Violation 2: [SRP] — Model `product.model.js` chứa business logic (836 dòng)

- **Location**: `src/models/product.model.js`, lines 759-798 (hàm `cancelProduct`)
- **Problematic Code**:
  ```js
  // src/models/product.model.js
  export async function cancelProduct(productId, sellerId) {
    const product = await db('products').where('id', productId).first();
    if (!product) throw new Error('Product not found');
    if (product.seller_id !== sellerId) throw new Error('Unauthorized');
    
    // Business logic: Cancel active orders
    const activeOrders = await db('orders')
      .where('product_id', productId)
      .whereNotIn('status', ['completed', 'cancelled']);
    for (let order of activeOrders) {
      await db('orders').where('id', order.id).update({
        status: 'cancelled', cancelled_by: sellerId,
        cancellation_reason: 'Seller cancelled the product', cancelled_at: new Date()
      });
    }
    // Business logic: Update product status
    await updateProduct(productId, { is_sold: false, closed_at: new Date() });
    return product;
  }
  ```
- **Violated Principle**: SRP (Single Responsibility Principle)
- **Reason**: Model layer nên chỉ chịu trách nhiệm truy vấn dữ liệu (data access). Hàm `cancelProduct` bao gồm: xác thực quyền (authorization), xử lý nghiệp vụ hủy đơn hàng (business logic), và cập nhật nhiều bảng khác nhau (orders + products). Tương tự, `getSellerStats` (lines 550–589) thực hiện 7 query song song và tính toán business logic.
- **Impact**: Không thể test business logic độc lập với database. Khi quy trình hủy sản phẩm thay đổi (ví dụ: thêm hoàn tiền), phải sửa model thay vì service layer. Model phụ thuộc vào bảng `orders` — vi phạm tính module.
- **Proposed Improvement**: Tạo service layer riêng biệt, model chỉ chứa data access thuần.
- **Improved Code**:
  ```js
  // src/models/product.model.js — CHỈ data access
  export function findById(productId) {
    return db('products').where('id', productId).first();
  }
  export function markCancelled(productId) {
    return db('products').where('id', productId)
      .update({ is_sold: false, closed_at: new Date() });
  }

  // src/services/product.service.js — Business logic
  import * as productModel from '../models/product.model.js';
  import * as orderModel from '../models/order.model.js';

  export async function cancelProduct(productId, sellerId) {
    const product = await productModel.findById(productId);
    if (!product) throw new Error('Product not found');
    if (product.seller_id !== sellerId) throw new Error('Unauthorized');
    
    await orderModel.cancelActiveOrdersByProduct(productId, sellerId);
    await productModel.markCancelled(productId);
    return product;
  }
  ```

---

### Violation 3: [DRY] — Logic sắp xếp (sort) lặp lại ở 3 nơi

- **Location**: `src/models/product.model.js`, lines 89–99, 253–263, 303–313
- **Problematic Code**:
  ```js
  // Đoạn code này COPY-PASTE ở findByCategoryId (line 208), findByCategoryIds (line 279),
  // và searchPageByKeywords (line 93) — GẦN NHƯ GIỐNG HỆT NHAU:

  // === Xuất hiện lần 1: searchPageByKeywords ===
  if (sort === 'price_asc') {
    query = query.orderBy('products.current_price', 'asc');
  } else if (sort === 'price_desc') {
    query = query.orderBy('products.current_price', 'desc');
  } else if (sort === 'newest') {
    query = query.orderBy('products.created_at', 'desc');
  } else if (sort === 'oldest') {
    query = query.orderBy('products.created_at', 'asc');
  } else {
    query = query.orderBy('products.end_at', 'asc');
  }

  // === Xuất hiện lần 2: findByCategoryId (dùng .modify) ===
  .modify((queryBuilder) => {
    if (sort === 'price_asc') { queryBuilder.orderBy('products.current_price', 'asc'); }
    else if (sort === 'price_desc') { queryBuilder.orderBy('products.current_price', 'desc'); }
    else if (sort === 'newest') { queryBuilder.orderBy('products.created_at', 'desc'); }
    else if (sort === 'oldest') { queryBuilder.orderBy('products.created_at', 'asc'); }
    else { queryBuilder.orderBy('products.created_at', 'desc'); }
  })

  // === Xuất hiện lần 3: findByCategoryIds — GIỐNG HỆT lần 2 ===
  ```
- **Violated Principle**: DRY (Don't Repeat Yourself)
- **Reason**: Cùng một logic sắp xếp được copy-paste 3 lần. Khi thêm loại sort mới (ví dụ: `most_bids`), phải sửa ở 3 nơi và rất dễ bỏ sót.
- **Impact**: Chi phí bảo trì cao, dễ phát sinh lỗi khi chỉ sửa ở 1-2 nơi mà quên nơi còn lại. Default sort cũng không nhất quán (`end_at asc` vs `created_at desc`).
- **Proposed Improvement**: Trích xuất thành hàm helper dùng chung.
- **Improved Code**:
  ```js
  // src/models/product.model.js — Helper function
  function applySorting(query, sort) {
    const sortMap = {
      'price_asc':  ['products.current_price', 'asc'],
      'price_desc': ['products.current_price', 'desc'],
      'newest':     ['products.created_at', 'desc'],
      'oldest':     ['products.created_at', 'asc'],
    };
    const [column, direction] = sortMap[sort] || ['products.end_at', 'asc'];
    return query.orderBy(column, direction);
  }

  // Sử dụng:
  export function findByCategoryId(categoryId, limit, offset, sort, currentUserId) {
    let query = db('products')/* ...joins & selects... */;
    return applySorting(query, sort).limit(limit).offset(offset);
  }
  ```

---

### Violation 4: [DRY] — Logic chuẩn hóa keyword tìm kiếm lặp lại

- **Location**: `src/models/product.model.js`, lines 93–99 và 166–172
- **Problematic Code**:
  ```js
  // === searchPageByKeywords (line 93) ===
  export function searchPageByKeywords(keywords, limit, offset, userId, logic = 'or', sort = '') {
    const searchQuery = keywords.toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D');
    // ... query logic ...
  }

  // === countByKeywords (line 155) — ĐOẠN CODE GIỐNG HỆT ===
  export function countByKeywords(keywords, logic = 'or') {
    const searchQuery = keywords.toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D');
    // ... count logic ...
  }
  ```
- **Violated Principle**: DRY (Don't Repeat Yourself)
- **Reason**: Logic chuẩn hóa tiếng Việt (bỏ dấu, chuyển lowercase) được copy-paste giữa 2 hàm. Cả 2 hàm cũng có đoạn WHERE clause xây dựng search condition gần như giống nhau (~20 dòng mỗi hàm).
- **Impact**: Nếu cần thay đổi cách xử lý tiếng Việt (ví dụ: hỗ trợ thêm ký tự đặc biệt), phải sửa ở 2 nơi. Đoạn WHERE logic cũng không nhất quán nếu chỉ sửa một nơi.
- **Proposed Improvement**: Trích xuất hàm `normalizeVietnamese()` và hàm xây dựng search condition.
- **Improved Code**:
  ```js
  // src/utils/search.js
  export function normalizeVietnamese(text) {
    return text.toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd').replace(/Đ/g, 'D');
  }

  // src/models/product.model.js
  import { normalizeVietnamese } from '../utils/search.js';

  function applySearchCondition(query, keywords, logic) {
    const searchQuery = normalizeVietnamese(keywords);
    const words = searchQuery.split(/\s+/).filter(w => w.length > 0);
    return query.where((builder) => {
      words.forEach(word => {
        const method = logic === 'and' ? 'where' : 'orWhere';
        builder[method](function() {
          this.whereRaw(`LOWER(remove_accents(products.name)) LIKE ?`, [`%${word}%`])
            .orWhereRaw(`LOWER(remove_accents(categories.name)) LIKE ?`, [`%${word}%`]);
        });
      });
    });
  }
  ```

---

### Violation 5: [DRY] — Ba hàm `findByProductId`, `findByProductId2`, `findByProductIdForAdmin` gần giống nhau

- **Location**: `src/models/product.model.js`, lines 19–73 (`findByProductIdForAdmin`), 371–393 (`findByProductId`), 404–469 (`findByProductId2`)
- **Problematic Code**:
  ```js
  // Hàm 1: findByProductIdForAdmin 
  export async function findByProductIdForAdmin(productId, userId) {
    const rows = await db('products')
      .leftJoin('users as bidder', 'products.highest_bidder_id', 'bidder.id')
      .leftJoin('users as seller', 'products.seller_id', 'seller.id')
      .leftJoin('product_images', 'products.id', 'product_images.product_id')
      .leftJoin('categories', 'products.category_id', 'categories.id')
      .leftJoin('watchlists', function() { /* ... */ })
      .where('products.id', productId)
      .select('products.*', 'product_images.img_link', /* ... */);
    if (rows.length === 0) return null;
    const product = rows[0];
    product.sub_images = rows.map(row => row.img_link).filter(/*...*/);
    return product;
  }

  // Hàm 2: findByProductId2 — GẦN GIỐNG HỆT, thêm vài cột
  export async function findByProductId2(productId, userId) {
    const rows = await db('products')
      .leftJoin('users', 'products.highest_bidder_id', 'users.id')
      .leftJoin('product_images', 'products.id', 'product_images.product_id')
      .leftJoin('watchlists', function() { /* ... */ })
      .leftJoin('users as seller', 'products.seller_id', 'seller.id')
      .leftJoin('categories', 'products.category_id', 'categories.id')
      .where('products.id', productId)
      .select('products.*', 'product_images.img_link', /* ... */);
    if (rows.length === 0) return null;
    const product = rows[0];
    product.sub_images = rows.map(row => row.img_link).filter(/*...*/);
    return product;
  }

  // Hàm 3: findByProductId — Không xử lý sub_images
  export function findByProductId(productId) { /* tương tự nhưng khác cách xử lý */ }
  ```
- **Violated Principle**: DRY (Don't Repeat Yourself)
- **Reason**: Ba hàm có cùng pattern: join products → images → users → categories → watchlists → select → xử lý sub_images. Sự khác biệt chỉ ở vài cột select và có/không join watchlist.
- **Impact**: Khi thêm cột mới vào products hoặc thay đổi cách join, phải sửa ở 3 nơi. Code rất dễ lệch nhau (hiện tại alias đã khác: `bidder` vs trực tiếp `users`).
- **Proposed Improvement**: Tạo một base query builder chung, cho phép tùy chỉnh qua options.
- **Improved Code**:
  ```js
  // src/models/product.model.js
  async function findProductDetail(productId, { userId = null, includeSellerEmail = false } = {}) {
    let query = db('products')
      .leftJoin('users as bidder', 'products.highest_bidder_id', 'bidder.id')
      .leftJoin('users as seller', 'products.seller_id', 'seller.id')
      .leftJoin('product_images', 'products.id', 'product_images.product_id')
      .leftJoin('categories', 'products.category_id', 'categories.id')
      .where('products.id', productId);

    const columns = [
      'products.*', 'product_images.img_link',
      'seller.fullname as seller_name', 'categories.name as category_name',
      db.raw(`mask_name_alternating(bidder.fullname) AS bidder_name`),
      db.raw(`(SELECT COUNT(*) FROM bidding_history WHERE product_id = products.id) AS bid_count`)
    ];

    if (userId) {
      query = query.leftJoin('watchlists', function() {
        this.on('products.id', '=', 'watchlists.product_id')
          .andOnVal('watchlists.user_id', '=', userId);
      });
      columns.push(db.raw('watchlists.product_id IS NOT NULL AS is_favorite'));
    }
    if (includeSellerEmail) {
      columns.push('seller.email as seller_email');
    }

    const rows = await query.select(columns);
    if (rows.length === 0) return null;

    const product = rows[0];
    product.sub_images = rows.map(r => r.img_link).filter(link => link && link !== product.thumbnail);
    return product;
  }
  ```

---

### Violation 6: [DRY] — Email HTML template inline lặp lại khắp nơi

- **Location**: `src/routes/product.route.js` (lines 599–744, 835–912), `src/scripts/auctionEndNotifier.js` (lines 25–142), `src/routes/admin/user.route.js` (lines 108–134)
- **Problematic Code**:
  ```js
  // product.route.js — Email cho seller khi có bid mới
  await sendMail({
    to: seller.email,
    subject: `💰 New bid on your product: ${result.productName}`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #72AEC8 0%, #5a9ab8 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">New Bid Received!</h1>
        </div>
        <div style="background-color: #f8f9fa; padding: 30px; ...">
          ...
        </div>
      </div>
    `
  });
  // Cùng pattern header/footer lặp lại ở: outbid email, auction end email,
  // reject email, comment email, password reset email... (ít nhất 10 nơi)
  ```
- **Violated Principle**: DRY (Don't Repeat Yourself)
- **Reason**: Cấu trúc email (header gradient, wrapper div, footer disclaimer) được copy-paste ở hơn 10 nơi trong project. Mỗi email có ~30-50 dòng HTML inline trong route handler, tổng cộng hàng trăm dòng HTML trùng lặp.
- **Impact**: Thay đổi branding (logo, màu sắc, font) cần sửa 10+ files. HTML inline trong route handler khiến logic khó đọc, route handler dài cả trăm dòng chỉ vì email template. Không thể preview/test email template riêng biệt.
- **Proposed Improvement**: Tạo email template system riêng, sử dụng Handlebars hoặc template function.
- **Improved Code**:
  ```js
  // src/utils/emailTemplates.js
  function baseTemplate(title, headerColor, bodyHtml) {
    return `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, ${headerColor}); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0;">${title}</h1>
        </div>
        <div style="background-color: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px;">
          ${bodyHtml}
        </div>
        <p style="color: #888; font-size: 12px; text-align: center;">
          Automated message from Online Auction.
        </p>
      </div>`;
  }

  export function newBidEmail({ sellerName, productName, bidderName, price, productUrl }) {
    return baseTemplate('New Bid Received!', '#72AEC8 0%, #5a9ab8 100%', `
      <p>Dear <strong>${sellerName}</strong>,</p>
      <p>Your product <strong>${productName}</strong> received a new bid from ${bidderName}.</p>
      <p style="font-size: 28px; color: #72AEC8;"><strong>${price} VND</strong></p>
      <a href="${productUrl}">View Product</a>
    `);
  }

  // src/routes/product.route.js — Sạch hơn nhiều
  import { newBidEmail } from '../utils/emailTemplates.js';
  await sendMail({
    to: seller.email,
    subject: `💰 New bid: ${result.productName}`,
    html: newBidEmail({ sellerName: seller.fullname, productName: result.productName, ... })
  });
  ```

---

### Violation 7: [DIP] — Database credentials hardcode trong `db.js`

- **Location**: `src/utils/db.js`, lines 1–10
- **Problematic Code**:
  ```js
  import knex from 'knex';
  export default knex({
    client: 'pg',
    connection: {
      host: 'aws-1-ap-southeast-2.pooler.supabase.com',
      post: 5432,          // ← Lỗi: key sai là "post" thay vì "port"
      user: 'postgres.oirldpzqsfngdmisrakp',
      password: 'WYaxZ0myJw9fIbPH',   // ← MẬT KHẨU THẬT hardcode
      database: 'postgres'
    },
    pool: { min: 0, max: 7 }
  });
  ```
- **Violated Principle**: DIP (Dependency Inversion Principle) + Security
- **Reason**: Thông tin kết nối database (host, user, password) được hardcode trực tiếp thay vì đọc từ biến môi trường. Mặc dù project có file `.env` và sử dụng `dotenv/config` trong `index.js`, module `db.js` hoàn toàn bỏ qua và chứa credentials thực. Ngoài ra có lỗi typo: `post` thay vì `port`.
- **Impact**: Lộ mật khẩu database khi push code lên repository. Không thể chuyển đổi giữa môi trường dev/staging/production mà không sửa source code. Lỗi typo `post` thay vì `port` có thể gây kết nối sai.
- **Proposed Improvement**: Đọc từ biến môi trường, sửa typo `post` → `port`.
- **Improved Code**:
  ```js
  // src/utils/db.js — GOOD
  import knex from 'knex';
  import 'dotenv/config';

  export default knex({
    client: 'pg',
    connection: {
      host: process.env.DB_HOST,
      port: parseInt(process.env.DB_PORT) || 5432,  // Sửa "post" → "port"
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    },
    pool: { min: 0, max: 7 }
  });
  ```

---

### Violation 8: [SRP / KISS] — File `index.js` chứa ~100 dòng Handlebars helpers

- **Location**: `src/index.js`, lines 59–269
- **Problematic Code**:
  ```js
  // src/index.js — File cấu hình app nhưng chứa ~100 dòng helpers logic
  app.engine('handlebars', engine({
    helpers: {
      mask_name(fullname) {
        if (!fullname) return null;
        // ... 12 dòng logic che tên ...
        return masked;
      },
      format_date(date) { /* 10 dòng */ },
      format_only_date(date) { /* 8 dòng */ },
      format_only_time(time) { /* 8 dòng */ },
      format_date_input(date) { /* 7 dòng */ },
      time_remaining(date) { /* 7 dòng */ },
      format_time_remaining(date) { /* 30 dòng logic phức tạp */ },
      should_show_relative_time(date) { /* 7 dòng */ },
      getPaginationRange(currentPage, totalPages) { /* 15 dòng */ },
      // ... thêm 15+ helpers nữa (gt, gte, lt, lte, add, subtract, multiply...)
    }
  }));
  ```
- **Violated Principle**: SRP (Single Responsibility Principle), KISS
- **Reason**: File `index.js` nên chỉ cấu hình ứng dụng Express (middleware, routes, server). Thay vào đó nó chứa ~100 dòng Handlebars helpers bao gồm: logic che tên, format ngày, tính toán toán học, pagination. Điều này khiến file cấu hình quá dài và khó quản lý.
- **Impact**: Khi cần thêm helper mới, phải sửa file core `index.js`. Không thể test helpers riêng biệt. File `index.js` dài 408 dòng — hơn một nửa là helpers.
- **Proposed Improvement**: Tách helpers ra file riêng.
- **Improved Code**:
  ```js
  // src/helpers/handlebars.js — Tách ra file riêng
  import expressHandlebarsSections from 'express-handlebars-sections';

  export default {
    section: expressHandlebarsSections(),
    eq(a, b) { return a === b; },
    format_number(price) { return new Intl.NumberFormat('en-US').format(price); },
    mask_name(fullname) { /* ... */ },
    format_date(date) { /* ... */ },
    // ... tất cả helpers ở đây
  };

  // src/index.js — Sạch sẽ
  import helpers from './helpers/handlebars.js';
  app.engine('handlebars', engine({
    defaultLayout: 'main',
    helpers,
    partialsDir: [/* ... */]
  }));
  ```

---

### Violation 9: [DRY] — Logic xác định trạng thái sản phẩm lặp lại

- **Location**: `src/routes/product.route.js`, lines 151–173 (route `/detail`) và lines 983–996 (route `/complete-order`)
- **Problematic Code**:
  ```js
  // === Lần 1: Route GET /detail (line 151-173) ===
  const now = new Date();
  const endDate = new Date(product.end_at);
  let productStatus = 'ACTIVE';
  if (product.is_sold === true) {
    productStatus = 'SOLD';
  } else if (product.is_sold === false) {
    productStatus = 'CANCELLED';
  } else if ((endDate <= now || product.closed_at) && product.highest_bidder_id) {
    productStatus = 'PENDING';
  } else if (endDate <= now && !product.highest_bidder_id) {
    productStatus = 'EXPIRED';
  } else if (endDate > now && !product.closed_at) {
    productStatus = 'ACTIVE';
  }

  // === Lần 2: Route GET /complete-order (line 983-996) — GIỐNG HỆT ===
  const now = new Date();
  const endDate = new Date(product.end_at);
  let productStatus = 'ACTIVE';
  if (product.is_sold === true) { productStatus = 'SOLD'; }
  else if (product.is_sold === false) { productStatus = 'CANCELLED'; }
  else if ((endDate <= now || product.closed_at) && product.highest_bidder_id) { productStatus = 'PENDING'; }
  else if (endDate <= now && !product.highest_bidder_id) { productStatus = 'EXPIRED'; }
  ```
- **Violated Principle**: DRY (Don't Repeat Yourself)
- **Reason**: Logic xác định trạng thái sản phẩm (ACTIVE/SOLD/CANCELLED/PENDING/EXPIRED) được copy-paste 2 lần.
- **Impact**: 2 nơi có cùng logic. Khi thêm trạng thái mới, phải sửa ở ít nhất 2 nơi.
- **Proposed Improvement**: Tạo utility function dùng chung.
- **Improved Code**:
  ```js
  // src/utils/productStatus.js
  export function getProductStatus(product) {
    const now = new Date();
    const endDate = new Date(product.end_at);

    if (product.is_sold === true) return 'SOLD';
    if (product.is_sold === false) return 'CANCELLED';
    if ((endDate <= now || product.closed_at) && product.highest_bidder_id) return 'PENDING';
    if (endDate <= now && !product.highest_bidder_id) return 'EXPIRED';
    return 'ACTIVE';
  }

  // Sử dụng ở route:
  import { getProductStatus } from '../utils/productStatus.js';
  const productStatus = getProductStatus(product);
  ```

---

### Violation 10: [DRY] — OAuth callback logic lặp lại cho 3 providers

- **Location**: `src/utils/passport.js`, lines 29–66 (Google), 76–107 (Facebook), 158–188 (GitHub)
- **Problematic Code**:
  ```js
  // Google Strategy callback — 37 dòng
  async (accessToken, refreshToken, profile, done) => {
    try {
      let user = await userModel.findByOAuthProvider('google', profile.id);
      if (user) return done(null, user);
      const email = profile.emails && profile.emails[0] ? profile.emails[0].value : null;
      if (email) {
        user = await userModel.findByEmail(email);
        if (user) { await userModel.addOAuthProvider(user.id, 'google', profile.id); return done(null, user); }
      }
      const newUser = await userModel.add({
        email: email, fullname: profile.displayName || 'Google User',
        password_hash: null, address: '', role: 'bidder',
        email_verified: true, oauth_provider: 'google', oauth_id: profile.id
      });
      done(null, newUser);
    } catch (error) { done(error, null); }
  }

  // Facebook Strategy callback — GẦN GIỐNG HỆT, chỉ thay 'google' → 'facebook'
  // GitHub Strategy callback — GẦN GIỐNG HỆT, chỉ thay 'google' → 'github'
  ```
- **Violated Principle**: DRY (Don't Repeat Yourself)
- **Reason**: Logic callback cho mỗi OAuth provider gần như giống hệt nhau: tìm user theo provider → tìm theo email → tạo user mới. Chỉ khác tên provider và default fullname. Code lặp lại 3 lần (~100 dòng trùng lặp).
- **Impact**: Thêm provider mới (Apple, LinkedIn...) phải copy lại toàn bộ block. Thay đổi flow OAuth (ví dụ: thêm bước verify address) phải sửa 3 nơi.
- **Proposed Improvement**: Trích xuất hàm factory dùng chung.
- **Improved Code**:
  ```js
  // src/utils/passport.js — DRY
  async function oauthCallback(provider, profile, done) {
    try {
      let user = await userModel.findByOAuthProvider(provider, profile.id);
      if (user) return done(null, user);

      const email = profile.emails?.[0]?.value ?? null;
      if (email) {
        user = await userModel.findByEmail(email);
        if (user) {
          await userModel.addOAuthProvider(user.id, provider, profile.id);
          return done(null, user);
        }
      }

      const newUser = await userModel.add({
        email: email || `${provider}_${profile.id}@oauth.local`,
        fullname: profile.displayName || `${provider} User`,
        password_hash: null, address: '', role: 'bidder',
        email_verified: true, oauth_provider: provider, oauth_id: profile.id
      });
      done(null, newUser);
    } catch (error) { done(error, null); }
  }

  passport.use(new GoogleStrategy({ /* config */ },
    (accessToken, refreshToken, profile, done) => oauthCallback('google', profile, done)
  ));
  passport.use(new FacebookStrategy({ /* config */ },
    (accessToken, refreshToken, profile, done) => oauthCallback('facebook', profile, done)
  ));
  ```

---

### Violation 11: [YAGNI] — Dead code (unreachable code) trong route bid-history

- **Location**: `src/routes/product.route.js`, lines 935–964
- **Problematic Code**:
  ```js
  // GET /bid-history/:productId
  router.get('/bid-history/:productId', async (req, res) => {
    try {
      const productId = parseInt(req.params.productId);
      const history = await biddingHistoryModel.getBiddingHistory(productId);
      res.json({ success: true, data: history });       // ← Response đã gửi ở đây
    } catch (error) {
      console.error('Get bid history error:', error);
      res.status(500).json({ success: false, message: 'Unable to load bidding history' });
    }
    // ↓↓↓ TẤT CẢ CODE BÊN DƯỚI KHÔNG BAO GIỜ CHẠY (Unreachable) ↓↓↓
    const result = await productModel.findByProductId(productId);
    const relatedProducts = await productModel.findRelatedProducts(productId);
    const product = {
      thumbnail: result[0].thumbnail,
      sub_images: result.reduce((acc, curr) => { /* ... */ }, []),
      id: result[0].id,
      name: result[0].name,
      // ... 15 dòng code xây dựng object product ...
      related_products: relatedProducts
    }
    res.render('vwProduct/details', { product });
  });
  ```
- **Violated Principle**: YAGNI (You Ain't Gonna Need It)
- **Reason**: Sau khi `res.json()` trong try-catch, phần code phía dưới (~25 dòng) hoàn toàn không bao giờ được thực thi. Đây là code cũ bị bỏ sót khi refactor, giờ không ai sử dụng nhưng vẫn nằm trong codebase.
- **Impact**: Code chết gây nhầm lẫn cho developer mới — họ có thể tưởng code đang hoạt động và cố sửa. Tăng kích thước file vô ích. Biến `productId` ở dòng sau try-catch thậm chí không được khai báo (sẽ gây ReferenceError nếu somehow chạy được).
- **Proposed Improvement**: Xóa đoạn dead code.
- **Improved Code**:
  ```js
  // Xóa toàn bộ đoạn code sau try-catch, chỉ giữ lại:
  router.get('/bid-history/:productId', async (req, res) => {
    try {
      const productId = parseInt(req.params.productId);
      const history = await biddingHistoryModel.getBiddingHistory(productId);
      res.json({ success: true, data: history });
    } catch (error) {
      console.error('Get bid history error:', error);
      res.status(500).json({ success: false, message: 'Unable to load bidding history' });
    }
  });
  ```

---

### Violation 12: [OCP / KISS] — if/else chain cho rating check quá phức tạp

- **Location**: `src/routes/product.route.js`, lines 383–394
- **Problematic Code**:
  ```js
  // Route POST /bid — Kiểm tra rating phức tạp
  if (!hasReviews) {
    if (!product.allow_unrated_bidder) {
      throw new Error('This seller does not allow unrated bidders to bid on this product.');
    }
  } else if (ratingPoint.rating_point < 0) {
    throw new Error('You are not eligible to place bids due to your rating.');
  } else if (ratingPoint.rating_point === 0) {
    throw new Error('You are not eligible to place bids due to your rating.');
  } else if (ratingPoint.rating_point <= 0.8) {
    throw new Error('Your rating point is not greater than 80%. You cannot place bids.');
  }
  ```
- **Violated Principle**: KISS (Keep It Simple, Stupid), OCP (Open/Closed Principle)
- **Reason**: Rating checks dùng hardcoded thresholds (0, 0.8) và duplicate error messages. Hai điều kiện `< 0` và `=== 0` có cùng error message nên có thể gộp. Threshold 80% hardcode — nếu admin muốn thay đổi, phải sửa source code.
- **Impact**: Nếu cần thay đổi ngưỡng rating (ví dụ: 70% thay vì 80%), phải sửa code và redeploy. Logic kiểm tra nằm ở route handler thay vì service, nên không thể tái sử dụng cho route `/buy-now`.
- **Proposed Improvement**: Đọc threshold từ `systemSettings`, gộp điều kiện, trích xuất thành function riêng.
- **Improved Code**:
  ```js
  // src/services/bidding.service.js
  export function validateBidderEligibility(hasReviews, ratingPoint, allowUnrated, minRating = 0.8) {
    if (!hasReviews) {
      if (!allowUnrated) throw new Error('This seller does not allow unrated bidders.');
      return; // Unrated nhưng được phép
    }
    if (ratingPoint <= 0) {
      throw new Error('You are not eligible due to your rating.');
    }
    if (ratingPoint <= minRating) {
      throw new Error(`Your rating (${(ratingPoint*100).toFixed(0)}%) is below the minimum ${(minRating*100).toFixed(0)}%.`);
    }
  }

  // Route — Sử dụng:
  const settings = await systemSettingModel.getSettings();
  validateBidderEligibility(hasReviews, ratingPoint.rating_point, 
    product.allow_unrated_bidder, settings.min_bid_rating || 0.8);
  ```

---

## Conclusion

- **Summary**: Dự án Auction Web có cấu trúc cơ bản tốt (tách model/route/middleware), nhưng khi tính năng mở rộng, các file trở nên quá lớn (product.route.js: 1860 dòng, product.model.js: 836 dòng). Vi phạm nổi bật nhất là thiếu service layer — business logic nằm trực tiếp trong route handlers và models. Nhiều đoạn code bị copy-paste (sort logic, search normalization, email templates, OAuth callbacks, product status logic) dẫn đến khó bảo trì. Ngoài ra, hardcode database credentials là lỗ hổng bảo mật nghiêm trọng.

- **Top Priority Fixes**:
  1. **Bảo mật DB credentials** (Violation 7): Chuyển sang dùng biến môi trường ngay lập tức — đây là lỗ hổng bảo mật quan trọng nhất.
  2. **Tách `product.route.js`** (Violation 1): Chia thành nhiều route module + tạo service layer để giảm kích thước file và tách biệt business logic.
  3. **Trích xuất email templates** (Violation 6): Tạo template system riêng để giảm hàng trăm dòng HTML trùng lặp trong route handlers.

- **Expected Benefits**: Improved maintainability, easier testing, reduced duplicated effort, better security posture, và cho phép nhiều developer làm việc song song mà không bị merge conflict.
