create or replace function public.create_young_pigeon(
  p_ring_number text,
  p_name text default null,
  p_sex text default 'unknown',
  p_hatch_date date default null,
  p_father_id uuid default null,
  p_mother_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_pigeon_id uuid;
begin
  if v_user_id is null then
    raise exception 'Bitte anmelden, um eine Jungtaube anzulegen.';
  end if;

  if not public.is_taba_approved() and not public.is_taba_admin() then
    raise exception 'Dein Züchterkonto ist nicht freigegeben.';
  end if;

  if nullif(pg_catalog.btrim(p_ring_number), '') is null then
    raise exception 'Bitte eine Ringnummer eintragen.';
  end if;

  if p_sex not in ('male', 'female', 'unknown') then
    raise exception 'Ungültige Geschlechtsangabe.';
  end if;

  if p_father_id is not null and p_father_id = p_mother_id then
    raise exception 'Vater und Mutter müssen unterschiedliche Tauben sein.';
  end if;

  if p_father_id is not null and not exists (
    select 1 from public.pigeons p
    where p.id = p_father_id and p.owner_id = v_user_id
  ) then
    raise exception 'Der ausgewählte Vater gehört nicht zu deinem Bestand.';
  end if;

  if p_mother_id is not null and not exists (
    select 1 from public.pigeons p
    where p.id = p_mother_id and p.owner_id = v_user_id
  ) then
    raise exception 'Die ausgewählte Mutter gehört nicht zu deinem Bestand.';
  end if;

  insert into public.pigeons (
    owner_id, ring_number, name, sex, hatch_date,
    father_id, mother_id, pigeon_status
  ) values (
    v_user_id, pg_catalog.btrim(p_ring_number), nullif(pg_catalog.btrim(p_name), ''),
    p_sex, p_hatch_date, p_father_id, p_mother_id, 'in_loft'
  )
  returning id into v_pigeon_id;

  return v_pigeon_id;
end;
$function$;

revoke all on function public.create_young_pigeon(text,text,text,date,uuid,uuid) from public, anon;
grant execute on function public.create_young_pigeon(text,text,text,date,uuid,uuid) to authenticated;
