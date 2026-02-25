# Violation Examples — analyze-auction-web Skill

This file contains concrete, real-world examples of each principle violation and their improvements, **specific to the Auction Web project structure**. Claude should reference this file when writing the `report.md` to understand the expected depth of analysis and code illustration.

> **How to use**: For each violation found, follow the pattern shown in the matching example below — show the problematic code, explain it, then show an improved version with code.

---

## SRP (Single Responsibility Principle)

### Violation Pattern

A model file that handles DB queries **and** triggers business side effects (e.g., sending emails, updating unrelated tables).

```js
// src/models/product.model.js — BAD
exports.finalizeExpiredAuctions = async () => {
  const now = new Date();
  const expired = await knex('products').where('end_time', '<', now).where('status', 'active');

  for (const product of expired) {
    await knex('products').where('id', product.id).update({ status: 'closed' });
    await mailer.sendAuctionEndEmail(product.seller_email, product); // ← business logic in model
    await knex('invoices').insert({ product_id: product.id, ... });  // ← another responsibility
  }
  return expired;
};
```

### Improved Version

```js
// src/models/product.model.js — GOOD (data access only)
exports.getExpiredActiveProducts = async () => {
  return knex('products').where('end_time', '<', new Date()).where('status', 'active');
};

exports.closeProduct = async (id) => {
  return knex('products').where('id', id).update({ status: 'closed' });
};

// src/services/auction.service.js — GOOD (business logic lives here)
import * as productModel from '../models/product.model.js';
import mailer from '../utils/mailer.js';

exports.finalizeExpiredAuctions = async () => {
  const expired = await productModel.getExpiredActiveProducts();
  for (const product of expired) {
    await productModel.closeProduct(product.id);
    await mailer.sendAuctionEndEmail(product.seller_email, product);
  }
};
```

---

## DRY (Don't Repeat Yourself)

### Violation Pattern

The same auth guard or validation block copy-pasted across multiple route files.

```js
// src/routes/product.route.js — BAD
router.get('/create', (req, res) => {
  if (!req.session.authUser) return res.redirect('/account/login');
  // ... handler
});

// src/routes/seller.route.js — BAD (identical check repeated)
router.get('/dashboard', (req, res) => {
  if (!req.session.authUser) return res.redirect('/account/login');
  // ... handler
});
```

### Improved Version

```js
// src/middlewares/auth.mdw.js — GOOD (single source of truth)
export const requireLogin = (req, res, next) => {
  if (!req.session.authUser) return res.redirect('/account/login');
  next();
};

// src/routes/product.route.js — GOOD
import { requireLogin } from '../middlewares/auth.mdw.js';
router.use(requireLogin); // applies to all routes in this file
router.get('/create', (req, res) => { /* ... */ });

// src/routes/seller.route.js — GOOD
import { requireLogin } from '../middlewares/auth.mdw.js';
router.use(requireLogin);
router.get('/dashboard', (req, res) => { /* ... */ });
```

---

## DIP (Dependency Inversion Principle)

### Violation Pattern

A model or utility directly imports and instantiates a concrete dependency (e.g., hardcoded DB config).

```js
// src/utils/db.js — BAD
import knex from 'knex';
const db = knex({
  client: 'mysql2',
  connection: {
    host: '127.0.0.1',     // ← hardcoded concrete values
    user: 'root',
    password: 'secret',
    database: 'auction_db',
  },
});
export default db;

// src/models/user.model.js — BAD (directly imports concrete instance)
import db from '../utils/db.js';
exports.findById = (id) => db('users').where({ id }).first();
```

### Improved Version

```js
// src/utils/db.js — GOOD (reads from config/env, not hardcoded)
import knex from 'knex';
import config from '../config/database.js'; // or use process.env
const db = knex({ client: 'mysql2', connection: config });
export default db;

// src/models/user.model.js — GOOD (accepts db as parameter for testability)
exports.findById = (db, id) => db('users').where({ id }).first();

// Or use a factory pattern:
export const createUserModel = (db) => ({
  findById: (id) => db('users').where({ id }).first(),
});
```

---

## KISS (Keep It Simple, Stupid)

### Violation Pattern

Overly complex conditional chains or nested callbacks when a simpler approach exists.

```js
// src/scripts/auctionEndNotifier.js — BAD
const checkAndNotify = async () => {
  const products = await getProducts();
  if (products) {
    if (products.length > 0) {
      for (let i = 0; i < products.length; i++) {
        if (products[i].end_time) {
          if (new Date(products[i].end_time) < new Date()) {
            if (products[i].status !== 'notified') {
              await notify(products[i]);
              await markNotified(products[i].id);
            }
          }
        }
      }
    }
  }
};
```

### Improved Version

```js
// src/scripts/auctionEndNotifier.js — GOOD
const checkAndNotify = async () => {
  const products = await getProducts();
  const expired = products.filter(
    p => p.end_time && new Date(p.end_time) < new Date() && p.status !== 'notified'
  );
  await Promise.all(expired.map(async p => {
    await notify(p);
    await markNotified(p.id);
  }));
};
```

---

## YAGNI (You Ain't Gonna Need It)

### Violation Pattern

Code written for hypothetical future features that are never actually used.

```js
// src/models/user.model.js — BAD
exports.findByIdWithFullDetails = async (id) => {
  // Returns every field including ones not yet used in any view
  return knex('users')
    .leftJoin('user_preferences', ...)   // preferences table doesn't exist yet
    .leftJoin('user_analytics', ...)     // analytics feature not implemented
    .select('users.*', 'user_preferences.*', 'user_analytics.*')
    .where('users.id', id)
    .first();
};
```

### Improved Version

```js
// src/models/user.model.js — GOOD (only what's needed now)
exports.findById = async (id) => {
  return knex('users').where({ id }).first();
};
// Add joins only when the feature is actually built and the tables exist
```

---

## OCP (Open/Closed Principle)

### Violation Pattern

A function that must be modified every time a new category/type is added.

```js
// src/routes/admin/category.route.js — BAD
function getCategoryHandler(type) {
  if (type === 'electronics') return handleElectronics();
  if (type === 'fashion') return handleFashion();
  if (type === 'furniture') return handleFurniture();
  // Must add another `if` for every new category
}
```

### Improved Version

```js
// GOOD — register handlers in a map; adding a new type needs no modification here
const handlers = {
  electronics: handleElectronics,
  fashion: handleFashion,
  furniture: handleFurniture,
};

function getCategoryHandler(type) {
  const handler = handlers[type];
  if (!handler) throw new Error(`Unknown category type: ${type}`);
  return handler();
}
```

---

## Notes for Report Writing

- Always include the **actual problematic code** from the file (copy the real lines).
- Always include an **improved code example** — even a short pseudocode snippet is better than a text-only description.
- Keep snippets focused: 5–15 lines max per snippet.
- Do **not** rewrite the whole file — only illustrate the specific change needed.
