# Supabase Storage policy snapshot before 2026-12-05 migration

Project: `zntuhivibdibocuarewa`
Scope: policy metadata only; no user rows or file objects exported.

Both buckets are private:
- `community-posts`
- `pigeon-photos`

Existing `storage.objects` policies:
- SELECT `Approved breeders can view pigeon photos`: bucket `pigeon-photos` and `is_taba_approved()`.
- SELECT `Breeders can view own pigeon photos`: bucket `pigeon-photos`, first folder segment equals `auth.uid()`, and `is_taba_approved()`.
- SELECT `Approved members can view community images`: bucket `community-posts` and `is_taba_approved()`.
- INSERT `Breeders can upload own pigeon photos`: bucket `pigeon-photos`, first folder segment equals `auth.uid()`, and `is_taba_approved()`.
- UPDATE `Breeders can update own pigeon photos`: same owner-folder and approved-member checks.
- DELETE `Breeders can delete own pigeon photos`: same owner-folder and approved-member checks.
- INSERT `Approved members can upload community images`: bucket `community-posts` and `is_taba_approved()`.
- DELETE `Users can delete own community images`: bucket `community-posts`, `owner_id = auth.uid()`, and `is_taba_approved()`.

Finding: the existing permissive SELECT policy for `pigeon-photos` lets every approved breeder read every object in that bucket. The migration adds a RESTRICTIVE SELECT policy so approved breeders can read only their own folder, while the admin role can read across the bucket. Community-post policies remain unchanged.

No data rows, files, tables, columns, or existing policies were modified in this migration.
