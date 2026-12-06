-- KITAB HUB — Schema v3 (idempotent; safe to run more than once)
-- Run in the kitab-hub Supabase project's SQL Editor, AFTER schema.sql and schema-v2.sql.
-- Adds online fine payment with screenshot verification:
--   member pays a dummy online account (JazzCash / Easypaisa / Bank Transfer),
--   submits the payment screenshot, and the librarian verifies or rejects it
--   before the fine is marked paid.

-- ============ 1) fine_payments: verification fields ============
alter table public.fine_payments add column if not exists member_email text;
alter table public.fine_payments add column if not exists book_title text;
alter table public.fine_payments add column if not exists sender_name text;
alter table public.fine_payments add column if not exists transaction_ref text;
alter table public.fine_payments add column if not exists screenshot_url text;
alter table public.fine_payments add column if not exists verification_status text not null default 'verified';
alter table public.fine_payments add column if not exists rejection_reason text;

alter table public.fine_payments drop constraint if exists fine_payments_verification_status_check;
alter table public.fine_payments add constraint fine_payments_verification_status_check
  check (verification_status in ('pending_verification','verified','rejected'));

-- online methods used by the member payment form (cash/simulated rows from v2 stay valid)
alter table public.fine_payments drop constraint if exists fine_payments_method_check;
-- (method stays free text: 'jazzcash', 'easypaisa', 'bank', 'cash', 'simulated')

-- ============ 2) fines / transactions: verification_pending status ============
alter table public.fines drop constraint if exists fines_status_check;
alter table public.fines add constraint fines_status_check
  check (status in ('pending','partially_paid','paid','waived','unpaid','verification_pending'));

alter table public.transactions drop constraint if exists transactions_fine_status_check;
alter table public.transactions add constraint transactions_fine_status_check
  check (fine_status in ('none','pending','paid','waived','verification_pending'));

-- ============ 3) Optional screenshot storage bucket ============
-- The web app currently keeps the submitted screenshot with the payment record
-- (screenshot_url). To store screenshots as files instead, create a bucket:
--   insert into storage.buckets (id, name, public) values ('fine-screenshots','fine-screenshots', true)
--   on conflict (id) do nothing;
-- and save the uploaded file path in fine_payments.screenshot_url.

-- ============ 4) Demo fines for the student account (history + verification demo) ============
-- Four extra returned-late transactions with fines in different states, so the
-- member fine history and the payment verification flow can be demonstrated:
-- Clean Code Rs 80 pending, Atomic Habits Rs 60 partially paid (Rs 30 cash),
-- 1984 Rs 40 paid, Sapiens Rs 100 pending (a sample screenshot payment is
-- seeded by the app itself for the verification demo).
insert into public.transactions (member_email, member_name, book_id, book_title, issue_date, due_date, return_date, status, fine_amount, fine_status)
select 'student@kitabhub.com','Demo Student', b.id, b.title, current_date - 32, current_date - 18, current_date - 14, 'returned', 80, 'pending'
from public.books b where b.title = 'Clean Code'
  and not exists (select 1 from public.transactions t where t.member_email = 'student@kitabhub.com' and t.book_title = 'Clean Code' and t.fine_amount = 80);
insert into public.transactions (member_email, member_name, book_id, book_title, issue_date, due_date, return_date, status, fine_amount, fine_status)
select 'student@kitabhub.com','Demo Student', b.id, b.title, current_date - 40, current_date - 26, current_date - 23, 'returned', 60, 'pending'
from public.books b where b.title = 'Atomic Habits'
  and not exists (select 1 from public.transactions t where t.member_email = 'student@kitabhub.com' and t.book_title = 'Atomic Habits' and t.fine_amount = 60);
insert into public.transactions (member_email, member_name, book_id, book_title, issue_date, due_date, return_date, status, fine_amount, fine_status)
select 'student@kitabhub.com','Demo Student', b.id, b.title, current_date - 50, current_date - 36, current_date - 34, 'returned', 40, 'paid'
from public.books b where b.title = '1984'
  and not exists (select 1 from public.transactions t where t.member_email = 'student@kitabhub.com' and t.book_title = '1984' and t.fine_amount = 40);
insert into public.transactions (member_email, member_name, book_id, book_title, issue_date, due_date, return_date, status, fine_amount, fine_status)
select 'student@kitabhub.com','Demo Student', b.id, b.title, current_date - 24, current_date - 10, current_date - 5, 'returned', 100, 'pending'
from public.books b where b.title = 'Sapiens: A Brief History of Humankind'
  and not exists (select 1 from public.transactions t where t.member_email = 'student@kitabhub.com' and t.book_title = 'Sapiens: A Brief History of Humankind' and t.fine_amount = 100);
insert into public.fines (transaction_id, member_email, book_title, days_late, amount, paid_amount, status)
select t.id, t.member_email, t.book_title, 4, 80, 0, 'pending' from public.transactions t
where t.member_email = 'student@kitabhub.com' and t.book_title = 'Clean Code' and t.fine_amount = 80
  and not exists (select 1 from public.fines f where f.transaction_id = t.id);
insert into public.fines (transaction_id, member_email, book_title, days_late, amount, paid_amount, status)
select t.id, t.member_email, t.book_title, 3, 60, 30, 'partially_paid' from public.transactions t
where t.member_email = 'student@kitabhub.com' and t.book_title = 'Atomic Habits' and t.fine_amount = 60
  and not exists (select 1 from public.fines f where f.transaction_id = t.id);
insert into public.fines (transaction_id, member_email, book_title, days_late, amount, paid_amount, status)
select t.id, t.member_email, t.book_title, 2, 40, 40, 'paid' from public.transactions t
where t.member_email = 'student@kitabhub.com' and t.book_title = '1984' and t.fine_amount = 40
  and not exists (select 1 from public.fines f where f.transaction_id = t.id);
insert into public.fines (transaction_id, member_email, book_title, days_late, amount, paid_amount, status)
select t.id, t.member_email, t.book_title, 5, 100, 0, 'pending' from public.transactions t
where t.member_email = 'student@kitabhub.com' and t.book_title = 'Sapiens: A Brief History of Humankind' and t.fine_amount = 100
  and not exists (select 1 from public.fines f where f.transaction_id = t.id);

-- ============ 5) Grants (demo project: RLS off, anon/authenticated access) ============
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
