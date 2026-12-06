# Kitab Hub — Library Management System

A complete, professional, responsive Library Management System for educational institutions: catalog and physical copies, members, issue/return circulation, automatic late fines, unavailable-book requests, notifications, and librarian reporting — with role-based access for **Members** and the **Librarian**.

**Design:** Deep Emerald Green / Dark Forest Green with a muted gold accent, white surfaces, Inter typography — a premium SaaS-style library interface. Fully responsive with working burger navigation on mobile for both the public site and the dashboards.

## Live architecture (this deployment)

- **Frontend:** static HTML5 / CSS3 / JavaScript (ES6+) in a modular structure (`js/common.js` shared layer, `js/public.js`, `js/member.js`, `js/admin.js`).
- **Database & Auth:** Supabase (PostgreSQL) — tables in `supabase/schema.sql` + `supabase/schema-v2.sql`; authentication via Supabase Auth with role metadata; book covers load from Open Library by ISBN.
- **Reference backend:** `backend/` contains a Node.js + Express skeleton (JWT auth, bcrypt, Nodemailer, MySQL pool) and `database/mysql-schema.sql` contains the full 16-table MySQL design, for the classic stack described in the project specification.

## Features

**Public:** landing page with live search, featured books, services, how-it-works, about, contact, full catalog (search by title/author/category/ISBN, filters, sorting, suggestions), book detail pages with copy-level availability.

**Members:** personal dashboard, currently borrowed books, full borrowing history, unavailable-book requests with availability notifications, fines with online payment and screenshot submission, notification centre, profile and account settings. Members cannot issue books or modify library records.

**Paying a fine online (dummy demo accounts):** on **My Fines**, the member opens *Pay Fine Online*, chooses JazzCash, Easypaisa or Bank Transfer (all dummy demo accounts — no real gateway), enters the amount, sender name and transaction ID, and attaches the payment screenshot by upload, drag-and-drop or paste (Ctrl+V). The fine moves to **Verification Pending** — it is not paid yet. On **Fine Management**, the librarian opens the screenshot, checks the amount, account and transaction ID, then **Verify & Mark Paid** (full or partial) or **Reject** with a reason; the member is notified either way and can resubmit after a rejection. Cash payments can still be recorded directly by the librarian.

**Librarian:** statistics dashboard with charts, book CRUD with physical-copy generation, copy management, categories and authors, member management (search, history, deactivate), issue desk (available-copy assignment, borrowing limit, deactivated-member block), returns with automatic fine calculation, transaction register, fine management (online payment verification queue with screenshots, cash payments, partial payments, waivers), request management, notification/email centre, live reports with CSV export, and library settings (fine rate, loan period, borrowing limit — all applied by the workflows).

**Email:** notifications are generated for registration, issue, due-date, overdue, fine, return and availability events. Without SMTP credentials the system runs in **development mode**: events are logged to `email_logs` and shown in the admin centre — delivery is never faked.

## Setup

1. Create a Supabase project and run `supabase/schema.sql`, then `supabase/schema-v2.sql`, then `supabase/schema-v3.sql` (online fine-payment verification), in the SQL Editor.
2. In Supabase Auth settings, enable sign-ups and (for instant demo logins) turn email confirmation off.
3. Put the project URL and anon key in `js/config.js`.
4. Serve the folder statically (e.g. `python3 -m http.server 8000`) or deploy to GitHub Pages.

For the reference backend: copy `.env.example` to `backend/.env`, load `database/mysql-schema.sql` into MySQL, then `cd backend && npm install && npm start`.

## Demo accounts (local demonstration only)

| Role | Email | Password |
|---|---|---|
| Librarian | librarian@kitabhub.com | Librarian@123 |
| Student member | student@kitabhub.com | Student@123 |
| Staff member | staff@kitabhub.com | Staff@123 |

These are demonstration credentials for academic use only — never use them in production.

## Documentation

- `docs/API.md` — REST API contract and business rules.
- `TESTING.md` — test cases for every major workflow.
- `.env.example` — environment variables for the reference backend (SMTP, JWT, database).
