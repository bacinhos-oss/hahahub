-- 16: Members only. New sign-ups wait for the admin's approval (BestSecret style).
-- Run ONCE in Supabase SQL Editor BEFORE the new website version goes live.
-- Safe to run more than once. Existing members stay approved.

-- 1) Approval status on profiles. Everyone who is already a member is approved.
alter table public.profiles add column if not exists approval_status text;
update public.profiles set approval_status = 'approved' where approval_status is null;
alter table public.profiles alter column approval_status set default 'pending';
alter table public.profiles alter column approval_status set not null;

-- 2) Applications (who they are, why they want in). Only the applicant and the admin can read them.
create table if not exists public.membership_applications (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  name text,
  role text,
  company text,
  country text,
  website text,
  note text,
  created_at timestamptz not null default now()
);
alter table public.membership_applications enable row level security;
drop policy if exists "apply for yourself" on public.membership_applications;
create policy "apply for yourself" on public.membership_applications
  for insert to authenticated with check (id = auth.uid());
drop policy if exists "read own or admin" on public.membership_applications;
create policy "read own or admin" on public.membership_applications
  for select to authenticated using (id = auth.uid() or auth.email() = 'bacinhos@gmail.com');
drop policy if exists "admin manages applications" on public.membership_applications;
create policy "admin manages applications" on public.membership_applications
  for all to authenticated using (auth.email() = 'bacinhos@gmail.com') with check (auth.email() = 'bacinhos@gmail.com');

-- 3) Was this email invited by the admin? (Gmail dots and +tags are ignored, same as the website.)
create or replace function public.hh_norm_email(e text)
returns text language sql immutable as $$
  select case
    when split_part(lower(trim(e)), '@', 2) in ('gmail.com', 'googlemail.com')
      then replace(split_part(split_part(lower(trim(e)), '@', 1), '+', 1), '.', '') || '@' || split_part(lower(trim(e)), '@', 2)
    else lower(trim(e)) end;
$$;

create or replace function public.hh_is_invited(e text)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from invitations i
                 where hh_norm_email(i.email) = hh_norm_email(e)
                   and coalesce(i.status, 'pending') in ('pending', 'used'));
$$;

-- 4) Members cannot approve themselves. Invited people are approved automatically.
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
  end if;
  return new;
end $$;

-- 5) Check: should list everyone as approved, and 0 pending.
select approval_status, count(*) from public.profiles group by approval_status;

notify pgrst, 'reload schema';
