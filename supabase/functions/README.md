# Supabase Edge Functions

This directory contains the exact source files fetched from the active Supabase project on 2026-12-02. The GitHub copies were compared byte-for-byte with the fetched live sources after commit.

| Function | Live version at sync | JWT verification | Supabase source SHA-256 |
| --- | ---: | --- | --- |
| taba-register | 14 | disabled | `845bdc8ce457eb4bc5b6cfc49fbad45ebec859a66933be3d4cb53d6f1197bffb` |
| taba-invite-with-code | 9 | enabled | `eaf48b195ec0cd1862288acab09d4210399a6b05fefb155df53fb3d7c6d4d7c8` |
| taba-admin | 22 | enabled | `8f32ec1b70928fb6993db3e212ad0e1f2815469a8e1370e01c34f5ed1682cd1a` |
| taba-send-push | 8 | disabled | `c4d85e2847accce146ac027d381f905f522fcd6bbeafedc36accb428e1c90177` |

## Deployment safety

- Do not deploy a function merely because its source is present here. Review the diff against the live source and run the relevant regression checks first.
- Preserve the current JWT settings. In particular, `taba-register` and `taba-send-push` intentionally have JWT verification disabled and perform their own request validation; the other two require JWT verification.
- `taba-send-push` additionally requires the `TABA_PUSH_CRON_SECRET` header and VAPID secrets.
- `taba-register` and `taba-admin` use Supabase server-side credentials. Never commit secrets.
- The legacy `taba-invite-with-code` endpoint intentionally returns HTTP 410; keep it only for compatibility unless its callers have been confirmed removed.
- The repository does not yet contain a reconciled `supabase/config.toml` or the complete historical migration set. Do not run a broad `supabase db push` until migration history has been recovered and compared with the remote project.

## Expected layout

```text
supabase/
  functions/
    taba-admin/index.ts
    taba-invite-with-code/index.ts
    taba-register/index.ts
    taba-send-push/index.ts
  migrations/
```
