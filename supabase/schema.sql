-- KITAB HUB — Supabase schema (run in the kitab-hub project's SQL Editor)
create table if not exists public.profiles (
  id uuid primary key, full_name text not null, email text unique not null,
  role text not null default 'member' check (role in ('librarian','member')),
  phone text, created_at timestamptz default now()
);
create table if not exists public.books (
  id bigint generated always as identity primary key,
  title text not null, author text not null, category text not null,
  isbn text, year int, copies_total int not null default 1,
  copies_available int not null default 1, times_borrowed int not null default 0,
  created_at timestamptz default now()
);
create table if not exists public.loans (
  id bigint generated always as identity primary key,
  book_id bigint references public.books(id) on delete set null,
  book_title text not null, member_email text not null, member_name text,
  issue_date date not null default current_date,
  due_date date not null, return_date date,
  status text not null default 'issued' check (status in ('issued','returned')),
  fine_amount int not null default 0,
  created_at timestamptz default now()
);
create table if not exists public.fines (
  id bigint generated always as identity primary key,
  loan_id bigint, member_email text not null, book_title text,
  days_late int not null default 0, amount int not null default 0,
  status text not null default 'unpaid' check (status in ('unpaid','paid')),
  created_at timestamptz default now()
);
create table if not exists public.requests (
  id bigint generated always as identity primary key,
  member_email text not null, book_title text not null,
  status text not null default 'pending' check (status in ('pending','notified','fulfilled')),
  created_at timestamptz default now()
);
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_email text, message text not null, created_at timestamptz default now()
);
insert into public.books (title, author, category, isbn, year, copies_total, copies_available, times_borrowed) values
 ('The Midnight Library','Matt Haig','Fiction','9780525559474',2020,5,3,412),
 ('Atomic Habits','James Clear','Self-Help','9780735211292',2018,6,4,389),
 ('Project Hail Mary','Andy Weir','Sci-Fi','9780593135204',2021,4,2,356),
 ('Introduction to Algorithms','Thomas H. Cormen','Computer Science','9780262033848',2009,8,6,298),
 ('Clean Code','Robert C. Martin','Computer Science','9780132350884',2008,5,5,274),
 ('The Alchemist','Paulo Coelho','Fiction','9780061122415',1988,6,0,251),
 ('Sapiens: A Brief History of Humankind','Yuval Noah Harari','History','9780062316097',2011,4,3,233),
 ('Database System Concepts','Abraham Silberschatz','Computer Science','9780073523323',2010,6,6,198),
 ('Operating System Concepts','Abraham Silberschatz','Computer Science','9781118063330',2012,6,4,187),
 ('The Psychology of Money','Morgan Housel','Finance','9780857197689',2020,5,2,176),
 ('A Brief History of Time','Stephen Hawking','Science','9780553380163',1988,3,3,154),
 ('Software Engineering','Ian Sommerville','Computer Science','9780133943030',2015,7,5,141)
on conflict do nothing;
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to anon, authenticated;
