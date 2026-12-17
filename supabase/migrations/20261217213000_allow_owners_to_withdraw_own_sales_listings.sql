create or replace function public.withdraw_my_sales_listing(p_listing_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_updated integer;
begin
  if v_user_id is null then
    raise exception 'Bitte melde dich an.';
  end if;

  if not public.is_taba_approved() and not public.is_taba_admin() then
    raise exception 'Dein Züchterkonto ist nicht freigegeben.';
  end if;

  update public.sales_listings
     set status = 'withdrawn',
         updated_at = pg_catalog.now()
   where id = p_listing_id
     and owner_id = v_user_id
     and status = 'active';

  get diagnostics v_updated = row_count;

  if v_updated = 0 then
    raise exception 'Die Anzeige wurde nicht gefunden oder gehört nicht zu deinem Konto.';
  end if;

  return true;
end;
$function$;

revoke all on function public.withdraw_my_sales_listing(uuid) from public, anon;
grant execute on function public.withdraw_my_sales_listing(uuid) to authenticated;
