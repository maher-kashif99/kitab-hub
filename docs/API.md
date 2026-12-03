# Kitab Hub — API Documentation

The live academic deployment uses **Supabase** (PostgreSQL + Supabase Auth) directly from the static frontend; the reference **Node.js/Express + MySQL** backend in `backend/` exposes the same contract under `/api`.

## Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a member (bcrypt-hashed password). Duplicate email → `409`. |
| POST | `/api/auth/login` | Returns a JWT (12h) and the user profile with role. |
| POST | `/api/auth/forgot-password` | Sends a secure reset link (logged in development mode). |
| POST | `/api/auth/reset-password` | Sets a new password from a valid reset token. |

All other endpoints require `Authorization: Bearer <JWT>`. Librarian endpoints additionally require role `librarian`.

## Books & Copies

| Method | Endpoint | Role | Description |
|---|---|---|---|
| GET | `/api/books?q=&category=&author=&availability=&sort=` | public | Search/filter the catalog. |
| GET | `/api/books/:id` | public | Book details incl. copy availability. |
| POST | `/api/books` | librarian | Create a book; physical copies are generated from `copies_total`. |
| PUT | `/api/books/:id` | librarian | Update a book record. |
| DELETE | `/api/books/:id` | librarian | Delete a book; transaction history is preserved (snapshot title). |
| GET | `/api/books/:id/copies` | librarian | List physical copies and statuses. |
| PATCH | `/api/books/copies/:copyId/status` | librarian | Set a copy to `available` / `maintenance` (never while issued). |

## Members

| Method | Endpoint | Role | Description |
|---|---|---|---|
| GET | `/api/members?q=` | librarian | List/search members with active loans and fines due. |
| POST | `/api/members` | librarian | Create a member record. |
| PUT | `/api/members/:id` | member (self) / librarian | Update profile details. |
| PATCH | `/api/members/:id/status` | librarian | Activate / deactivate. Deactivated members cannot borrow. |

## Circulation

| Method | Endpoint | Role | Description |
|---|---|---|---|
| POST | `/api/transactions/issue` | librarian | Issue an **available** copy. Enforces the borrowing limit and member status; computes the due date from `loan_days`. |
| POST | `/api/transactions/:id/return` | librarian | Return a copy once. Computes overdue days and fine at `fine_per_day`; frees the copy; notifies pending requesters in request order. |
| GET | `/api/transactions?status=&q=` | librarian (all) / member (own) | Borrowing history with filters. |

## Fines

| Method | Endpoint | Role | Description |
|---|---|---|---|
| GET | `/api/fines` | librarian (all) / member (own) | Fine records with statuses `pending`, `partially_paid`, `paid`, `waived`. |
| POST | `/api/fines/:id/payments` | librarian / member (simulated) | Record a payment (`cash` or `simulated`); partial payments are supported. |
| PATCH | `/api/fines/:id/waive` | librarian | Waive a fine. |

## Requests, Notifications, Reports, Settings

| Method | Endpoint | Role | Description |
|---|---|---|---|
| POST | `/api/requests` | member | Request an unavailable book (one pending request per member per book). |
| GET | `/api/requests` | librarian (all) / member (own) | Request list with statuses `pending`, `notified`, `fulfilled`, `cancelled`. |
| GET | `/api/notifications` | member/librarian | In-app notifications and the email log (development mode shows status `logged`). |
| GET | `/api/reports/summary?from=&to=` | librarian | Totals computed from live records; CSV export at `/api/reports/transactions.csv`. |
| GET/PUT | `/api/settings` | librarian | `fine_per_day`, `loan_days`, `max_books_per_member`. |

## Business rules enforced by the API

- Members can never issue books or edit catalog/member/transaction records.
- A copy with an active transaction cannot be issued again; a transaction cannot be returned twice.
- Fines always use the configured `fine_per_day` at return time.
- Email failures never block issue/return operations; undelivered mail is logged.
