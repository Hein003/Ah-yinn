-- Run this in Supabase SQL Editor.
-- This creates a private Storage bucket named: ah-yinn-photos

insert into storage.buckets (id, name, public)
values ('ah-yinn-photos', 'ah-yinn-photos', false)
on conflict (id) do nothing;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vendor text not null,
  invoice_date date,
  note text default '',
  photo_path text,
  created_at timestamptz not null default now()
);

create table if not exists public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  buy_price numeric not null default 0,
  markup numeric not null default 15,
  category text default '',
  bought_date date,
  quantity integer not null default 1,
  sold_quantity integer not null default 0,
  invoice_id uuid references public.invoices(id) on delete set null,
  note text default '',
  photo_path text,
  created_at timestamptz not null default now()
);

alter table public.invoices enable row level security;
alter table public.items enable row level security;

create policy "Users can read their invoices"
on public.invoices for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can add their invoices"
on public.invoices for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their invoices"
on public.invoices for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their invoices"
on public.invoices for delete
to authenticated
using (auth.uid() = user_id);

create policy "Users can read their items"
on public.items for select
to authenticated
using (auth.uid() = user_id);

create policy "Users can add their items"
on public.items for insert
to authenticated
with check (auth.uid() = user_id);

create policy "Users can update their items"
on public.items for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete their items"
on public.items for delete
to authenticated
using (auth.uid() = user_id);

create policy "Users can read their photo files"
on storage.objects for select
to authenticated
using (
  bucket_id = 'ah-yinn-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users can upload their photo files"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'ah-yinn-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users can delete their photo files"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'ah-yinn-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users can update their photo files"
on storage.objects for update
to authenticated
using (
  bucket_id = 'ah-yinn-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
)
with check (
  bucket_id = 'ah-yinn-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);
