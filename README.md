# Kitab Hub — Library Management System

Peach/orange Athenaeum-style dashboard design (per Kashif's reference). Separate page per feature, navbar Login/Sign Up popup (Supabase Auth), librarian on a separate footer-linked page.

## Run
Open `index.html`, or `python3 -m http.server 8000`

## Pages
Dashboard (stats, peak-hours chart, popular books) · Catalog (search by title/author/category, availability) · Members (librarian CRUD) · Loans (issue/return, due dates, overdue) · Fines (Rs 20/day, mark paid) · Requests (unavailable-book requests + notifications) · Reports (summary + CSV export) · My Profile (update + borrowing history) · Librarian (separate login, book CRUD)

## Supabase
Project `kitab-hub` on Kashif's Supabase account. Run `supabase/schema.sql` in SQL Editor, paste Project URL + anon key into `js/config.js`. Auth: turn OFF email confirmation so signups log in instantly. Librarian account: librarian@kitabhub.com (role librarian).
