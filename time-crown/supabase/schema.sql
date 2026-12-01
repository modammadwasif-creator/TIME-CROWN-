-- =====================================================================
--  TIME CROWN — Supabase PostgreSQL schema
--  Run this whole file once in Supabase Dashboard → SQL Editor.
--  It is safe to re-run (idempotent where possible).
--
--  Contents
--   1. Extensions & enum types
--   2. Helper functions (updated_at, is_admin)
--   3. Tables, constraints, indexes
--   4. Triggers (profiles on signup, stock sync, order history, restock)
--   5. Row Level Security policies
--   6. RPC functions (place_order, get_order_summary, admin stats)
--   7. Storage buckets & policies
--   8. Base data (category tree + site settings — no fake products)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. EXTENSIONS & TYPES
-- ---------------------------------------------------------------------
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

do $$ begin
  create type public.app_role as enum ('admin', 'customer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.product_status as enum ('draft', 'published', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status as enum
    ('pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.review_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- 2. HELPER FUNCTIONS
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- 3. TABLES
-- ---------------------------------------------------------------------

-- PROFILES: one row per auth user (created automatically on signup)
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  full_name     text check (full_name is null or char_length(full_name) <= 120),
  email         text,
  phone         text check (phone is null or char_length(phone) <= 30),
  address_line  text check (address_line is null or char_length(address_line) <= 300),
  city          text check (city is null or char_length(city) <= 80),
  postal_code   text check (postal_code is null or char_length(postal_code) <= 20),
  country       text check (country is null or char_length(country) <= 80),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- USER ROLES: the ONLY source of truth for admin access
create table if not exists public.user_roles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  role        public.app_role not null,
  created_at  timestamptz not null default now(),
  unique (user_id, role)
);
create index if not exists user_roles_user_idx on public.user_roles(user_id);

-- is_admin(): SECURITY DEFINER so it can read user_roles regardless of RLS.
create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- CATEGORIES
create table if not exists public.categories (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 2 and 80),
  slug         text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description  text check (description is null or char_length(description) <= 500),
  image_url    text,
  sort_order   integer not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists categories_sort_idx on public.categories(sort_order);

-- SUBCATEGORIES
create table if not exists public.subcategories (
  id           uuid primary key default gen_random_uuid(),
  category_id  uuid not null references public.categories(id) on delete cascade,
  name         text not null check (char_length(name) between 2 and 80),
  slug         text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort_order   integer not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (category_id, slug)
);
create index if not exists subcategories_category_idx on public.subcategories(category_id, sort_order);

-- PRODUCTS
create table if not exists public.products (
  id                uuid primary key default gen_random_uuid(),
  name              text not null check (char_length(name) between 2 and 200),
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title             text check (title is null or char_length(title) <= 250),
  description       text check (description is null or char_length(description) <= 10000),
  category_id       uuid not null references public.categories(id) on delete restrict,
  subcategory_id    uuid references public.subcategories(id) on delete set null,
  original_price    numeric(12,2) not null check (original_price > 0),
  sale_price        numeric(12,2) check (sale_price is null or (sale_price > 0 and sale_price <= original_price)),
  discount_percent  integer generated always as (
                      case when sale_price is not null and sale_price < original_price
                           then round(((original_price - sale_price) / original_price) * 100)::integer
                           else 0 end
                    ) stored,
  effective_price   numeric(12,2) generated always as (coalesce(sale_price, original_price)) stored,
  sku               text not null unique check (char_length(sku) between 2 and 64),
  stock_quantity    integer not null default 0 check (stock_quantity >= 0),
  is_featured       boolean not null default false,
  is_trending       boolean not null default false,
  status            public.product_status not null default 'draft',
  sold_count        integer not null default 0 check (sold_count >= 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists products_category_idx    on public.products(category_id);
create index if not exists products_subcategory_idx on public.products(subcategory_id);
create index if not exists products_status_idx      on public.products(status, created_at desc);
create index if not exists products_featured_idx    on public.products(is_featured) where is_featured;
create index if not exists products_trending_idx    on public.products(is_trending) where is_trending;
create index if not exists products_sold_idx        on public.products(sold_count desc);
create index if not exists products_price_idx       on public.products(effective_price);
create index if not exists products_name_trgm_idx   on public.products using gin (name gin_trgm_ops);

-- PRODUCT IMAGES
create table if not exists public.product_images (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products(id) on delete cascade,
  url           text not null,
  storage_path  text,
  alt_text      text check (alt_text is null or char_length(alt_text) <= 200),
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists product_images_product_idx on public.product_images(product_id, sort_order);

-- PRODUCT VARIANTS (e.g. name = 'Size', value = 'M')
create table if not exists public.product_variants (
  id                uuid primary key default gen_random_uuid(),
  product_id        uuid not null references public.products(id) on delete cascade,
  name              text not null check (char_length(name) between 1 and 40),
  value             text not null check (char_length(value) between 1 and 60),
  sku               text unique,
  price_adjustment  numeric(12,2) not null default 0,
  stock_quantity    integer not null default 0 check (stock_quantity >= 0),
  is_active         boolean not null default true,
  sort_order        integer not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (product_id, name, value)
);
create index if not exists product_variants_product_idx on public.product_variants(product_id, sort_order);

-- ORDERS
create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  order_number      text not null unique default (
                      'TC-' || to_char(now(), 'YYMMDD') || '-' ||
                      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6))
                    ),
  user_id           uuid references auth.users(id) on delete set null,
  customer_name     text not null check (char_length(customer_name) between 2 and 120),
  customer_email    text not null check (customer_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  customer_phone    text not null check (char_length(customer_phone) between 7 and 30),
  shipping_address  text not null check (char_length(shipping_address) between 5 and 300),
  city              text not null check (char_length(city) between 2 and 80),
  postal_code       text check (postal_code is null or char_length(postal_code) <= 20),
  country           text not null default 'Pakistan',
  notes             text check (notes is null or char_length(notes) <= 1000),
  subtotal          numeric(12,2) not null check (subtotal >= 0),
  discount_total    numeric(12,2) not null default 0 check (discount_total >= 0),
  delivery_charge   numeric(12,2) not null default 0 check (delivery_charge >= 0),
  total             numeric(12,2) not null check (total >= 0),
  payment_method    text not null default 'cod' check (payment_method in ('cod', 'bank_transfer')),
  status            public.order_status not null default 'pending',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists orders_user_idx    on public.orders(user_id, created_at desc);
create index if not exists orders_status_idx  on public.orders(status, created_at desc);
create index if not exists orders_created_idx on public.orders(created_at desc);
create index if not exists orders_email_idx   on public.orders(lower(customer_email));

-- ORDER ITEMS (snapshot of product data at time of purchase)
create table if not exists public.order_items (
  id                   uuid primary key default gen_random_uuid(),
  order_id             uuid not null references public.orders(id) on delete cascade,
  product_id           uuid references public.products(id) on delete set null,
  variant_id           uuid references public.product_variants(id) on delete set null,
  product_name         text not null,
  product_sku          text,
  variant_label        text,
  image_url            text,
  unit_price           numeric(12,2) not null check (unit_price >= 0),
  original_unit_price  numeric(12,2) not null check (original_unit_price >= 0),
  quantity             integer not null check (quantity between 1 and 99),
  line_total           numeric(12,2) not null check (line_total >= 0),
  created_at           timestamptz not null default now()
);
create index if not exists order_items_order_idx   on public.order_items(order_id);
create index if not exists order_items_product_idx on public.order_items(product_id);

-- ORDER STATUS HISTORY (audit trail, written by trigger)
create table if not exists public.order_status_history (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders(id) on delete cascade,
  status      public.order_status not null,
  changed_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);
create index if not exists order_history_order_idx on public.order_status_history(order_id, created_at);

-- CART ITEMS (signed-in customers; guests keep a local cart)
create table if not exists public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete cascade,
  variant_id  uuid references public.product_variants(id) on delete cascade,
  quantity    integer not null default 1 check (quantity between 1 and 99),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique nulls not distinct (user_id, product_id, variant_id)
);
create index if not exists cart_items_user_idx on public.cart_items(user_id);

-- WISHLIST ITEMS
create table if not exists public.wishlist_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  product_id  uuid not null references public.products(id) on delete cascade,
  created_at  timestamptz not null default now(),
  unique (user_id, product_id)
);
create index if not exists wishlist_items_user_idx on public.wishlist_items(user_id);

-- REVIEWS
create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid references public.products(id) on delete set null,
  user_id     uuid default auth.uid() references auth.users(id) on delete set null,
  name        text not null check (char_length(name) between 2 and 80),
  rating      integer not null check (rating between 1 and 5),
  comment     text not null check (char_length(comment) between 5 and 2000),
  status      public.review_status not null default 'pending',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists reviews_status_idx  on public.reviews(status, created_at desc);
create index if not exists reviews_product_idx on public.reviews(product_id);

-- BANNERS (special offers / promotional blocks)
create table if not exists public.banners (
  id            uuid primary key default gen_random_uuid(),
  title         text not null check (char_length(title) between 2 and 120),
  subtitle      text check (subtitle is null or char_length(subtitle) <= 300),
  image_url     text,
  storage_path  text,
  link_url      text check (link_url is null or char_length(link_url) <= 500),
  cta_label     text check (cta_label is null or char_length(cta_label) <= 40),
  placement     text not null default 'offer' check (placement in ('offer', 'promo')),
  sort_order    integer not null default 0,
  is_active     boolean not null default true,
  starts_at     timestamptz,
  ends_at       timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create index if not exists banners_active_idx on public.banners(placement, is_active, sort_order);

-- SITE SETTINGS (key/value; all values are public site configuration)
create table if not exists public.site_settings (
  key         text primary key check (key ~ '^[a-z0-9_]+$'),
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

-- NEWSLETTER SUBSCRIBERS
create table if not exists public.newsletter_subscribers (
  id          uuid primary key default gen_random_uuid(),
  email       text not null unique check (email = lower(email) and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at  timestamptz not null default now()
);

-- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['profiles','categories','subcategories','products','product_variants',
                           'orders','cart_items','reviews','banners','site_settings']
  loop
    execute format('drop trigger if exists trg_%1$s_updated on public.%1$I', t);
    execute format('create trigger trg_%1$s_updated before update on public.%1$I
                    for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 4. BUSINESS TRIGGERS
-- ---------------------------------------------------------------------

-- 4a. New auth user → profile row + 'customer' role
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, nullif(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'customer')
  on conflict do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4b. Subcategory must belong to the product's category
create or replace function public.check_product_subcategory()
returns trigger language plpgsql as $$
begin
  if new.subcategory_id is not null and not exists (
    select 1 from public.subcategories
    where id = new.subcategory_id and category_id = new.category_id
  ) then
    raise exception 'Subcategory does not belong to the selected category';
  end if;
  return new;
end $$;

drop trigger if exists trg_products_subcat on public.products;
create trigger trg_products_subcat
  before insert or update of category_id, subcategory_id on public.products
  for each row execute function public.check_product_subcategory();

-- 4c. Products with variants: product stock = sum of active variant stock
create or replace function public.sync_product_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare pid uuid := coalesce(new.product_id, old.product_id);
begin
  if exists (select 1 from public.product_variants where product_id = pid and is_active) then
    update public.products
       set stock_quantity = (select coalesce(sum(stock_quantity), 0)
                               from public.product_variants
                              where product_id = pid and is_active)
     where id = pid;
  end if;
  return null;
end $$;

drop trigger if exists trg_variants_sync_stock on public.product_variants;
create trigger trg_variants_sync_stock
  after insert or update or delete on public.product_variants
  for each row execute function public.sync_product_stock();

-- 4d. Order status rules: history log, restock on cancel, cancelled is final
create or replace function public.handle_order_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare it record;
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, status, changed_by)
    values (new.id, new.status, auth.uid());
    return new;
  end if;

  if new.status is distinct from old.status then
    if old.status = 'cancelled' then
      raise exception 'A cancelled order cannot be reopened';
    end if;

    if new.status = 'cancelled' then
      for it in select * from public.order_items where order_id = new.id loop
        if it.variant_id is not null then
          update public.product_variants
             set stock_quantity = stock_quantity + it.quantity
           where id = it.variant_id;
        elsif it.product_id is not null then
          update public.products
             set stock_quantity = stock_quantity + it.quantity
           where id = it.product_id;
        end if;
        if it.product_id is not null then
          update public.products
             set sold_count = greatest(sold_count - it.quantity, 0)
           where id = it.product_id;
        end if;
      end loop;
    end if;

    insert into public.order_status_history (order_id, status, changed_by)
    values (new.id, new.status, auth.uid());
  end if;
  return new;
end $$;

drop trigger if exists trg_orders_status_ins on public.orders;
create trigger trg_orders_status_ins
  after insert on public.orders
  for each row execute function public.handle_order_status();

drop trigger if exists trg_orders_status_upd on public.orders;
create trigger trg_orders_status_upd
  after update of status on public.orders
  for each row execute function public.handle_order_status();

-- 4e. Admins may only change status/notes on an order — totals are immutable
create or replace function public.protect_order_totals()
returns trigger language plpgsql as $$
begin
  if (new.subtotal, new.discount_total, new.delivery_charge, new.total, new.user_id)
     is distinct from
     (old.subtotal, old.discount_total, old.delivery_charge, old.total, old.user_id) then
    raise exception 'Order totals cannot be modified';
  end if;
  return new;
end $$;

drop trigger if exists trg_orders_protect on public.orders;
create trigger trg_orders_protect
  before update on public.orders
  for each row execute function public.protect_order_totals();

-- ---------------------------------------------------------------------
-- 5. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------
alter table public.profiles               enable row level security;
alter table public.user_roles             enable row level security;
alter table public.categories             enable row level security;
alter table public.subcategories          enable row level security;
alter table public.products               enable row level security;
alter table public.product_images         enable row level security;
alter table public.product_variants       enable row level security;
alter table public.orders                 enable row level security;
alter table public.order_items            enable row level security;
alter table public.order_status_history   enable row level security;
alter table public.cart_items             enable row level security;
alter table public.wishlist_items         enable row level security;
alter table public.reviews                enable row level security;
alter table public.banners                enable row level security;
alter table public.site_settings          enable row level security;
alter table public.newsletter_subscribers enable row level security;

-- Drop existing policies so this file can be re-run
do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- PROFILES
create policy "profiles: read own or admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles: insert own" on public.profiles
  for insert with check (id = auth.uid());
create policy "profiles: update own" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: admin update" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());

-- USER ROLES — customers can only SEE their own roles; only admins can change roles
create policy "roles: read own or admin" on public.user_roles
  for select using (user_id = auth.uid() or public.is_admin());
create policy "roles: admin insert" on public.user_roles
  for insert with check (public.is_admin());
create policy "roles: admin update" on public.user_roles
  for update using (public.is_admin()) with check (public.is_admin());
create policy "roles: admin delete" on public.user_roles
  for delete using (public.is_admin());

-- CATALOGUE (public read of active/published rows; admin full control)
create policy "categories: public read active" on public.categories
  for select using (is_active or public.is_admin());
create policy "categories: admin write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

create policy "subcategories: public read active" on public.subcategories
  for select using (is_active or public.is_admin());
create policy "subcategories: admin write" on public.subcategories
  for all using (public.is_admin()) with check (public.is_admin());

create policy "products: public read published" on public.products
  for select using (status = 'published' or public.is_admin());
create policy "products: admin write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

create policy "product_images: public read" on public.product_images
  for select using (
    public.is_admin() or exists (
      select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy "product_images: admin write" on public.product_images
  for all using (public.is_admin()) with check (public.is_admin());

create policy "product_variants: public read" on public.product_variants
  for select using (
    public.is_admin() or (is_active and exists (
      select 1 from public.products p where p.id = product_id and p.status = 'published')));
create policy "product_variants: admin write" on public.product_variants
  for all using (public.is_admin()) with check (public.is_admin());

-- ORDERS — created ONLY through place_order(); customers read their own
create policy "orders: read own or admin" on public.orders
  for select using (user_id = auth.uid() or public.is_admin());
create policy "orders: admin update" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());
create policy "orders: admin delete" on public.orders
  for delete using (public.is_admin());

create policy "order_items: read own or admin" on public.order_items
  for select using (
    public.is_admin() or exists (
      select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

create policy "order_history: read own or admin" on public.order_status_history
  for select using (
    public.is_admin() or exists (
      select 1 from public.orders o where o.id = order_id and o.user_id = auth.uid()));

-- CART & WISHLIST — strictly private
create policy "cart: own rows" on public.cart_items
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "wishlist: own rows" on public.wishlist_items
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- REVIEWS — anyone can submit (always pending); only approved are public
create policy "reviews: public read approved" on public.reviews
  for select using (status = 'approved' or public.is_admin());
create policy "reviews: submit pending" on public.reviews
  for insert with check (
    status = 'pending' and (user_id is null or user_id = auth.uid()));
create policy "reviews: admin update" on public.reviews
  for update using (public.is_admin()) with check (public.is_admin());
create policy "reviews: admin delete" on public.reviews
  for delete using (public.is_admin());

-- BANNERS
create policy "banners: public read active" on public.banners
  for select using (
    public.is_admin() or (is_active
      and (starts_at is null or starts_at <= now())
      and (ends_at is null or ends_at > now())));
create policy "banners: admin write" on public.banners
  for all using (public.is_admin()) with check (public.is_admin());

-- SITE SETTINGS
create policy "settings: public read" on public.site_settings
  for select using (true);
create policy "settings: admin write" on public.site_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- NEWSLETTER
create policy "newsletter: anyone subscribes" on public.newsletter_subscribers
  for insert with check (true);
create policy "newsletter: admin read" on public.newsletter_subscribers
  for select using (public.is_admin());
create policy "newsletter: admin delete" on public.newsletter_subscribers
  for delete using (public.is_admin());

-- ---------------------------------------------------------------------
-- 5b. API GRANTS
--     Newer Supabase projects may not expose new tables to the Data API
--     automatically, so access is granted explicitly. Grants only open the
--     door — the RLS policies above still decide which ROWS each user can
--     read or change. anon (signed-out visitors) gets the minimum.
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

revoke all on all tables in schema public from anon;
grant select on public.categories, public.subcategories, public.products,
                public.product_images, public.product_variants, public.reviews,
                public.banners, public.site_settings
  to anon;
grant insert on public.reviews, public.newsletter_subscribers to anon;

grant select, insert, update, delete on all tables in schema public to authenticated;

-- ---------------------------------------------------------------------
-- 6. RPC FUNCTIONS
-- ---------------------------------------------------------------------

-- 6a. place_order: prices, stock and totals are calculated HERE, never trusted
--     from the browser. Works for signed-in customers and guests.
--     p_items:    [{ "product_id": uuid, "variant_id": uuid|null, "quantity": int }]
--     p_customer: { name, email, phone, address, city, postal_code, country, notes, payment_method }
create or replace function public.place_order(p_items jsonb, p_customer jsonb)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_item        jsonb;
  v_qty         integer;
  v_product     public.products%rowtype;
  v_variant     public.product_variants%rowtype;
  v_unit        numeric(12,2);
  v_orig        numeric(12,2);
  v_subtotal    numeric(12,2) := 0;
  v_discount    numeric(12,2) := 0;
  v_delivery    numeric(12,2) := 0;
  v_fee         numeric(12,2);
  v_threshold   numeric(12,2);
  v_order_id    uuid;
  v_order_no    text;
  v_image       text;
  v_lines       jsonb := '[]'::jsonb;
  v_line        jsonb;
  v_name        text := btrim(coalesce(p_customer->>'name', ''));
  v_email       text := lower(btrim(coalesce(p_customer->>'email', '')));
  v_phone       text := btrim(coalesce(p_customer->>'phone', ''));
  v_address     text := btrim(coalesce(p_customer->>'address', ''));
  v_city        text := btrim(coalesce(p_customer->>'city', ''));
  v_payment     text := coalesce(nullif(p_customer->>'payment_method', ''), 'cod');
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your cart is empty';
  end if;
  if jsonb_array_length(p_items) > 50 then
    raise exception 'Too many items in one order';
  end if;
  if char_length(v_name) < 2 then raise exception 'Please enter your full name'; end if;
  if v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Please enter a valid email'; end if;
  if char_length(v_phone) < 7 then raise exception 'Please enter a valid phone number'; end if;
  if char_length(v_address) < 5 then raise exception 'Please enter your delivery address'; end if;
  if char_length(v_city) < 2 then raise exception 'Please enter your city'; end if;
  if v_payment not in ('cod', 'bank_transfer') then raise exception 'Invalid payment method'; end if;

  -- Pass 1: validate, lock rows, price each line
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := coalesce((v_item->>'quantity')::integer, 0);
    if v_qty < 1 or v_qty > 99 then raise exception 'Invalid quantity'; end if;

    select * into v_product from public.products
     where id = (v_item->>'product_id')::uuid and status = 'published'
     for update;
    if not found then raise exception 'A product in your cart is no longer available'; end if;

    v_unit := coalesce(v_product.sale_price, v_product.original_price);
    v_orig := v_product.original_price;

    if nullif(v_item->>'variant_id', '') is not null then
      select * into v_variant from public.product_variants
       where id = (v_item->>'variant_id')::uuid and product_id = v_product.id and is_active
       for update;
      if not found then raise exception 'Selected option for % is unavailable', v_product.name; end if;
      if v_variant.stock_quantity < v_qty then
        raise exception 'Only % left of % (%)', v_variant.stock_quantity, v_product.name, v_variant.value;
      end if;
      v_unit := greatest(v_unit + v_variant.price_adjustment, 0);
      v_orig := greatest(v_orig + v_variant.price_adjustment, 0);
    else
      if exists (select 1 from public.product_variants where product_id = v_product.id and is_active) then
        raise exception 'Please choose an option for %', v_product.name;
      end if;
      if v_product.stock_quantity < v_qty then
        raise exception 'Only % left of %', v_product.stock_quantity, v_product.name;
      end if;
      v_variant := null;
    end if;

    select url into v_image from public.product_images
     where product_id = v_product.id order by sort_order, created_at limit 1;

    v_subtotal := v_subtotal + v_orig * v_qty;
    v_discount := v_discount + (v_orig - v_unit) * v_qty;

    v_lines := v_lines || jsonb_build_object(
      'product_id', v_product.id,
      'variant_id', v_variant.id,
      'product_name', v_product.name,
      'product_sku', coalesce(v_variant.sku, v_product.sku),
      'variant_label', case when v_variant.id is null then null else v_variant.name || ': ' || v_variant.value end,
      'image_url', v_image,
      'unit_price', v_unit,
      'original_unit_price', v_orig,
      'quantity', v_qty);
  end loop;

  -- Delivery charge from site settings
  select coalesce((value #>> '{}')::numeric, 0) into v_fee
    from public.site_settings where key = 'delivery_charge';
  select coalesce((value #>> '{}')::numeric, 0) into v_threshold
    from public.site_settings where key = 'free_delivery_threshold';
  v_fee := coalesce(v_fee, 0);
  v_threshold := coalesce(v_threshold, 0);
  v_delivery := case when v_threshold > 0 and (v_subtotal - v_discount) >= v_threshold
                     then 0 else v_fee end;

  insert into public.orders (
    user_id, customer_name, customer_email, customer_phone, shipping_address, city,
    postal_code, country, notes, subtotal, discount_total, delivery_charge, total, payment_method)
  values (
    auth.uid(), v_name, v_email, v_phone, v_address, v_city,
    nullif(btrim(coalesce(p_customer->>'postal_code', '')), ''),
    coalesce(nullif(btrim(coalesce(p_customer->>'country', '')), ''), 'Pakistan'),
    nullif(left(btrim(coalesce(p_customer->>'notes', '')), 1000), ''),
    v_subtotal, v_discount, v_delivery, v_subtotal - v_discount + v_delivery, v_payment)
  returning id, order_number into v_order_id, v_order_no;

  -- Pass 2: write lines, decrement stock, bump sold_count
  for v_line in select * from jsonb_array_elements(v_lines) loop
    insert into public.order_items (
      order_id, product_id, variant_id, product_name, product_sku, variant_label, image_url,
      unit_price, original_unit_price, quantity, line_total)
    values (
      v_order_id, (v_line->>'product_id')::uuid, nullif(v_line->>'variant_id', '')::uuid,
      v_line->>'product_name', v_line->>'product_sku', v_line->>'variant_label', v_line->>'image_url',
      (v_line->>'unit_price')::numeric, (v_line->>'original_unit_price')::numeric,
      (v_line->>'quantity')::integer,
      (v_line->>'unit_price')::numeric * (v_line->>'quantity')::integer);

    if nullif(v_line->>'variant_id', '') is not null then
      update public.product_variants
         set stock_quantity = stock_quantity - (v_line->>'quantity')::integer
       where id = (v_line->>'variant_id')::uuid;
    else
      update public.products
         set stock_quantity = stock_quantity - (v_line->>'quantity')::integer
       where id = (v_line->>'product_id')::uuid;
    end if;

    update public.products
       set sold_count = sold_count + (v_line->>'quantity')::integer
     where id = (v_line->>'product_id')::uuid;
  end loop;

  if auth.uid() is not null then
    delete from public.cart_items where user_id = auth.uid();
  end if;

  return jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_no,
    'total', v_subtotal - v_discount + v_delivery);
end $$;

revoke all on function public.place_order(jsonb, jsonb) from public;
grant execute on function public.place_order(jsonb, jsonb) to anon, authenticated;

-- 6b. get_order_summary: order confirmation lookup (needs order number AND email)
create or replace function public.get_order_summary(p_order_number text, p_email text)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'order', to_jsonb(o) - 'user_id',
    'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.created_at)
                         from public.order_items i where i.order_id = o.id), '[]'::jsonb))
  from public.orders o
  where o.order_number = upper(btrim(p_order_number))
    and lower(o.customer_email) = lower(btrim(p_email))
  limit 1;
$$;
revoke all on function public.get_order_summary(text, text) from public;
grant execute on function public.get_order_summary(text, text) to anon, authenticated;

-- 6c. admin_dashboard_stats: all KPIs + chart series in one round trip
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql stable security definer set search_path = public
as $$
declare result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'total_products',   (select count(*) from public.products),
    'published_products', (select count(*) from public.products where status = 'published'),
    'low_stock',        (select count(*) from public.products where status = 'published' and stock_quantity <= 3),
    'total_orders',     (select count(*) from public.orders),
    'total_customers',  (select count(*) from public.profiles p
                          where not exists (select 1 from public.user_roles r
                                             where r.user_id = p.id and r.role = 'admin')),
    'total_revenue',    (select coalesce(sum(total), 0) from public.orders where status <> 'cancelled'),
    'pending_orders',   (select count(*) from public.orders where status = 'pending'),
    'completed_orders', (select count(*) from public.orders where status = 'delivered'),
    'pending_reviews',  (select count(*) from public.reviews where status = 'pending'),
    'subscribers',      (select count(*) from public.newsletter_subscribers),
    'revenue_by_day', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'revenue', coalesce(r.rev, 0), 'orders', coalesce(r.cnt, 0)) order by d), '[]'::jsonb)
      from generate_series(current_date - 29, current_date, interval '1 day') d
      left join (
        select created_at::date as day, sum(total) as rev, count(*) as cnt
        from public.orders where status <> 'cancelled' and created_at >= current_date - 29
        group by 1) r on r.day = d::date),
    'orders_by_status', (
      select coalesce(jsonb_object_agg(status, cnt), '{}'::jsonb)
      from (select status, count(*) cnt from public.orders group by status) s),
    'top_products', (
      select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select id, name, sold_count, stock_quantity from public.products
        where sold_count > 0 order by sold_count desc limit 5) t),
    'recent_activity', (
      select coalesce(jsonb_agg(a order by a.at desc), '[]'::jsonb) from (
        (select 'order' as kind, o.order_number as label, o.customer_name as who, o.status::text as detail, o.total as amount, h.created_at as at, o.id as ref
           from public.order_status_history h join public.orders o on o.id = h.order_id
          order by h.created_at desc limit 8)
        union all
        (select 'review', coalesce(p.name, 'Store review'), rv.name, rv.status::text, rv.rating, rv.created_at, rv.id
           from public.reviews rv left join public.products p on p.id = rv.product_id
          order by rv.created_at desc limit 4)
      ) a)
  ) into result;

  return result;
end $$;
revoke all on function public.admin_dashboard_stats() from public;
grant execute on function public.admin_dashboard_stats() to authenticated;

-- ---------------------------------------------------------------------
-- 7. STORAGE
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880,
     array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('site-media', 'site-media', true, 52428800,
     array['image/jpeg', 'image/png', 'image/webp', 'image/avif',
           'video/mp4', 'video/webm', 'audio/mpeg', 'audio/ogg', 'audio/mp4'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "tc: admin list media"   on storage.objects;
drop policy if exists "tc: admin upload media" on storage.objects;
drop policy if exists "tc: admin update media" on storage.objects;
drop policy if exists "tc: admin delete media" on storage.objects;

-- Files are served publicly by URL (public buckets); only admins may list/write.
create policy "tc: admin list media" on storage.objects
  for select to authenticated
  using (bucket_id in ('product-images', 'site-media') and public.is_admin());
create policy "tc: admin upload media" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('product-images', 'site-media') and public.is_admin());
create policy "tc: admin update media" on storage.objects
  for update to authenticated
  using (bucket_id in ('product-images', 'site-media') and public.is_admin())
  with check (bucket_id in ('product-images', 'site-media') and public.is_admin());
create policy "tc: admin delete media" on storage.objects
  for delete to authenticated
  using (bucket_id in ('product-images', 'site-media') and public.is_admin());

-- ---------------------------------------------------------------------
-- 8. BASE DATA — category tree & default settings (no fake products)
-- ---------------------------------------------------------------------
insert into public.categories (name, slug, description, sort_order) values
  ('Watches',      'watches',      'Timepieces crafted for every chapter of life.', 1),
  ('Gadgets',      'gadgets',      'Smart technology with a refined edge.',         2),
  ('Ladies Suits', 'ladies-suits', 'Graceful silhouettes for every occasion.',      3),
  ('Gents Suits',  'gents-suits',  'Tailored confidence, from casual to formal.',   4),
  ('Baby Suits',   'baby-suits',   'Soft, gentle comfort for the little ones.',     5)
on conflict (slug) do nothing;

insert into public.subcategories (category_id, name, slug, sort_order)
select c.id, s.name, s.slug, s.ord
from (values
  ('watches',      'Men''s Watches',      'mens-watches',       1),
  ('watches',      'Ladies Watches',      'ladies-watches',     2),
  ('watches',      'Couple Watches',      'couple-watches',     3),
  ('gadgets',      'Smart Gadgets',       'smart-gadgets',      1),
  ('gadgets',      'Electronics',         'electronics',        2),
  ('gadgets',      'Mobile Accessories',  'mobile-accessories', 3),
  ('gadgets',      'Other Gadgets',       'other-gadgets',      4),
  ('ladies-suits', 'Winter Suits',        'winter-suits',       1),
  ('ladies-suits', 'Casual Dresses',      'casual-dresses',     2),
  ('ladies-suits', 'Normal Dresses',      'normal-dresses',     3),
  ('ladies-suits', 'Formal Dresses',      'formal-dresses',     4),
  ('gents-suits',  'Winter Suits',        'winter-suits',       1),
  ('gents-suits',  'Casual Suits',        'casual-suits',       2),
  ('gents-suits',  'Formal Suits',        'formal-suits',       3),
  ('baby-suits',   'Baby Boys',           'baby-boys',          1),
  ('baby-suits',   'Baby Girls',          'baby-girls',         2),
  ('baby-suits',   'Newborn Collection',  'newborn-collection', 3)
) as s(cat_slug, name, slug, ord)
join public.categories c on c.slug = s.cat_slug
on conflict (category_id, slug) do nothing;

insert into public.site_settings (key, value) values
  ('store_name',              '"TIME CROWN"'),
  ('tagline',                 '"Where every second wears a crown."'),
  ('currency',                '"PKR"'),
  ('locale',                  '"en-PK"'),
  ('delivery_charge',         '250'),
  ('free_delivery_threshold', '10000'),
  ('hero_video_url',          '""'),
  ('hero_poster_url',         '""'),
  ('hero_audio_url',          '""'),
  ('contact_email',           '"care@timecrown.store"'),
  ('contact_phone',           '"+92 300 0000000"'),
  ('contact_address',         '"Karachi, Pakistan"'),
  ('social_instagram',        '""'),
  ('social_facebook',         '""'),
  ('social_tiktok',           '""'),
  ('social_whatsapp',         '""')
on conflict (key) do nothing;

-- =====================================================================
--  NEXT STEP: create your admin account → see supabase/make_admin.sql
-- =====================================================================