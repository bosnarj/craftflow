create table if not exists inquiries (
  id text primary key,
  public_token text not null unique,
  category text not null,
  title text not null,
  description text not null,
  place_name text not null,
  latitude double precision not null,
  longitude double precision not null,
  radius_km integer not null,
  when_text text not null default '',
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  email_norm text not null,
  user_id text,
  status text not null default 'open' check (status in ('open', 'chosen', 'closed')),
  created_at timestamptz not null default now()
);

create index if not exists inquiries_email_idx on inquiries (email_norm, created_at desc);

create table if not exists inquiry_photos (
  id text primary key,
  inquiry_id text not null references inquiries (id) on delete cascade,
  data_url text not null,
  created_at timestamptz not null default now()
);

create table if not exists inquiry_offers (
  id text primary key,
  inquiry_id text not null references inquiries (id) on delete cascade,
  business_id text not null references businesses (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'offered', 'passed', 'accepted', 'lost')),
  price_cents integer,
  message text not null default '',
  start_text text not null default '',
  booking_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (inquiry_id, business_id)
);

create index if not exists inquiry_offers_business_idx on inquiry_offers (business_id, status, created_at desc);
