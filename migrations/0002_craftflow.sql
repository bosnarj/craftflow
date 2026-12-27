-- CraftFlow multi-tenant schema. Authorization is enforced in server functions
-- (the app connects as the database owner, so policies here would not be the
-- security boundary). Every tenant table carries business_id.

create table if not exists profiles (
  user_id text primary key,
  full_name text,
  phone text,
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists businesses (
  id text primary key,
  owner_user_id text not null,
  slug text not null unique,
  name text not null,
  headline text not null default '',
  description text not null default '',
  category text not null default 'handyman',
  phone text,
  email text,
  address text,
  address_public boolean not null default false,
  website text,
  instagram text,
  facebook text,
  whatsapp text,
  logo_data text,
  cover_data text,
  accent text not null default '#0e5bd7',
  years_experience integer,
  qualifications text,
  currency text not null default 'EUR',
  service_area_label text,
  travel_radius_km integer,
  timezone text not null default 'Europe/Berlin',
  published boolean not null default false,
  onboarding_step integer not null default 1,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists businesses_owner_idx on businesses (owner_user_id);

create table if not exists business_members (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  user_id text not null,
  role text not null check (role in ('owner', 'admin', 'employee')),
  created_at timestamptz not null default now(),
  unique (business_id, user_id)
);

create index if not exists business_members_user_idx on business_members (user_id);

create table if not exists employees (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  user_id text,
  name text not null,
  email text not null,
  role text not null check (role in ('owner', 'admin', 'employee')),
  color text not null default '#0e5bd7',
  active boolean not null default true,
  invite_token text unique,
  invite_status text not null default 'active' check (invite_status in ('pending', 'active', 'revoked')),
  created_at timestamptz not null default now(),
  unique (business_id, email)
);

create index if not exists employees_business_idx on employees (business_id);

create table if not exists business_settings (
  business_id text primary key references businesses (id) on delete cascade,
  notify_new_request boolean not null default true,
  notify_media boolean not null default true,
  notify_customer_update boolean not null default true,
  notify_inspection boolean not null default true,
  notify_cancellation boolean not null default true,
  customer_emails boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists business_services (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  name text not null,
  description text not null default '',
  price_cents integer,
  duration_min integer not null default 60,
  image_data text,
  instant_booking boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists business_services_business_idx on business_services (business_id, sort_order);

create table if not exists business_hours (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  weekday integer not null check (weekday between 0 and 6),
  open_time text not null default '08:00',
  close_time text not null default '17:00',
  closed boolean not null default false,
  unique (business_id, weekday)
);

create table if not exists service_areas (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  label text not null,
  radius_km integer,
  created_at timestamptz not null default now()
);

create index if not exists service_areas_business_idx on service_areas (business_id);

create table if not exists portfolio_projects (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  title text not null,
  description text not null default '',
  category text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists portfolio_projects_business_idx on portfolio_projects (business_id);

create table if not exists portfolio_images (
  id text primary key,
  project_id text not null references portfolio_projects (id) on delete cascade,
  business_id text not null references businesses (id) on delete cascade,
  data_url text not null,
  caption text not null default '',
  kind text not null default 'photo' check (kind in ('photo', 'before', 'after')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists portfolio_images_project_idx on portfolio_images (project_id, sort_order);

create table if not exists customers (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  name text not null,
  email text,
  phone text,
  email_norm text,
  phone_norm text,
  street text,
  city text,
  postal_code text,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists customers_business_idx on customers (business_id);
create index if not exists customers_email_idx on customers (business_id, email_norm);
create index if not exists customers_phone_idx on customers (business_id, phone_norm);

create table if not exists bookings (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  customer_id text references customers (id) on delete set null,
  assigned_employee_id text references employees (id) on delete set null,
  service_id text references business_services (id) on delete set null,
  reference text not null unique,
  public_token text not null unique,
  service_name text not null,
  custom_job boolean not null default false,
  title text not null,
  description text not null default '',
  problem_type text not null default 'other',
  urgency text not null default 'flexible' check (urgency in ('emergency', 'soon', 'flexible')),
  preferred_date text,
  preferred_time text,
  budget_min_cents integer,
  budget_max_cents integer,
  street text not null default '',
  city text not null default '',
  postal_code text not null default '',
  directions text not null default '',
  contact_name text not null,
  contact_email text not null,
  contact_phone text not null,
  contact_method text not null default 'email' check (contact_method in ('email', 'phone', 'whatsapp')),
  status text not null default 'new' check (status in (
    'new', 'under_review', 'awaiting_info', 'inspection_required',
    'awaiting_confirmation', 'confirmed', 'in_progress', 'completed',
    'declined', 'cancelled'
  )),
  internal_notes text not null default '',
  decline_reason text,
  consent_at timestamptz,
  source text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bookings_business_status_idx on bookings (business_id, status, created_at desc);
create index if not exists bookings_customer_idx on bookings (customer_id);

create table if not exists booking_attachments (
  id text primary key,
  booking_id text not null references bookings (id) on delete cascade,
  business_id text not null references businesses (id) on delete cascade,
  kind text not null check (kind in ('image', 'video')),
  mime text not null,
  caption text not null default '',
  data_url text not null,
  created_at timestamptz not null default now()
);

create index if not exists booking_attachments_booking_idx on booking_attachments (booking_id);

create table if not exists booking_messages (
  id text primary key,
  booking_id text not null references bookings (id) on delete cascade,
  business_id text not null references businesses (id) on delete cascade,
  author text not null check (author in ('business', 'customer', 'system')),
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists booking_messages_booking_idx on booking_messages (booking_id, created_at);

create table if not exists proposed_slots (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  booking_id text not null references bookings (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'offered' check (status in ('offered', 'selected', 'expired')),
  created_at timestamptz not null default now()
);

create index if not exists proposed_slots_booking_idx on proposed_slots (booking_id);

create table if not exists appointments (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  booking_id text references bookings (id) on delete set null,
  employee_id text references employees (id) on delete set null,
  type text not null check (type in ('job', 'inspection', 'manual', 'block')),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  customer_name text,
  customer_phone text,
  address text,
  description text,
  service_type text,
  reference text,
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  google_event_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists appointments_range_idx on appointments (business_id, starts_at, ends_at);

create table if not exists reviews (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  booking_id text not null unique references bookings (id) on delete cascade,
  customer_name text not null,
  rating integer not null check (rating between 1 and 5),
  body text not null default '',
  owner_response text,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists reviews_business_idx on reviews (business_id, published);

create table if not exists calendar_integrations (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  provider text not null check (provider in ('craftflow', 'google')),
  status text not null default 'disconnected' check (status in ('disconnected', 'connected')),
  calendar_id text,
  account_email text,
  token_ciphertext text,
  ics_token text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, provider)
);

create table if not exists oauth_states (
  state text primary key,
  business_id text not null references businesses (id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists notification_logs (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  booking_id text,
  audience text not null check (audience in ('customer', 'business')),
  kind text not null,
  to_email text,
  subject text not null,
  body text not null,
  status text not null default 'logged' check (status in ('logged', 'sent', 'failed', 'skipped')),
  created_at timestamptz not null default now()
);

create index if not exists notification_logs_business_idx on notification_logs (business_id, created_at desc);

create table if not exists subscriptions (
  id text primary key,
  business_id text not null unique references businesses (id) on delete cascade,
  plan text not null default 'professional' check (plan in ('starter', 'professional', 'business')),
  status text not null default 'trialing' check (status in ('trialing', 'active', 'canceled', 'past_due')),
  trial_ends_at timestamptz,
  current_period_end timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text,
  intended_plan text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists billing_events (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  kind text not null,
  detail text,
  created_at timestamptz not null default now()
);

create index if not exists billing_events_business_idx on billing_events (business_id, created_at desc);

create table if not exists analytics_events (
  id text primary key,
  business_id text not null references businesses (id) on delete cascade,
  kind text not null check (kind in ('profile', 'service', 'form_start', 'request', 'confirmed')),
  service_id text,
  source text,
  created_at timestamptz not null default now()
);

create index if not exists analytics_events_business_idx on analytics_events (business_id, kind, created_at);

create table if not exists captcha_challenges (
  id text primary key,
  answer_hash text not null,
  expires_at timestamptz not null,
  used boolean not null default false
);

create table if not exists rate_limits (
  id text primary key,
  bucket text not null,
  created_at timestamptz not null default now()
);

create index if not exists rate_limits_bucket_idx on rate_limits (bucket, created_at);
