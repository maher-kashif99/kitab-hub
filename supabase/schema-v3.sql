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

-- ============ 4) Grants (demo project: RLS off, anon/authenticated access) ============
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
