# Frontend maintenance baseline — 2026-12-02

This is the current structural inventory after UX/UI phases 1–3. See ux-redesign-plan.md for the phased scope and verification gates.

## Measured structure

- 341,574 characters and 6,761 lines in index.html.
- 14 embedded style elements.
- Main inline application script approximately 182 KB.
- 149 traditional function declarations and 120 inline event attributes detected by simple source scans.
- Static single-file PWA using vanilla HTML/CSS/JavaScript. QRCode.js and Supabase JS v2 are loaded from jsDelivr. No React/Vue/Vite build pipeline is present.
- Manifest and Service Worker remain separate production assets; Cloudflare Pages should continue serving the repository root without a build command.

## Data and dependency observations

- Supabase project zntuhivibdibocuarewa uses PostgreSQL 17 and has 32 public tables; RLS is enabled on all 32.
- Pigeon parent relationships are stored in pigeons.father_id and pigeons.mother_id.
- The add-pigeon wizard writes only to the existing pigeons table and existing pigeon-photos storage bucket. Parent relationships use the existing father_id/mother_id columns.
- Pedigree parent assignment continues to use the existing owner pigeon records and the existing parent fields. PDF export reads the rendered tree; no backend changes were required.
- Pigeon profile health and flight tabs read taba_pigeon_health and taba_flight_results, the same models used by the current breeding hub.
- There are overlapping/legacy models for pairings (pairings and taba_breeding_pairs), health (taba_health_records and taba_pigeon_health) and flight results (taba_flight_records and taba_flight_results). Do not merge or migrate these as part of UI work.
- The dashboard reads from existing pigeons, taba_breeding_pairs, taba_calendar_events and taba_breeding_events data. No schema or policy change was required for phases 1–3.

## Safe refactoring rules

1. Preserve existing global function names, DOM IDs, inline handlers and initialization order until regression coverage exists.
2. Do not split the application script into modules in one step.
3. Keep data access owner-scoped and preserve existing Supabase RPCs, Auth, storage and RLS boundaries.
4. Do not add placeholder/sample records to production.
5. Keep the no-build Cloudflare Pages configuration until a real bundler is introduced.
6. Verify each UI phase with syntax checks and authorized test-account flows before claiming full regression coverage.