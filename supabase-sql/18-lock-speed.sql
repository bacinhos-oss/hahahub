-- 18: Faster member check for shows and LaffWire posts (run after 17-lock.sql).
-- "(select ...)" makes Postgres check membership once per request, not once per row.
-- Safe to run more than once.

drop policy if exists "members read shows" on public.shows;
create policy "members read shows" on public.shows
  for select to authenticated
  using ((select public.hh_is_member()) or user_id::text = (select auth.uid())::text);

do $$
begin
  if to_regclass('public.posts') is null then return; end if;
  execute 'drop policy if exists "members read posts" on public.posts';
  execute 'create policy "members read posts" on public.posts for select to authenticated
           using ((select public.hh_is_member()) or user_id::text = (select auth.uid())::text)';
end $$;

notify pgrst, 'reload schema';
