-- Central marketplace: one CraftFlow directory, not a site per business.

alter table businesses add column if not exists city text not null default '';
alter table businesses add column if not exists postal_code text not null default '';
alter table businesses add column if not exists languages text not null default '';
alter table businesses add column if not exists verified boolean not null default false;
alter table businesses add column if not exists featured boolean not null default false;
alter table businesses add column if not exists suspended boolean not null default false;
alter table businesses add column if not exists remote_assessment boolean not null default false;
alter table businesses add column if not exists latitude double precision;
alter table businesses add column if not exists longitude double precision;

create index if not exists businesses_directory_idx on businesses (published, suspended, category, created_at desc);
create index if not exists businesses_city_idx on businesses (city);

alter table profiles add column if not exists kind text not null default 'customer';
alter table profiles add column if not exists suspended boolean not null default false;

alter table customers add column if not exists user_id text;
create index if not exists customers_user_idx on customers (user_id);

alter table booking_messages add column if not exists attachment_data text;
alter table booking_messages add column if not exists read_at timestamptz;

alter table reviews add column if not exists reported boolean not null default false;
alter table reviews add column if not exists report_reason text;

alter table subscriptions drop constraint if exists subscriptions_plan_check;
alter table subscriptions add constraint subscriptions_plan_check
  check (plan in ('starter', 'free', 'professional', 'business'));

create table if not exists categories (
  id text primary key,
  sort_order integer not null,
  active boolean not null default true
);

insert into categories (id, sort_order) values
  ('electrician', 1),
  ('plumber', 2),
  ('tiler', 3),
  ('painter', 4),
  ('carpenter', 5),
  ('hvac', 6),
  ('roofer', 7),
  ('construction', 8),
  ('handyman', 9),
  ('cleaning', 10)
on conflict (id) do nothing;

create table if not exists slug_redirects (
  slug text primary key,
  business_id text not null references businesses (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists favorites (
  user_id text not null,
  business_id text not null references businesses (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, business_id)
);

create table if not exists platform_admins (
  user_id text primary key,
  created_at timestamptz not null default now()
);

update profiles set kind = 'partner'
where user_id in (select user_id from business_members);
