# Refactor Plan — Violations 1, 2, 5, 12

## Tổng quan

Refactor 4 vi phạm kiến trúc lớn của project Auction Web:

| # | Violation | Mô tả | Độ phức tạp |
|---|-----------|--------|-------------|
| V12 | Rating check hardcoded | Trích `validateBidderEligibility()` ra service | Thấp |
| V5 | 3 hàm `findByProductId*` trùng lặp | Hợp nhất thành `findProductDetail()` | Trung bình |
| V2 | Business logic trong model | Tạo service layer, tách `cancelProduct`, `getSellerStats` | Trung bình |
| V1 | `product.route.js` God File (1667 dòng) | Tách thành route modules + controllers | Cao |

---

## Cấu trúc thư mục sau refactor

```
src/
├── controllers/                          ← MỚI: route handlers tách ra
│   ├── product.controller.js             ← GET /category, /search, /detail, /bid-history
│   ├── bidding.controller.js             ← POST /bid, /buy-now, /reject-bidder, /unreject-bidder
│   ├── comment.controller.js             ← POST /comment
│   ├── order.controller.js               ← GET /complete-order, POST /order/* (payment, shipping, delivery, rating, complete, messages)
│   └── rating.controller.js              ← GET /seller/:id/ratings, /bidder/:id/ratings
├── services/                             ← MỚI: business logic layer
│   ├── bidding.service.js                ← validateBidderEligibility(), placeBid(), buyNow()
│   └── product.service.js                ← cancelProduct(), getSellerStats()
├── models/
│   └── product.model.js                  ← SỬA: bỏ cancelProduct/getSellerStats, hợp nhất findProductDetail()
├── routes/
│   ├── product.route.js                  ← SỬA: giữ lại thin router, import controllers
│   ├── bidding.route.js                  ← MỚI: /bid, /buy-now, /reject-bidder, /unreject-bidder, /watchlist
│   ├── order.route.js                    ← MỚI: /complete-order, /order/:orderId/*
│   ├── comment.route.js                  ← MỚI: /comment, /bid-history/:productId
│   ├── seller.route.js                   ← SỬA: dùng product.service thay vì product.model trực tiếp
│   └── admin/product.route.js            ← SỬA: dùng findProductDetail() thay findByProductIdForAdmin()
├── index.js                              ← SỬA: đăng ký route mới
└── (các file khác giữ nguyên)
```

---

## Files to Create

- [ ] `src/services/bidding.service.js` — chứa `validateBidderEligibility(userId, product, trx)` với threshold từ systemSettings; logic kiểm tra rating, unrated, rejected
- [ ] `src/services/product.service.js` — chứa `cancelProduct(productId, sellerId)` và `getSellerStats(sellerId)` (chuyển từ model)
- [ ] `src/controllers/product.controller.js` — handlers: `listByCategory`, `search`, `detail`, `biddingHistoryPage`
- [ ] `src/controllers/bidding.controller.js` — handlers: `placeBid`, `buyNow`, `rejectBidder`, `unrejectBidder`, `addToWatchlist`, `removeFromWatchlist`
- [ ] `src/controllers/comment.controller.js` — handlers: `postComment`, `getBidHistory`
- [ ] `src/controllers/order.controller.js` — handlers: `completeOrderPage`, `uploadImages`, `submitPayment`, `confirmPayment`, `submitShipping`, `confirmDelivery`, `submitRating`, `completeTransaction`, `sendMessage`, `getMessages`
- [ ] `src/controllers/rating.controller.js` — handlers: `sellerRatings`, `bidderRatings`
- [ ] `src/routes/bidding.route.js` — thin router cho bidding endpoints
- [ ] `src/routes/order.route.js` — thin router cho order lifecycle endpoints
- [ ] `src/routes/comment.route.js` — thin router cho comment + bid-history API

## Files to Modify

- [ ] `src/models/product.model.js`
  - Hợp nhất `findByProductId`, `findByProductId2`, `findByProductIdForAdmin` → `findProductDetail(productId, options)`
  - Giữ 3 hàm cũ làm thin wrappers gọi `findProductDetail()` (xóa sau khi migrate xong callers)
  - Xóa `cancelProduct()` (chuyển sang service)
  - Xóa `getSellerStats()` (chuyển sang service)

- [ ] `src/routes/product.route.js`
  - Giảm từ ~1667 dòng xuống ~50 dòng (chỉ còn GET routes + import controllers)
  - Xóa toàn bộ inline business logic, import từ controllers

- [ ] `src/routes/seller.route.js`
  - Thay `productModel.cancelProduct()` → `productService.cancelProduct()`
  - Thay `productModel.getSellerStats()` → `productService.getSellerStats()`

- [ ] `src/routes/admin/product.route.js`
  - Thay `productModel.findByProductIdForAdmin()` → `productModel.findProductDetail()`

- [ ] `src/index.js`
  - Import và đăng ký 3 route mới: `biddingRouter`, `orderRouter`, `commentRouter`
  - Tất cả mount dưới prefix `/products` (giữ nguyên URL)

## Files to Delete

- (Không xóa file nào — `product.route.js` được giữ lại nhưng thu gọn)

---

## Implementation Order

### Phase 1: Service layer (không phụ thuộc, tạo trước)

**Bước 1 — V12: Tạo `src/services/bidding.service.js`**
- Trích xuất `validateBidderEligibility(userId, product, trx)` từ logic rating check ở `product.route.js` lines 373-392
- Đọc `minRatingThreshold` từ `systemSettingModel.getSettings()`, fallback = `0.8`
- Gộp điều kiện `< 0` và `=== 0` thành `<= 0`
- Hàm throw Error nếu bidder không đủ điều kiện, trả về void nếu OK
- Viết sẵn signature cho `placeBid()` và `buyNow()` (implement ở Phase 3)

**Bước 2 — V2: Tạo `src/services/product.service.js`**
- Di chuyển `cancelProduct(productId, sellerId)` từ `product.model.js` L682-727
- Di chuyển `getSellerStats(sellerId)` từ `product.model.js` L473-512
- Import `productModel` và `orderModel` (không import trực tiếp `db`)
- Cần thêm vài hàm data-access thuần mới vào model (`findById`, `markCancelled`, hàm đếm revenue) để service gọi

### Phase 2: Model refactor

**Bước 3 — V5: Hợp nhất `findProductDetail()` trong `product.model.js`**
- Tạo hàm `findProductDetail(productId, { userId, includeSellerEmail, forAdmin } = {})`
- Base query: join products → images → seller → categories → bid_count
- `userId` có giá trị → thêm join watchlists + trả `is_favorite`
- `includeSellerEmail` → thêm select `seller.email`
- `forAdmin` → bỏ mask_name, select trực tiếp bidder info
- Giữ 3 hàm cũ (`findByProductId`, `findByProductId2`, `findByProductIdForAdmin`) làm thin wrappers:
  ```js
  export function findByProductId(productId) {
    return findProductDetail(productId);
  }
  export function findByProductId2(productId, userId) {
    return findProductDetail(productId, { userId, includeSellerEmail: true });
  }
  export function findByProductIdForAdmin(productId, userId) {
    return findProductDetail(productId, { userId, forAdmin: true });
  }
  ```
- Sau khi tất cả callers migrate sang `findProductDetail()` trực tiếp → xóa wrappers

**Bước 4 — V2 (tiếp): Cập nhật `product.model.js` và callers**
- Xóa body của `cancelProduct()` và `getSellerStats()` khỏi model
- Thêm các hàm data-access thuần nếu cần (vd: `findActiveOrdersByProductId`, `countRevenue`)
- Cập nhật `seller.route.js`:
  - `import * as productService from '../services/product.service.js'`
  - Thay `productModel.cancelProduct(...)` → `productService.cancelProduct(...)`
  - Thay `productModel.getSellerStats(...)` → `productService.getSellerStats(...)`

### Phase 3: Tách product.route.js

**Bước 5 — V1: Tạo controllers**

Mỗi controller nhận `(req, res)`, chứa logic xử lý request/response. Business logic nặng nên nằm ở service.

| Controller | Handlers | Source lines (product.route.js) |
|---|---|---|
| `product.controller.js` | `listByCategory`, `search`, `detail`, `biddingHistoryPage` | L24-268 |
| `bidding.controller.js` | `placeBid`, `buyNow`, `rejectBidder`, `unrejectBidder`, `addToWatchlist`, `removeFromWatchlist` | L298-325, 326-691, 1253-1471, 1473-1577 |
| `comment.controller.js` | `postComment`, `getBidHistory` | L692-793, 794-805 |
| `order.controller.js` | `completeOrderPage`, `uploadImages`, `submitPayment`, `confirmPayment`, `submitShipping`, `confirmDelivery`, `submitRating`, `completeTransaction`, `sendMessage`, `getMessages` | L806-1252 |
| `rating.controller.js` | `sellerRatings`, `bidderRatings` | L1579-1666 |

**Bước 6 — V1: Tạo thin route files**
```js
// src/routes/product.route.js (thu gọn ~ 20 dòng)
import { listByCategory, search, detail, biddingHistoryPage } from '../controllers/product.controller.js';
router.get('/category', listByCategory);
router.get('/search', search);
router.get('/detail', detail);
router.get('/bidding-history', isAuthenticated, biddingHistoryPage);

// src/routes/bidding.route.js
import { placeBid, buyNow, rejectBidder, unrejectBidder, addToWatchlist, removeFromWatchlist } from '../controllers/bidding.controller.js';
router.post('/bid', isAuthenticated, placeBid);
router.post('/buy-now', isAuthenticated, buyNow);
router.post('/reject-bidder', isAuthenticated, rejectBidder);
router.post('/unreject-bidder', isAuthenticated, unrejectBidder);
router.post('/watchlist', isAuthenticated, addToWatchlist);
router.delete('/watchlist', isAuthenticated, removeFromWatchlist);

// src/routes/order.route.js
import { completeOrderPage, uploadImages, submitPayment, ... } from '../controllers/order.controller.js';
router.get('/complete-order', isAuthenticated, completeOrderPage);
router.post('/order/upload-images', isAuthenticated, upload.array('images', 5), uploadImages);
router.post('/order/:orderId/submit-payment', isAuthenticated, submitPayment);
// ... (các route order khác)

// src/routes/comment.route.js
import { postComment, getBidHistory } from '../controllers/comment.controller.js';
router.post('/comment', isAuthenticated, postComment);
router.get('/bid-history/:productId', getBidHistory);
```

**Bước 7 — V1: Cập nhật `index.js`**
- Import 3 route mới
- Mount tất cả dưới `/products`:
  ```js
  app.use('/products', productRouter);
  app.use('/products', biddingRouter);
  app.use('/products', orderRouter);
  app.use('/products', commentRouter);
  ```
- Hoặc gộp trong 1 parent router nếu cần

**Bước 8 — V12 + V1 (tiếp): Di chuyển bid logic vào service**
- `bidding.controller.js` gọi `biddingService.validateBidderEligibility()` thay vì inline checks
- Nếu `placeBid` handler quá lớn (>60 dòng), trích phần transaction logic vào `biddingService.placeBid()`
- Tương tự với `buyNow` → `biddingService.buyNow()`

### Phase 4: Cleanup & Verification

**Bước 9 — Verify**
- Kiểm tra tất cả import paths đúng
- Grep tìm `productModel.cancelProduct` và `productModel.getSellerStats` → phải không còn
- Grep tìm `findByProductIdForAdmin`, `findByProductId2`, `findByProductId` → chỉ còn wrappers trong model
- Chạy `npm run dev` test thủ công các flow chính

---

## Risk Areas

| Risk | Mô tả | Mitigation |
|------|--------|------------|
| **Circular imports** | `bidding.service.js` import `product.model.js` vốn cũng được import bởi `bidding.controller.js` | Đảm bảo dependency graph 1 chiều: controller → service → model. Không bao giờ model import service |
| **Multer config** | `upload` (multer instance) hiện khai báo trong `product.route.js`, dùng bởi order routes | Di chuyển multer config sang file riêng hoặc `order.route.js` (nơi duy nhất dùng upload) |
| **`prepareProductList` helper** | Hàm private dùng bởi `listByCategory` và `search` | Di chuyển vào `product.controller.js` (là private helper của controller) |
| **Transaction sharing** | `placeBid` dùng `db.transaction()` trực tiếp với `trx` object | Service nhận `trx` làm parameter, controller quản lý transaction boundary |
| **Session & request data** | Controllers cần `req.session`, `req.protocol`, `req.get('host')` cho email URL | Controller build URL rồi truyền vào service, service không phụ thuộc `req` |
| **Shared `db` import** | Nhiều route handler import `db` trực tiếp để chạy raw queries trong transaction | Controller/service tạm thời vẫn import `db`; refactor sâu hơn (abstract transaction) để sau |
| **Backwards-compatible URL** | Tất cả route URL phải giữ nguyên vì frontend/views đang reference | Mount tất cả route mới dưới cùng prefix `/products` |

---

## Ước tính dòng code sau refactor

| File | Trước | Sau |
|------|-------|-----|
| `product.route.js` | 1667 | ~30 |
| `bidding.route.js` | — | ~20 |
| `order.route.js` | — | ~30 |
| `comment.route.js` | — | ~15 |
| `product.controller.js` | — | ~250 |
| `bidding.controller.js` | — | ~400 |
| `comment.controller.js` | — | ~120 |
| `order.controller.js` | — | ~450 |
| `rating.controller.js` | — | ~90 |
| `bidding.service.js` | — | ~80 |
| `product.service.js` | — | ~80 |
| `product.model.js` | 759 | ~680 (bỏ ~80 dòng business logic, thêm findProductDetail) |

---

## Dependency Graph sau refactor

```
index.js
  ├── routes/product.route.js    → controllers/product.controller.js   → models/product.model.js
  ├── routes/bidding.route.js    → controllers/bidding.controller.js   → services/bidding.service.js   → models/*.model.js
  ├── routes/order.route.js      → controllers/order.controller.js     → models/order.model.js, invoice.model.js, ...
  ├── routes/comment.route.js    → controllers/comment.controller.js   → models/productComment.model.js
  └── routes/seller.route.js     → services/product.service.js         → models/product.model.js, order.model.js
```

Luồng 1 chiều: **route → controller → service → model → db**
- Route: chỉ khai báo endpoint + middleware
- Controller: parse request, gọi service/model, gửi response
- Service: business logic, coordination giữa nhiều models
- Model: pure data access (SQL queries)
