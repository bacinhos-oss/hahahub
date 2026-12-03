-- 19: Every approved member can invite 2 colleagues with personal one-time codes.
-- A valid code on the membership request = membership straight away (no waiting for the admin).
-- Admin sees who invited whom. Run AFTER 16-approval.sql. Safe to run more than once.

-- 1) Who invited whom (on the profile)
alter table public.profiles add column if not exists invited_by uuid;
alter table public.profiles add column if not exists invite_code text;

-- 2) The codes. Nobody reads the table directly: only through the functions below.
create table if not exists public.invite_codes (
  code text primary key,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  used_by uuid references auth.users(id) on delete set null,
  used_email text,
  used_at timestamptz
);
alter table public.invite_codes enable row level security;
drop policy if exists "admin reads invite codes" on public.invite_codes;
create policy "admin reads invite codes" on public.invite_codes
  for select to authenticated using (auth.email() = 'bacinhos@gmail.com');

-- 3) Code generator: HAHA-XXXX-XXXX (no 0/O/1/I so nobody mistypes it)
create or replace function public.hh_new_code()
returns text language plpgsql volatile as $$
declare
  abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := 'HAHA-';
    for i in 1..8 loop
      c := c || substr(abc, 1 + floor(random() * length(abc))::int, 1);
      if i = 4 then c := c || '-'; end if;
    end loop;
    exit when not exists (select 1 from invite_codes where code = c);
  end loop;
  return c;
end $$;

-- 4) Give a member their 2 codes (only once: used codes are not replaced)
create or replace function public.hh_issue_codes(p_member uuid)
returns setof invite_codes language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_member is null then return; end if;
  if auth.email() <> 'bacinhos@gmail.com' and p_member <> auth.uid() then
    raise exception 'not allowed';
  end if;
  if not exists (select 1 from profiles where id = p_member and coalesce(approval_status, 'approved') = 'approved') then
    return;  -- only approved members get codes
  end if;
  select count(*) into n from invite_codes where owner_id = p_member;
  while n < 2 loop
    insert into invite_codes (code, owner_id) values (hh_new_code(), p_member);
    n := n + 1;
  end loop;
  return query select * from invite_codes where owner_id = p_member order by created_at;
end $$;
grant execute on function public.hh_issue_codes(uuid) to authenticated;

-- 5) My codes, with the name of whoever used them (for My Hub)
create or replace function public.hh_my_invites()
returns table (code text, used_at timestamptz, used_name text)
language sql security definer set search_path = public as $$
  select c.code, c.used_at, p.name
    from hh_issue_codes(auth.uid()) c
    left join profiles p on p.id = c.used_by
   order by c.created_at;
$$;
grant execute on function public.hh_my_invites() to authenticated;

-- 6) Is this code valid? (checked on the form before sending)
create or replace function public.hh_check_invite(p_code text)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from invite_codes c join profiles o on o.id = c.owner_id
                 where c.code = upper(trim(p_code)) and c.used_by is null
                   and coalesce(o.approval_status, 'approved') = 'approved' and not coalesce(o.suspended, false));
$$;
grant execute on function public.hh_check_invite(text) to anon, authenticated;

-- 7) Use a code: the new member is approved at once, the code is spent
create or replace function public.hh_redeem_invite(p_code text)
returns boolean language plpgsql security definer set search_path = public as $$
declare c invite_codes;
begin
  if auth.uid() is null then return false; end if;
  select * into c from invite_codes where code = upper(trim(p_code)) for update;
  if not found or c.used_by is not null or c.owner_id = auth.uid() then return false; end if;
  if not exists (select 1 from profiles where id = c.owner_id
                 and coalesce(approval_status, 'approved') = 'approved' and not coalesce(suspended, false)) then
    return false;
  end if;
  update invite_codes set used_by = auth.uid(), used_email = auth.email(), used_at = now() where code = c.code;
  perform set_config('app.allow_profile_flags', '1', true);
  update profiles set approval_status = 'approved', invited_by = c.owner_id, invite_code = c.code where id = auth.uid();
  return true;
end $$;
grant execute on function public.hh_redeem_invite(text) to authenticated;

-- 8) Members cannot fake who invited them
create or replace function public.protect_profile_flags()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or auth.email() = 'bacinhos@gmail.com'
     or current_setting('app.allow_profile_flags', true) = '1' then
    return new;  -- admin, backend or a trusted function
  end if;
  if tg_op = 'INSERT' then
    new.is_verified := false;
    new.is_founding := false;
    new.suspended := false;
    new.member_tier := 'member';
    new.approval_status := case when hh_is_invited(auth.email()) then 'approved' else 'pending' end;
    new.invited_by := null;
    new.invite_code := null;
  else
    new.is_verified := old.is_verified;
    new.is_founding := old.is_founding;
    new.user_type := old.user_type;
    new.is_paid := old.is_paid;
    new.subscription_expiry := old.subscription_expiry;
    new.suspended := old.suspended;
    new.member_tier := old.member_tier;
    new.approval_status := case
      when old.approval_status = 'pending' and hh_is_invited(auth.email()) then 'approved'
      else old.approval_status end;
    new.invited_by := old.invited_by;
    new.invite_code := old.invite_code;
  end if;
  return new;
end $$;

notify pgrst, 'reload schema';

-- 9) Check: should return true for "exists" lines below
select to_regclass('public.invite_codes') is not null as table_exists,
       exists (select 1 from pg_proc where proname = 'hh_redeem_invite') as functions_exist;
