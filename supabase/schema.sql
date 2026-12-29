-- ============================================================================
-- VICTOR TECH SOLUTION — SUPABASE POSTGRESQL SCHEMA
-- Run this script in your Supabase project's SQL Editor.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. SUPPORT PAYMENTS (Paystack, Pesapal, and NOWPayments contributions)
-- Only server-side API endpoints (using SUPABASE_SERVICE_ROLE_KEY) may insert,
-- update, or read payment records. Public callers cannot read contributor PII.
-- ----------------------------------------------------------------------------
create table if not exists public.support_payments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique check (char_length(reference) between 6 and 120),
  contributor_name text check (contributor_name is null or char_length(contributor_name) <= 120),
  contributor_email text check (contributor_email is null or position('@' in contributor_email) > 1),
  message text check (message is null or char_length(message) <= 600),
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'KES' check (char_length(currency) = 3),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'success', 'failed', 'abandoned')),
  payment_provider text not null default 'paystack'
    check (payment_provider in ('paystack', 'nowpayments', 'pesapal')),
  external_payment_id text unique,
  crypto_currency text,
  channel text,
  paystack_transaction_id bigint unique,
  raw_event text,
  created_at timestamptz not null default now(),
  verified_at timestamptz
);

-- Safe migration helpers if upgrading an existing table:
alter table public.support_payments
  add column if not exists payment_provider text not null default 'paystack';
alter table public.support_payments
  add column if not exists external_payment_id text;
alter table public.support_payments
  add column if not exists crypto_currency text;
alter table public.support_payments
  drop constraint if exists support_payments_payment_provider_check;
alter table public.support_payments
  add constraint support_payments_payment_provider_check
  check (payment_provider in ('paystack', 'nowpayments', 'pesapal'));

create index if not exists idx_support_payments_status
  on public.support_payments (payment_status);
create index if not exists idx_support_payments_provider
  on public.support_payments (payment_provider);
create index if not exists idx_support_payments_created_at
  on public.support_payments (created_at desc);

-- ----------------------------------------------------------------------------
-- 2. CONTACT MESSAGES
-- Stored via server-side /api/contact using SUPABASE_SERVICE_ROLE_KEY.
-- View submissions directly in your Supabase Table Editor.
-- ----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  email text not null check (position('@' in email) > 1 and char_length(email) <= 254),
  subject text not null check (char_length(trim(subject)) between 2 and 160),
  message text not null check (char_length(trim(message)) between 10 and 4000),
  status text not null default 'new' check (status in ('new', 'read', 'replied', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_contact_messages_created_at
  on public.contact_messages (created_at desc);
create index if not exists idx_contact_messages_status
  on public.contact_messages (status);

-- ----------------------------------------------------------------------------
-- 3. PROJECTS (Optional Supabase-backed portfolio showcase)
-- Publicly readable when published; manage rows in your Supabase dashboard
-- or edit src/config/siteConfig.js directly.
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title text not null check (char_length(trim(title)) between 2 and 120),
  category text not null default 'Web Application',
  description text not null check (char_length(trim(description)) >= 10),
  long_description text,
  image_url text,
  technologies text[] not null default '{}',
  live_demo_url text,
  github_url text,
  featured boolean not null default false,
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_sort_order
  on public.projects (sort_order asc, created_at desc);

-- ----------------------------------------------------------------------------
-- UPDATED_AT TRIGGER
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_contact_messages_updated_at on public.contact_messages;
create trigger set_contact_messages_updated_at
  before update on public.contact_messages
  for each row execute function public.handle_updated_at();

drop trigger if exists set_projects_updated_at on public.projects;
create trigger set_projects_updated_at
  before update on public.projects
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.support_payments enable row level security;
alter table public.contact_messages enable row level security;
alter table public.projects enable row level security;

-- No public access to support_payments or contact_messages.
-- Server-side /api/* functions use SUPABASE_SERVICE_ROLE_KEY which bypasses RLS safely.

-- Public can read published projects only
drop policy if exists "Public can read published projects" on public.projects;
create policy "Public can read published projects"
  on public.projects for select
  using (is_published = true);

-- ----------------------------------------------------------------------------
-- OPTIONAL STARTER PROJECT SEED (Edit URLs after deploying)
-- ----------------------------------------------------------------------------
insert into public.projects (
  slug, title, category, description, technologies, live_demo_url, github_url, featured, sort_order
) values
  (
    'proxyhub',
    'ProxyHub',
    'Full-Stack Platform',
    'A proxy management platform where customers can explore proxy packages, place orders and manage purchased proxies.',
    array['React', 'JavaScript', 'Supabase', 'Paystack'],
    null,
    null,
    true,
    1
  ),
  (
    'payment-integration-platform',
    'Payment Integration Platform',
    'Fintech & APIs',
    'A payment-focused application demonstrating online payment integration and transaction management.',
    array['React', 'JavaScript', 'APIs', 'Paystack'],
    null,
    null,
    true,
    2
  ),
  (
    'business-website',
    'Business Website',
    'Frontend & Web',
    'A modern business website with responsive pages, contact forms and professional presentation.',
    array['HTML', 'CSS', 'JavaScript'],
    null,
    null,
    false,
    3
  ),
  (
    'database-management-system',
    'Database Management System',
    'Full-Stack Platform',
    'A web application demonstrating database operations, records management and CRUD functionality.',
    array['React', 'Node.js', 'Supabase', 'SQL'],
    null,
    null,
    true,
    4
  )
on conflict (slug) do nothing;
