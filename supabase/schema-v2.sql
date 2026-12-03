-- KITAB HUB — Schema v2 (idempotent; safe to run more than once)
-- Run in the kitab-hub Supabase project's SQL Editor, AFTER schema.sql.
-- Extends the v1 tables, adds copies/transactions/settings/logging, seeds 22 books.

-- ============ 1) Extend existing tables ============
alter table public.books add column if not exists publisher text;
alter table public.books add column if not exists description text;
alter table public.books add column if not exists shelf_location text;

alter table public.profiles add column if not exists registration_no text;
alter table public.profiles add column if not exists department text;
alter table public.profiles add column if not exists member_type text default 'Student';
alter table public.profiles add column if not exists status text default 'active';

-- requests: allow the 'cancelled' status used by the member area
alter table public.requests drop constraint if exists requests_status_check;
alter table public.requests add constraint requests_status_check
  check (status in ('pending','notified','fulfilled','cancelled'));

-- ============ 2) New tables ============
create table if not exists public.authors (
  id bigint generated always as identity primary key,
  name text unique not null, bio text, created_at timestamptz default now()
);
create table if not exists public.categories (
  id bigint generated always as identity primary key,
  name text unique not null, description text, created_at timestamptz default now()
);
create table if not exists public.book_copies (
  id bigint generated always as identity primary key,
  book_id bigint references public.books(id) on delete cascade,
  copy_code text unique not null,
  status text not null default 'available' check (status in ('available','issued','maintenance')),
  created_at timestamptz default now()
);
create table if not exists public.transactions (
  id bigint generated always as identity primary key,
  member_email text not null, member_name text,
  book_id bigint references public.books(id) on delete set null,
  book_title text not null,                 -- snapshot: history survives book deletion
  copy_id bigint references public.book_copies(id) on delete set null,
  issue_date date not null default current_date,
  due_date date not null,
  return_date date,
  status text not null default 'issued' check (status in ('issued','returned')),
  fine_amount int not null default 0,
  fine_status text not null default 'none' check (fine_status in ('none','pending','paid','waived')),
  created_at timestamptz default now()
);
create table if not exists public.fine_payments (
  id bigint generated always as identity primary key,
  fine_id bigint references public.fines(id) on delete set null,
  amount int not null, method text not null default 'cash',
  created_at timestamptz default now()
);
-- fines: v2 statuses (pending / partially_paid / paid / waived) + link to transaction
alter table public.fines add column if not exists transaction_id bigint;
alter table public.fines add column if not exists paid_amount int not null default 0;
alter table public.fines drop constraint if exists fines_status_check;
alter table public.fines add constraint fines_status_check
  check (status in ('pending','partially_paid','paid','waived','unpaid'));
update public.fines set status = 'pending' where status = 'unpaid';

create table if not exists public.email_logs (
  id bigint generated always as identity primary key,
  recipient text, subject text, body text,
  status text not null default 'logged',   -- development mode: logged, never faked as sent
  created_at timestamptz default now()
);
create table if not exists public.library_settings (
  key text primary key, value text not null
);
create table if not exists public.activity_logs (
  id bigint generated always as identity primary key,
  actor_email text, action text not null, created_at timestamptz default now()
);

-- ============ 3) Settings seed ============
insert into public.library_settings (key, value) values
  ('fine_per_day','20'), ('loan_days','14'), ('max_books_per_member','3')
on conflict (key) do nothing;

-- ============ 4) Expand the catalog to 22 books ============
insert into public.books (title, author, category, isbn, publisher, year, copies_total, copies_available, shelf_location, times_borrowed) values
 ('The Great Gatsby','F. Scott Fitzgerald','Fiction','9780743273565','Scribner',2004,4,4,'A-03',138),
 ('To Kill a Mockingbird','Harper Lee','Fiction','9780061120084','Harper Perennial',2006,5,3,'A-04',167),
 ('Pride and Prejudice','Jane Austen','Classic','9780141439518','Penguin Classics',2002,4,4,'L-01',119),
 ('1984','George Orwell','Fiction','9780451524935','Signet Classics',1950,6,5,'A-05',204),
 ('Thinking, Fast and Slow','Daniel Kahneman','Psychology','9780374533557','Farrar, Straus and Giroux',2013,4,2,'P-01',156),
 ('The Design of Everyday Things','Don Norman','Design','9780465050659','Basic Books',2013,3,3,'D-01',98),
 ('Computer Networking: A Top-Down Approach','James Kurose','Computer Science','9780133594140','Pearson',2016,5,4,'C-06',87),
 ('Artificial Intelligence: A Modern Approach','Stuart Russell','Computer Science','9780134610993','Pearson',2020,4,3,'C-07',93),
 ('Principles of Economics','N. Gregory Mankiw','Economics','9780357038314','Cengage',2020,5,5,'E-02',76),
 ('Human Anatomy & Physiology','Elaine N. Marieb','Science','9780134580995','Pearson',2018,3,2,'N-02',64)
on conflict do nothing;

-- Fill v2 fields for the original 12 books
update public.books set publisher='Viking', shelf_location='A-01' where title='The Midnight Library' and publisher is null;
update public.books set publisher='Avery', shelf_location='S-02' where title='Atomic Habits' and publisher is null;
update public.books set publisher='Ballantine Books', shelf_location='F-04' where title='Project Hail Mary' and publisher is null;
update public.books set publisher='MIT Press', shelf_location='C-01' where title='Introduction to Algorithms' and publisher is null;
update public.books set publisher='Prentice Hall', shelf_location='C-02' where title='Clean Code' and publisher is null;
update public.books set publisher='HarperOne', shelf_location='A-02' where title='The Alchemist' and publisher is null;
update public.books set publisher='Harper', shelf_location='H-01' where title like 'Sapiens%' and publisher is null;
update public.books set publisher='McGraw-Hill', shelf_location='C-03' where title='Database System Concepts' and publisher is null;
update public.books set publisher='Wiley', shelf_location='C-04' where title='Operating System Concepts' and publisher is null;
update public.books set publisher='Harriman House', shelf_location='E-01' where title='The Psychology of Money' and publisher is null;
update public.books set publisher='Bantam', shelf_location='N-01' where title='A Brief History of Time' and publisher is null;
update public.books set publisher='Pearson', shelf_location='C-05' where title='Software Engineering' and publisher is null;

-- ============ 5) Authors & categories from the catalog ============
insert into public.categories (name) select distinct category from public.books on conflict do nothing;
insert into public.authors (name) select distinct author from public.books on conflict do nothing;

-- ============ 6) Physical copies (one row per copy, status from availability) ============
insert into public.book_copies (book_id, copy_code, status)
select b.id, 'KH-' || b.id || '-' || lpad(g.n::text, 2, '0'),
       case when g.n <= b.copies_available then 'available' else 'issued' end
from public.books b
cross join lateral generate_series(1, b.copies_total) as g(n)
on conflict (copy_code) do nothing;

-- ============ 7) Sample transactions / fines / requests ============
insert into public.transactions (member_email, member_name, book_id, book_title, copy_id, issue_date, due_date, status, fine_amount, fine_status)
select 'student@kitabhub.com','Demo Student', b.id, b.title,
       (select id from public.book_copies where book_id = b.id and status = 'issued' limit 1),
       current_date - 20, current_date - 6, 'issued', 120, 'pending'
from public.books b where b.title = 'The Alchemist'
  and not exists (select 1 from public.transactions t where t.member_email = 'student@kitabhub.com' and t.book_title = 'The Alchemist');

insert into public.transactions (member_email, member_name, book_id, book_title, copy_id, issue_date, due_date, status, fine_amount, fine_status)
select 'student@kitabhub.com','Demo Student', b.id, b.title,
       (select id from public.book_copies where book_id = b.id and status = 'issued' limit 1),
       current_date - 9, current_date + 5, 'issued', 0, 'none'
from public.books b where b.title = 'The Midnight Library'
  and not exists (select 1 from public.transactions t where t.member_email = 'student@kitabhub.com' and t.book_title = 'The Midnight Library');

insert into public.transactions (member_email, member_name, book_id, book_title, issue_date, due_date, return_date, status, fine_amount, fine_status)
select 'staff@kitabhub.com','Demo Staff', b.id, b.title,
       current_date - 30, current_date - 16, current_date - 14, 'returned', 40, 'paid'
from public.books b where b.title = 'Introduction to Algorithms'
  and not exists (select 1 from public.transactions t where t.member_email = 'staff@kitabhub.com' and t.book_title = 'Introduction to Algorithms');

insert into public.fines (transaction_id, member_email, book_title, days_late, amount, paid_amount, status)
select t.id, t.member_email, t.book_title, 6, 120, 0, 'pending'
from public.transactions t
where t.member_email = 'student@kitabhub.com' and t.book_title = 'The Alchemist' and t.fine_amount = 120
  and not exists (select 1 from public.fines f where f.transaction_id = t.id);

insert into public.requests (member_email, book_title, status)
select 'student@kitabhub.com','The Alchemist','pending'
where not exists (select 1 from public.requests where member_email = 'student@kitabhub.com' and book_title = 'The Alchemist');

-- ============ 8) Grants (demo project: RLS off, anon/authenticated access) ============
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated;
