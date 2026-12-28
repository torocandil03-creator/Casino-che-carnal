# Security Spec — Casino Che Carnal

## 1. Data Invariants
1. **Verified Admin Control**: Only `request.auth != null && request.auth.token.email == 'checarnaljose@gmail.com' && request.auth.token.email_verified == true` may modify `casino_config`, `casino_media`, `casino_admin`, create/delete/list `tickets`, or read/list/update/delete `plays`.
2. **No PIN Exposure**: The admin panel PIN (`667170` default, editable in panel) lives exclusively inside `/casino_admin/security`, readable and writable only by the verified admin.
3. **Single-Use QR Tickets**: A ticket in `/tickets/{ticketId}` starts with `status == 'active'`. A public customer may only transition `status` from `'active'` to `'used'` once, and cannot modify `customerName`, `assignedPrizeId`, `allowedGame`, or `createdAt`.
4. **Atomic Play Logging**: A public QR play in `/plays/{playId}` MUST coincide in the same `writeBatch` with transitioning the referenced ticket to `status == 'used'` (enforced via `getAfter()`).
5. **Public Code Gate**: A public-code play in `/plays/{playId}` requires `casino_config/main.publicCodeEnabled == true` and exact match of `publicCodeUsed == casino_config/main.publicPlayCode`.
6. **Strict Timestamp & Boundary Integrity**: All `createdAt`, `updatedAt`, `playedAt`, and `deliveredAt` writes must equal `request.time`. Every string and list has explicit `.size()` bounds.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/casino_config/main` modifying `publicPlayCode`.
2. Authenticated non-admin (`evil@example.com`, verified) write to `/casino_config/main`.
3. Unverified email matching admin (`checarnaljose@gmail.com`, `email_verified: false`) read of `/casino_admin/security`.
4. Public `list` query on `/tickets` attempting to scrape customer names.
5. Public `list` query on `/plays` attempting to inspect play logs.
6. Customer updating `/tickets/T1` with a shadow field `{ isAdmin: true }`.
7. Customer updating `/tickets/T1` changing `assignedPrizeId` or `customerName`.
8. Customer replaying an already-used ticket (`status: 'used'` -> `'used'`).
9. Customer creating `/plays/P1` with `mode: 'qr'` without atomically updating `/tickets/T1` to `'used'`.
10. Customer creating `/plays/P2` with `mode: 'public'` when `publicCodeEnabled` is `false` or wrong `publicCodeUsed`.
11. Resource poisoning: creating a `/plays/P3` with `customerName` longer than 80 chars or invalid ID (`'a'.repeat(200)`).
12. Timestamp spoofing: creating `/plays/P4` with a forged client `playedAt` instead of `request.time`.
