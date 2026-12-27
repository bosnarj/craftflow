alter table inquiries add column if not exists details text not null default '';

create table if not exists inquiry_messages (
  id text primary key,
  offer_id text not null references inquiry_offers (id) on delete cascade,
  from_side text not null check (from_side in ('customer', 'business')),
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists inquiry_messages_offer_idx on inquiry_messages (offer_id, created_at);
