alter table public.taba_breeding_pairs
  add column if not exists box_name text;

alter table public.taba_breeding_pairs
  alter column cock_id drop not null,
  alter column hen_id drop not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'taba_breeding_pairs_has_at_least_one_bird'
      and conrelid = 'public.taba_breeding_pairs'::regclass
  ) then
    alter table public.taba_breeding_pairs
      add constraint taba_breeding_pairs_has_at_least_one_bird
      check (male_id is not null or female_id is not null or cock_id is not null or hen_id is not null);
  end if;
end
$$;
