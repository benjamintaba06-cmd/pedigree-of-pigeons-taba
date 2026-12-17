drop policy if exists "Create own pigeons" on public.pigeons;

create policy "Create own pigeons"
on public.pigeons
for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and (
    (select public.is_taba_approved())
    or (select public.is_taba_admin())
  )
);
