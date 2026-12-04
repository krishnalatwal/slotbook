-- SlotBook schema for Supabase Postgres.
-- Run this in the Supabase dashboard (SQL Editor) OR let the API create
-- the tables itself on startup (Base.metadata.create_all in main.py).
-- The two must match: this file mirrors backend/models.py exactly.
--
-- Auth lives in Supabase Auth: there is no users table here.
-- businesses.owner_id is the Supabase Auth user id (UUID as text).

create table if not exists businesses (
    id serial primary key,
    owner_id text not null,
    name text not null,
    slug text not null unique,
    business_type text not null default 'clinic',
    address text not null default '',
    phone text not null default '',
    buffer_min integer not null default 0,
    created_at timestamptz not null default now()
);
create index if not exists ix_businesses_owner_id on businesses (owner_id);
create index if not exists ix_businesses_slug on businesses (slug);

create table if not exists services (
    id serial primary key,
    business_id integer not null references businesses(id) on delete cascade,
    name text not null,
    duration_min integer not null,
    price integer not null default 0,
    active boolean not null default true,
    created_at timestamptz not null default now()
);
create index if not exists ix_services_business_id on services (business_id);

create table if not exists staff (
    id serial primary key,
    business_id integer not null references businesses(id) on delete cascade,
    name text not null,
    created_at timestamptz not null default now()
);
create index if not exists ix_staff_business_id on staff (business_id);

create table if not exists working_hours (
    id serial primary key,
    business_id integer not null references businesses(id) on delete cascade,
    weekday integer not null,
    open_time time,
    close_time time,
    constraint uq_working_hours_day unique (business_id, weekday)
);
create index if not exists ix_working_hours_business_id on working_hours (business_id);

create table if not exists bookings (
    id serial primary key,
    business_id integer not null references businesses(id) on delete cascade,
    service_id integer not null references services(id),
    staff_id integer references staff(id),
    customer_name text not null,
    customer_phone text not null,
    start_time timestamptz not null,
    end_time timestamptz not null,
    status text not null default 'pending',
    reference text not null unique,
    created_at timestamptz not null default now()
);
create index if not exists ix_bookings_business_id on bookings (business_id);
create index if not exists ix_bookings_reference on bookings (reference);

-- Backstop for the staff-assigned case (see models.py for why this alone
-- is not sufficient: the general overlap rule is enforced in the booking
-- transaction, which also handles "any staff" and varying durations).
create unique index if not exists uq_booking_staff_start
    on bookings (business_id, staff_id, start_time)
    where status in ('pending', 'confirmed');
