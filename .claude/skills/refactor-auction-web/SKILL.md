---
name: refactor-auction-web
description: Guides a safe, staged structural refactoring of the Auction Web project based on violations documented in report.md. Covers splitting large route files, introducing a service layer, merging duplicated model functions, and extracting business logic. Always plans before coding; never breaks existing functionality. Use only for Group 3 (architectural) refactoring tasks.
argument-hint: Violation number(s) to refactor, e.g. "1,2" or "all". Defaults to all Group 3 violations.
user-invokable: true
---

# Skill Guide: Structural Refactoring — Auction Web Project

This skill handles **large-scale, architecture-level** refactoring for the Auction Web project. It operates in two distinct phases: **Plan** then **Implement**. Do not skip the planning phase.

> **Scope**: This skill is for Group 3 violations only (Violations 1, 2, 5, 12 from `report.md`). For small, self-contained fixes (utils, dead code, env vars), use direct prompts instead.

---

## Phase 1: Read and Plan (Always Do This First)

### Step 1.1 — Read the violation(s) from report.md

Read `report.md` at the project root. For any violation being refactored:
- Understand **what** is being changed and **why**
- Identify which files are involved (source and destination)
- Note the Proposed Improvement and Improved Code as a starting point — they are **illustrative**, not final

### Step 1.2 — Read the actual source files

Before writing any code, **read the actual source files** listed in the violation's Location field. Do not rely solely on the snippets in report.md. Key things to verify:
- Exact function signatures and exports
- All places the function/module is imported or called (check routes, other models, and index.js)
- Whether the Improved Code in report.md is complete or just a skeleton

### Step 1.3 — Produce `refactor-plan.md`

Write a `refactor-plan.md` file at the project root with the following structure:

```markdown
# Refactor Plan — [Violation Number(s)]

## Files to Create
- [ ] `src/services/product.service.js` — product business logic
- [ ] `src/controllers/bidding.controller.js` — bidding route handlers
- ... (list every new file)

## Files to Modify
- [ ] `src/models/product.model.js` — remove cancelProduct business logic, expose findById, markCancelled
- [ ] `src/routes/product.route.js` — replace inline handlers with controller imports
- ... (list every file to change and what changes)

## Files to Delete
- (list any files that become empty/redundant after refactor)

## Implementation Order
1. Create service/utility files first (no dependents yet)
2. Modify model files to expose new functions
3. Update route files to use new imports
4. Update index.js or entry points last

## Risk Areas
- (list any tricky spots: circular imports, shared state, middleware order, etc.)
```

**Pause here and show the plan to the user before proceeding to Phase 2.**

---

## Phase 2: Implement (Step by Step)

Follow the implementation order from `refactor-plan.md`. For each step:

### Step 2.1 — Create new files first

When creating a new service, controller, or utility file:
- Export **only what is needed** by the callers identified in Step 1.2
- Do not add speculative functions (YAGNI)
- Use the same `import`/`export` style as the existing codebase (check `index.js` and models for ESM vs CommonJS)
- If the Improved Code in report.md is a skeleton, **complete it** based on the actual source logic

### Step 2.2 — Modify existing files

When modifying an existing file (e.g., `product.model.js`):
- Remove only the code being moved — do not refactor anything outside the violation's scope
- Keep all existing exports that other files depend on (add new ones alongside, remove old ones only after confirming no other callers)
- Verify imports at the top of the file are updated

### Step 2.3 — Update all callers

After creating or renaming an export, find **every file** that imports or calls the old version:
- Search the project for the old function/file name
- Update each caller's import path and function call
- Priority order: models → services → routes → index.js

### Step 2.4 — Safety checks (after each violation is done)

Before moving to the next violation, verify:
1. **No broken imports**: Every `import`/`require` in modified files points to a path that exists
2. **No missing exports**: Every function called from route handlers is exported from its new location
3. **Behavior unchanged**: The refactored code does the same thing as before — if logic is split across layers, the chain from route → service → model must produce the same result
4. **No orphaned code**: If a function was moved out of a file entirely, confirm nothing else in that file still referenced it

---

## Violation-Specific Notes

### Violation 1: Split `product.route.js` (1860 lines)

- **Target structure** to aim for:
  ```
  src/
  ├── controllers/
  │   ├── product.controller.js   ← GET handlers (list, search, detail)
  │   ├── bidding.controller.js   ← POST /bid, /buy-now
  │   ├── order.controller.js     ← /order/:id/submit-payment, confirm, ship, deliver
  │   ├── comment.controller.js   ← /comment
  │   └── rating.controller.js    ← /submit-rating, /seller-rating, /bidder-rating
  ├── routes/
  │   ├── product.route.js        ← GET routes only, thin
  │   ├── bidding.route.js        ← bidding routes
  │   ├── order.route.js          ← order lifecycle routes
  │   └── seller.route.js         ← (keep or merge as appropriate)
  ```
- Move business logic **out of** controllers into `src/services/` if a controller method exceeds ~30 lines
- Register new route files in `src/index.js`

### Violation 2: Service layer for `product.model.js`

- Functions to move to `src/services/product.service.js`: `cancelProduct` and any other function that touches more than one table or sends emails
- Functions to keep in `product.model.js`: pure DB queries that select/insert/update a single concern
- Do **not** rename the existing model exports yet — add service exports alongside, then update callers

### Violation 5: Merge `findByProductId*` into `findProductDetail()`

- Signature: `findProductDetail(productId, { userId, includeSellerEmail } = {})`
- Find all three callers in the codebase before removing old functions
- Keep old functions as thin wrappers calling `findProductDetail()` if removing them would break too many callers at once — migrate callers incrementally

### Violation 12: Extract `validateBidderEligibility()`

- Create `src/services/bidding.service.js`
- Read the actual `ratingPoint` and `hasReviews` query results from the route to understand the exact data shape passed in
- The `minRating` threshold should fall back to `0.8` if `systemSettings` is unavailable

---

## Notes

- **Do not refactor beyond the violation's scope** in one session. Resist the urge to "clean up" nearby code.
- **Do not modify view files** (`.hbs`) unless a route rename requires a redirect URL change.
- If a violation's Improved Code in report.md conflicts with the real source (e.g., different variable names or missing steps), the **real source takes priority** — adapt the improvement to fit.
- After all chosen violations are done, update `refactor-plan.md` to mark completed items.
