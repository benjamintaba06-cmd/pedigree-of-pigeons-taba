-- Restrict private pigeon-photo reads to the owner or an administrator.
-- Additive only: does not drop or replace any existing policy.
CREATE POLICY "Restrict pigeon photo reads to owner or admin"
ON storage.objects
AS RESTRICTIVE
FOR SELECT
TO authenticated
USING (
  bucket_id <> 'pigeon-photos'
  OR (
    bucket_id = 'pigeon-photos'
    AND (
      public.is_taba_admin()
      OR (
        (storage.foldername(name))[1] = (auth.uid())::text
        AND public.is_taba_approved()
      )
    )
  )
);
