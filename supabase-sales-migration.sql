-- Run this once in Supabase SQL Editor for the existing live project.

alter table public.items
add column if not exists sold_quantity integer not null default 0;
