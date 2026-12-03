-- 17: Members only, also in the database. Run AFTER 16-approval.sql.
-- Shows and LaffWire posts can be read only by approved members (and the admin).
-- A producer always sees their own shows. Visitors and people waiting for approval see nothing.
-- Safe to run more than once.

-- 1) Who is an approved member?
create or replace function public.hh_is_member()
returns boolean language sql security definer set search_path = public stable as $$
  select auth.email() = 'bacinhos@gmail.com'
      or exists (select 1 from profiles p
                 where p.id = auth.uid()
                   and coalesce(p.approval_status, 'approved') = 'approved'
                   and not coalesce(p.suspended, false));
$$;
grant execute on function public.hh_is_member() to anon, authenticated;

-- 2) Shows: remove every old "who can read" rule, then members only (+ own shows)
do $$
declare r record;
begin
  for r in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'shows' and cmd = 'SELECT' loop
    execute format('drop policy %I on public.shows', r.policyname);
  end loop;
end $$;
alter table public.shows enable row level security;
create policy "members read shows" on public.shows
  for select to authenticated
  using (public.hh_is_member() or user_id::text = auth.uid()::text);

-- 3) LaffWire posts: members only (+ own posts)
do $$
declare r record;
begin
  if to_regclass('public.posts') is null then return; end if;
  for r in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'posts' and cmd = 'SELECT' loop
    execute format('drop policy %I on public.posts', r.policyname);
  end loop;
  execute 'alter table public.posts enable row level security';
  execute 'create policy "members read posts" on public.posts for select to authenticated
           using (public.hh_is_member() or user_id::text = auth.uid()::text)';
end $$;

-- 4) Check: send this table to Claude. For reading there should be only the "members read" rules (rules for ALL also allow reading).
select tablename, policyname, cmd from pg_policies
 where schemaname = 'public' and tablename in ('shows', 'posts') order by tablename, cmd;

notify pgrst, 'reload schema';
