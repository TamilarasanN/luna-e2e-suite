-- Enable Realtime for slides so postgres_changes (UPDATE) is broadcast to clients.
-- Idempotent: create publication if missing, add table, set replica identity for UPDATE payloads.
do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'slides'
  ) then
    alter publication supabase_realtime add table public.slides;
  end if;
end
$$;
-- Ensure UPDATE events include row data (helps some Realtime setups)
alter table public.slides replica identity full;
