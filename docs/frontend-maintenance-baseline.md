# Frontend maintenance baseline — 2026-12-02

This is a read-only structural inventory of the current production-branch `index.html`. No application code was changed as part of this audit.

## Measured structure

- 292,344 characters and 6,130 lines
- 11 embedded CSS blocks (about 87 KB combined)
- 3 script tags: 2 external dependencies and 1 inline application script
- Inline application script: about 162 KB
- 128 traditional function declarations and 16 top-level arrow-function declarations detected by a simple source scan
- 96 inline HTML event attributes detected
- The external dependencies are QRCode.js 1.0.0 and Supabase JS v2 from jsDelivr

## Important observations

- The application is currently a single-file static PWA. Cloudflare Pages correctly serves the repository root without a build step.
- The inline application code is coupled to global functions and inline event handlers. Moving code into ES modules or separate files without first preserving those globals and initialization order could break existing UI flows.
- The string `id="treeview"` appears once in the static document and once inside generated PDF markup. This is not, by itself, evidence of two simultaneously mounted duplicate DOM IDs.
- The existing Service Worker and PWA manifest are separate files and must remain part of the production shell.

## Safe refactoring sequence

1. Capture the current public page, authentication, registration, invitation, pigeon CRUD, pedigree, breeder directory, messaging, community, market, calendar, notifications, admin, and push-notification flows as a regression checklist.
2. Add repeatable smoke tests for the static page and key flows before changing script boundaries.
3. Separate CSS and JavaScript into files in small groups while preserving global function names, DOM IDs, event handlers, and execution order.
4. Verify the app against the same Supabase project in a non-production test account before each production deployment.
5. Keep the existing Cloudflare Pages root output and no-build configuration until an actual build system is introduced.

Do not attempt a one-shot rewrite of the 6,000-line page. The objective is maintainability with behavior preservation, not a framework migration.
