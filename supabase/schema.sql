-- Вставить целиком в Supabase Dashboard → SQL Editor → Run

create table if not exists profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  expected_monthly_income numeric(12, 2),
  income_day int check (income_day between 1 and 31),
  created_at timestamptz not null default now()
);

create table if not exists categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  type text not null check (type in ('expense', 'income')),
  icon text not null default '💸',
  color text not null default '#6c7cff',
  is_essential boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  icon text not null default '🎯',
  target_amount numeric(12, 2) not null check (target_amount > 0),
  target_date date,
  created_at timestamptz not null default now()
);

create table if not exists credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  icon text not null default '💳',
  monthly_payment numeric(12, 2) not null check (monthly_payment > 0),
  payment_day int not null check (payment_day between 1 and 31),
  total_amount numeric(12, 2),
  category_id uuid references categories (id) on delete set null,
  settled_month text,
  created_at timestamptz not null default now()
);

create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('expense', 'income', 'saving', 'credit')),
  amount numeric(12, 2) not null check (amount > 0),
  category_id uuid references categories (id) on delete set null,
  goal_id uuid references goals (id) on delete set null,
  credit_id uuid references credits (id) on delete set null,
  note text,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_occurred_idx
  on transactions (user_id, occurred_at desc);

alter table profiles enable row level security;
alter table categories enable row level security;
alter table goals enable row level security;
alter table credits enable row level security;
alter table transactions enable row level security;

create policy "goals_select_own" on goals
  for select using (auth.uid() = user_id);
create policy "goals_insert_own" on goals
  for insert with check (auth.uid() = user_id);
create policy "goals_update_own" on goals
  for update using (auth.uid() = user_id);
create policy "goals_delete_own" on goals
  for delete using (auth.uid() = user_id);

create policy "credits_select_own" on credits
  for select using (auth.uid() = user_id);
create policy "credits_insert_own" on credits
  for insert with check (auth.uid() = user_id);
create policy "credits_update_own" on credits
  for update using (auth.uid() = user_id);
create policy "credits_delete_own" on credits
  for delete using (auth.uid() = user_id);

create policy "profiles_select_own" on profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on profiles
  for update using (auth.uid() = id);

create policy "categories_select_own" on categories
  for select using (auth.uid() = user_id);
create policy "categories_insert_own" on categories
  for insert with check (auth.uid() = user_id);
create policy "categories_update_own" on categories
  for update using (auth.uid() = user_id);
create policy "categories_delete_own" on categories
  for delete using (auth.uid() = user_id);

create policy "transactions_select_own" on transactions
  for select using (auth.uid() = user_id);
create policy "transactions_insert_own" on transactions
  for insert with check (auth.uid() = user_id);
create policy "transactions_update_own" on transactions
  for update using (auth.uid() = user_id);
create policy "transactions_delete_own" on transactions
  for delete using (auth.uid() = user_id);
