create table if not exists public.decks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id),
  title text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.slides (
  id uuid primary key default gen_random_uuid(),
  deck_id uuid not null references public.decks(id) on delete cascade,
  title text not null,
  content text not null,
  created_at timestamptz not null default now()
);

alter table public.decks enable row level security;
alter table public.slides enable row level security;

create policy "decks_owner_select" on public.decks
for select using (auth.uid() = owner_id);

create policy "decks_owner_ins" on public.decks
for insert with check (auth.uid() = owner_id);

create policy "decks_owner_upd" on public.decks
for update using (auth.uid() = owner_id);

create policy "decks_owner_del" on public.decks
for delete using (auth.uid() = owner_id);

create policy "slides_owner_select" on public.slides
for select using (
  exists (select 1 from public.decks d where d.id = deck_id and d.owner_id = auth.uid())
);

create policy "slides_owner_ins" on public.slides
for insert with check (
  exists (select 1 from public.decks d where d.id = deck_id and d.owner_id = auth.uid())
);

create policy "slides_owner_upd" on public.slides
for update using (
  exists (select 1 from public.decks d where d.id = deck_id and d.owner_id = auth.uid())
);

create policy "slides_owner_del" on public.slides
for delete using (
  exists (select 1 from public.decks d where d.id = deck_id and d.owner_id = auth.uid())
);
