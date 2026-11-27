PCPL MUMBAI ENGINEER APPLICATION - SOURCE CODE

Application display version: App v9
Published Sites version: 12
Source commit: 6570377b72dcd08c92e26ed985943d45c799cf1d
Source snapshot: 07 November 2026

This is developer source code for the hosted engineer application.
It is not an installer or update for the Windows Allocation/MIS software.
Do not extract it over the working office software folder.

Included features:
- PCPL engineer mobile-number/PIN login and office administrator account.
- Office assignment import and reassignment of pending, unreserved cases.
- Submitted visits and in-progress photo uploads retained during reassignment.
- Editable site address and separate landmark; original office address retained.
- Editable construction stage and individual construction-work stages.
- Camera photos stamped with LAT/LONG, date/time in IST and GPS accuracy.
- Explicit GPS-unavailable marking when permission or location is unavailable.
- Gallery photos are not assigned fabricated capture coordinates or times.
- Offline drafts, compressed photo storage, upload retry and office receipt.

Important source folders:
public/visit-v8.js       Form UI, editable fields, camera and photo stamp code.
public/sync-core.js      Offline storage and upload queue.
public/sw.js             Offline app shell and background retry.
app/api/                Authentication, assignments, photos and visit endpoints.
lib/pcpl-auth.ts         Account access and visit ownership checks.
db/ and drizzle/        Database schema and schema-only migrations.
tests/                  Six automated test files.

The JavaScript filename visit-v8.js is retained for compatibility; the
visible app version and service-worker cache identify this update as v9.

Developer prerequisites:
Node.js >=22.13.0 and pnpm 11.25.0; the project uses Vinext/Vite,
Cloudflare Workers, D1 and R2. See the included README.md for the existing
Sites development/build workflow. Hosting secrets and bindings must be
configured separately by the authorised developer. The hosting manifest
identifies the existing Mumbai Site; do not publish to another project by
silently changing its identity. A normal static website/FTP upload does not
provide the database, photo storage or API required by this application.

Validation completed: node --test tests/*.test.mjs (six files passed),
JavaScript syntax checks and production build. Physical camera and phone
location permission behaviour still requires device testing.

Excluded: customer databases, uploaded visit photos, reference photographs,
passwords/PINs, tokens, local development state, Git history, installed
node_modules and compiled deployment output. Live customer records remain
in the current running system. This ZIP does not back them up.
