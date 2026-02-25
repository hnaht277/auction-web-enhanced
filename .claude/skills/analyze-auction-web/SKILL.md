---
name: analyze-auction-web
description: Analyzes the Auction Web project source code for violations of SOLID, KISS, DRY, and YAGNI principles. Generates a structured report.md file — does NOT modify source code. Use when the user asks to analyze or review the Auction Web codebase.
argument-hint: Path to the project directory (default: root of workspace). Example: /path/to/auction-web
user-invokable: true
---

# Skill Guide: Analyze Auction Web Source Code

Analyzes the Auction Web project (a Node.js/Express online auction platform with Handlebars views) for software design principle violations and produces a `report.md` file. **Do not modify source code** — only analyze and report.

> **Reference**: Before writing the report, read `.claude/skills/analyze-auction-web/examples.md` for concrete patterns of each violation type and the expected code illustration style.

---

## Step 1: Locate the Project

- If the user provides a path via argument, use it. Otherwise, default to the workspace root.
- The project structure is as follows (use this as the file map for analysis):

```
├── db/
│   ├── add-oauth-support.sql
│   ├── create-table.sql
│   ├── full-text-search.sql
│   ├── insert-data.sql
│   └── mask-name.sql
├── src/
│   ├── middlewares/
│   │   └── auth.mdw.js
│   ├── models/
│   │   ├── autoBidding.model.js
│   │   ├── biddingHistory.model.js
│   │   ├── category.model.js
│   │   ├── invoice.model.js
│   │   ├── order.model.js
│   │   ├── orderChat.model.js
│   │   ├── product.model.js
│   │   ├── productComment.model.js
│   │   ├── productDescriptionUpdate.model.js
│   │   ├── rejectedBidder.model.js
│   │   ├── review.model.js
│   │   ├── systemSetting.model.js
│   │   ├── upgradeRequest.model.js
│   │   ├── user.model.js
│   │   └── watchlist.model.js
│   ├── routes/
│   │   ├── admin/
│   │   │   ├── account.route.js
│   │   │   └── category.route.js
│   │   ├── account.route.js
│   │   ├── home.route.js
│   │   ├── product.route.js
│   │   └── seller.route.js
│   ├── scripts/
│   │   └── auctionEndNotifier.js
│   ├── utils/
│   │   ├── db.js
│   │   ├── mailer.js
│   │   └── passport.js
│   ├── views/          (Handlebars layouts, partials, vwAccount, vwAdmin, vwProduct, vwSeller)
│   ├── index.js
│   └── package.json
└── readme.txt
```

- **Priority order** for analysis: `models/` → `routes/` → `utils/` → `scripts/` → `middlewares/` → `db/` (SQL)
- **Skip**: images, uploads, CSS (unless obvious DRY violation), `package-lock.json`

---

## Step 2: Analyze for Principle Violations

Read each priority file and flag violations against the following principles:

| Principle | What to check |
|-----------|--------------|
| **S** – Single Responsibility | Does one file/function do more than one job? (e.g., model mixing DB query + business logic) |
| **O** – Open/Closed | Must existing code be modified to add a new feature? (vs. extending it) |
| **L** – Liskov Substitution | Does a derived module break the contract of its base? |
| **I** – Interface Segregation | Are objects forced to depend on methods they don't use? |
| **D** – Dependency Inversion | Are concrete modules directly instantiated instead of injected? |
| **KISS** | Is logic unnecessarily complex or over-engineered? |
| **DRY** | Is the same logic copy-pasted across multiple files? |
| **YAGNI** | Is there code for features that are not currently used? |

**For each violation, record:**
1. File path (relative to project root)
2. Line numbers (exact if readable; estimate if not, e.g., "~lines 45–60")
3. A short code snippet (3–5 lines) illustrating the issue
4. Which principle is violated and why
5. The impact on the codebase
6. A proposed improvement (pseudocode or plain description — no full rewrites)

**Scope**: Find **5–15 significant violations**. Prefer high-impact issues over trivial style nits.

---

## Step 3: Write report.md

Create `report.md` in the project root (or paste it in chat if file writing is unavailable). Use the structure below exactly.

````markdown
# Source Code Analysis Report — Auction Web Project

## Introduction

| Field | Value |
|-------|-------|
| Project | Auction Web (online auction platform, Node.js/Express) |
| Principles Checked | SOLID, KISS, DRY, YAGNI |
| Analysis Date | [Current date] |
| Violations Found | [Total count] |

---

## Violations

### Violation 1: [Principle(s)] — [Short Title]

- **Location**: `src/path/to/file.js`, lines [X–Y]
- **Problematic Code**:
  ```js
  // Paste the actual violating code from the file (5–12 lines)
  ```
- **Violated Principle**: [e.g., DRY / SRP / KISS]
- **Reason**: [Explain why this is a violation]
- **Impact**: [How it harms maintainability, testability, or scalability]
- **Proposed Improvement**: [Short plain-English description of the fix]
- **Improved Code**:
  ```js
  // Show how the code should look after the fix (5–15 lines)
  // Only illustrate the changed part — do NOT rewrite the whole file
  ```

---

### Violation 2: ...

[Repeat the block above for each violation]

---

## Conclusion

- **Summary**: [2–4 sentences summarizing key themes across violations]
- **Top Priority Fixes**: [List 2–3 most impactful improvements]
- **Expected Benefits**: Improved maintainability, easier testing, reduced duplicated effort.
````

---

## Notes

- This skill does **not** modify any source files. All output goes to `report.md` only.
- If the user asks follow-up questions about a specific violation, answer inline in chat without editing `report.md` unless asked.
- If a file cannot be read, note it in the report under "Limitations".
