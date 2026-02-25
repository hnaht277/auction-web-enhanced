# AI Skill – Auction Web Refactoring Assignment

## Context

This repository is used for a university assignment about evaluating and improving code quality using the following principles:

* SOLID
* KISS
* DRY
* YAGNI

The AI assistant must both:

1. Refactor the code when violations are found.
2. Document the changes in a report file.

---

# Mandatory Workflow

When a violation is detected, the AI must follow this order:

1. Identify the issue.
2. Refactor the code directly in the source file.
3. Record the change in `REPORT.md`.

Do not only suggest changes.
Apply the improvements to the codebase.

---

# Report File

All findings must be written into:

REPORT.md

If the file does not exist, create it.

Append new issues to the file.

---

# Report Format

Use this structure for every issue.

## Issue <number>

File
`path/to/file`

Location
Function name or line number

Principle Violated
SRP / OCP / LSP / ISP / DIP / KISS / DRY / YAGNI

Original Code

```js
// snippet before refactor
```

Problem Explanation

Explain why the code violates the principle.

Refactoring Applied

Describe what was changed.

Refactored Code

```js
// new implementation
```

Benefits

* improved maintainability
* clearer structure
* reduced duplication

---

# Refactoring Guidelines

Preferred architecture:

Routes
→ Controllers
→ Services
→ Models
→ Database

Rules:

Routes

* should only handle HTTP request/response.

Business logic

* move to services.

Database queries

* stay inside models or repositories.

Shared logic

* move to utils.

---

# What to Look For

The AI should scan these folders first:

src/routes
src/models
src/utils
src/middlewares

Common problems:

* Large functions
* Repeated logic
* Tight coupling
* Mixed responsibilities
* Unused modules

---

# DRY

If the same code appears multiple times:

Extract a shared function.

---

# KISS

Prefer:

small readable functions
simple control flow.

Avoid:

deep nested logic
large route handlers.

---

# YAGNI

Remove:

unused files
unused functions
unused configuration.

---

# Expected Behavior

For each detected issue:

1. Update the source code.
2. Add an entry to REPORT.md.
3. Keep the application functional.
4. Do not break existing features.

---

# Example

Issue found in:

src/routes/product.route.js

Actions:

1. Move business logic to `services/ProductService.js`
2. Simplify the route handler
3. Document the change in REPORT.md
