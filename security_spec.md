# Security Spec — CISCO Tutors Firestore Rules

## Data Invariants
1. Every document inside `/users/{userId}/*` MUST have `ownerId == request.auth.uid == userId`, with `request.auth.token.email_verified == true`.
2. Unverified users (`email_verified == false`) and unauthenticated callers are denied all reads and writes.
3. No document stores base64 image blobs, secrets, or arbitrary shadow fields (`hasAll` + `hasOnly` enforced on every `create`, `affectedKeys().hasOnly(...)` on every `update`).
4. `ownerId` and `createdAt` are immutable once written; `createdAt` and `updatedAt` MUST equal `request.time`.
5. All wildcard IDs match `^[a-zA-Z0-9_\-]+$` and are `<= 128` characters.
6. Admin escape hatch requires `request.auth.token.email_verified == true` and either the bootstrapped admin email (`francissomto2000@gmail.com`) or membership in `/admins/{uid}`.

## Dirty Dozen Test Payloads
1. Unauthenticated read of `/users/u1/products/sw-odoo` → `PERMISSION_DENIED`.
2. Unverified email spoof (`email: "francissomto2000@gmail.com", email_verified: false`) writing `/users/u1/products/sw-odoo` → `PERMISSION_DENIED`.
3. Cross-user read: user `u2` reading `/users/u1/brandProfile/main` → `PERMISSION_DENIED`.
4. Cross-user list scraping: user `u2` listing `/users/u1/products` → `PERMISSION_DENIED`.
5. Shadow field on create: adding `isAdmin: true` to a `Product` document → `PERMISSION_DENIED`.
6. Owner spoofing on create: setting `ownerId: "u1"` while signed in as `u2` → `PERMISSION_DENIED`.
7. Owner hijack on update: changing `ownerId` on an existing `Campaign` → `PERMISSION_DENIED`.
8. Invalid ID poisoning: creating `/users/u1/products/bad id with spaces` or 200-char ID → `PERMISSION_DENIED`.
9. Client-spoofed timestamp: setting `createdAt` to a past timestamp instead of `request.time` → `PERMISSION_DENIED`.
10. Unbounded/oversized string: `summary` of length 2000 on `FactCheckLog` → `PERMISSION_DENIED`.
11. Value poisoning on update: changing `price` from number `85000` to string `"85000"` → `PERMISSION_DENIED`.
12. Terminal state mutation: updating a `Campaign` whose existing `status == 'stopped'` as a non-admin → `PERMISSION_DENIED`.
