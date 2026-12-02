-- 15: show views counter, rebuilt so every visitor (signed in or not) is counted.
-- Safe to run more than once.

-- 1) Make sure the views log table exists (it already does on the live site; this is only a fallback).
create table if not exists public.show_views (
  id bigserial primary key,
  show_id text,
  created_at timestamptz not null default now()
);
alter table public.show_views enable row level security;

-- 2) Remove every old version of the function (different parameter types would clash).
do $$
declare r record;
begin
  for r in select oid::regprocedure as sig from pg_proc
           where proname = 'record_show_view' and pronamespace = 'public'::regnamespace loop
    execute 'drop function ' || r.sig;
  end loop;
end $$;

-- 3) New function: +1 on the show, one row in the views log. Runs with owner rights,
--    so it works even though visitors cannot edit shows directly.
create function public.record_show_view(p_show_id text, p_user_id uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_show_id is null or p_show_id = '' then return; end if;
  update shows set views_count = coalesce(views_count, 0) + 1 where id::text = p_show_id;
  if not found then return; end if;
  begin
    insert into show_views (show_id) select id from shows where id::text = p_show_id;
  exception when others then
    null; -- the counter above still counts even if the log row fails
  end;
end $$;

grant execute on function public.record_show_view(text, uuid) to anon, authenticated;

-- 4) Check: views in the last 7 days (should grow after you open a show in a private window).
select s.title, s.views_count,
       (select count(*) from show_views v where v.show_id::text = s.id::text
          and v.created_at > now() - interval '7 days') as views_last_7_days
from shows s order by s.views_count desc nulls last limit 20;
