-- Finance Tracker — initial schema
-- Run this in the Supabase SQL editor or via supabase db push

create table if not exists accounts (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  bank_name    text,
  iban         text unique,
  bic          text,
  currency     text not null default 'EUR',
  account_type text,
  created_at   timestamptz default now()
);

create table if not exists import_batches (
  id               uuid primary key default gen_random_uuid(),
  account_id       uuid references accounts(id) on delete cascade,
  filename         text not null,
  file_url         text,
  statement_number text,
  statement_from   date,
  statement_to     date,
  opening_balance  numeric(15,2),
  closing_balance  numeric(15,2),
  imported_at      timestamptz default now(),
  status           text default 'pending',
  error_message    text,
  parse_metadata   jsonb
);

create table if not exists merchants (
  id             uuid primary key default gen_random_uuid(),
  canonical_name text not null unique,
  display_name   text,
  created_at     timestamptz default now()
);

create table if not exists merchant_aliases (
  id          uuid primary key default gen_random_uuid(),
  merchant_id uuid references merchants(id) on delete cascade,
  pattern     text not null unique,
  match_type  text default 'contains',
  created_at  timestamptz default now()
);

create table if not exists categories (
  id        uuid primary key default gen_random_uuid(),
  name      text not null unique,
  parent_id uuid references categories(id),
  color     text,
  icon      text
);

create table if not exists merchant_categories (
  merchant_id uuid references merchants(id) on delete cascade,
  category_id uuid references categories(id) on delete cascade,
  primary key (merchant_id, category_id)
);

create table if not exists transactions (
  id                   uuid primary key default gen_random_uuid(),
  account_id           uuid references accounts(id) on delete cascade,
  import_batch_id      uuid references import_batches(id),

  date                 date not null,
  value_date           date,

  sequence_number      text,
  transaction_type_raw text,
  description_raw      text not null,
  description_clean    text,
  communication        text,
  bank_reference       text unique,

  amount               numeric(15,2) not null,
  currency             text not null default 'EUR',

  payment_method       text,
  card_number_masked   text,

  counterparty_iban    text,
  counterparty_bic     text,
  counterparty_name    text,
  counterparty_address text,

  transaction_type     text,
  merchant_id          uuid references merchants(id),
  is_transfer          boolean default false,
  transfer_pair_id     uuid,

  metadata             jsonb,
  created_at           timestamptz default now()
);

create table if not exists transaction_categories (
  transaction_id uuid references transactions(id) on delete cascade,
  category_id    uuid references categories(id) on delete cascade,
  is_auto        boolean default false,
  confidence     float,
  primary key (transaction_id, category_id)
);

-- Seed default categories (idempotent)
insert into categories (name, color, icon) values
  ('Groceries',     '#22c55e', '🛒'),
  ('Restaurant',    '#f97316', '🍽️'),
  ('Cafe & Drinks', '#fb923c', '☕'),
  ('Transport',     '#3b82f6', '🚗'),
  ('Shopping',      '#a855f7', '🛍️'),
  ('Subscriptions', '#8b5cf6', '📱'),
  ('Utilities',     '#64748b', '💡'),
  ('Entertainment', '#ec4899', '🎬'),
  ('Health',        '#ef4444', '🏥'),
  ('Transfers',     '#0ea5e9', '↔️'),
  ('Income',        '#16a34a', '💰'),
  ('Other',         '#6b7280', '📦')
on conflict (name) do nothing;
