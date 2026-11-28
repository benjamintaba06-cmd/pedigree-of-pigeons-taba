alter table public.breeders
  add column if not exists invitation_access boolean not null default false;

create or replace function public.redeem_taba_invitation_for_user(
  p_code text,
  p_email text,
  p_user_id uuid
) returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_invitation_id uuid;
begin
  if p_user_id is null
     or nullif(trim(p_code), '') is null
     or nullif(trim(p_email), '') is null
     or not exists (
       select 1 from auth.users u
       where u.id = p_user_id
         and lower(u.email) = lower(trim(p_email))
     )
     or not exists (
       select 1 from public.breeders b
       where b.id = p_user_id
     ) then
    return false;
  end if;

  perform set_config('taba.invitation_redemption', 'true', true);

  update public.invitations
     set uses_count = uses_count + 1,
         active = case when uses_count + 1 >= max_uses then false else active end
   where code = upper(trim(p_code))
     and active = true
     and (expires_at is null or expires_at > now())
     and uses_count < max_uses
     and (email is null or lower(trim(email)) = lower(trim(p_email)))
  returning id into v_invitation_id;

  if v_invitation_id is null then
    return false;
  end if;

  update public.breeders
     set invitation_access = true
   where id = p_user_id;

  if not found then
    raise exception 'breeder_profile_missing';
  end if;

  return true;
end;
$function$;

create or replace function public.approve_breeder_after_email_confirmation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $function$
begin
  if new.email_confirmed_at is not null
     and old.email_confirmed_at is null then
    update public.breeders
       set status = 'approved'
     where id = new.id
       and invitation_access = true
       and status = 'pending';
  end if;

  return new;
end;
$function$;

-- Grant the invitation entitlement to the already-confirmed account
-- that was registered using the admin-issued invitation.
update public.breeders b
   set invitation_access = true,
       status = case when b.status = 'pending' then 'approved' else b.status end
  from auth.users u
 where b.id = u.id
   and lower(u.email) = lower('levintaba2011@gmail.com')
   and u.email_confirmed_at is not null;
