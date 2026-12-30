# TransitCheck Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Identity Integrity**: Every document written under `/users/{userId}/*` must belong strictly to `request.auth.uid == userId`, with `ownerId` or `userId` matching `request.auth.uid`, and `request.auth.token.email_verified == true`.
2. **Public Catalog Integrity**: Documents in `/routes`, `/holidayExceptions`, `/liveStatuses`, and `/serviceAlerts` must have `isPublic == true` to be read publicly. Only a verified admin (`exists(/databases/$(database)/documents/admins/$(request.auth.uid))` or verified email `purimitlasindhu8@gmail.com`) may write to these global collections.
3. **PII Isolation**: User email addresses and display names live exclusively under `/users/{userId}/profile/{docId}` and are readable only by the owning user.
4. **Strict Keys & Types**: Every `create` validates both `hasAll(...)` and `hasOnly(...)`. Every `update` invokes `isValid[Entity](incoming())`, verifies immutable `ownerId`/`userId`/`createdAt`, enforces `updatedAt == request.time`, and restricts modified fields using `affectedKeys().hasOnly(...)`.
5. **Path Hardening & Bounded Arrays**: Document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars). Strings enforce explicit `.size()` limits. Arrays enforce explicit `.size()` caps (`stops <= 20`, `departures <= 40`, `operatingDays <= 7`) and element type checks on index 0 when non-empty.
6. **Temporal Integrity**: `createdAt == request.time` on create and `updatedAt == request.time` on update.

## 2. The "Dirty Dozen" Malicious Payloads

1. **Identity Spoofing on SavedTrip**: User A attempts to create `/users/userA/savedTrips/trip1` with `userId: "userB"`. -> DENIED.
2. **Cross-User Read of Private Profile**: User B attempts `get` on `/users/userA/profile/info`. -> DENIED.
3. **Shadow Field Injection (Ghost Field)**: Signed-in user updates `/users/userA/routes/r101` adding `isVerified: true`. -> DENIED by `hasOnly`.
4. **Email Spoofing Attack**: Attacker with `email: "purimitlasindhu8@gmail.com"` and `email_verified: false` tries to write `/routes/r101`. -> DENIED by `email_verified == true`.
5. **Non-Admin Official Network Tamper**: Standard verified user tries to cancel `/liveStatuses/r204`. -> DENIED by `isAdmin()`.
6. **Unbounded Array / DoS**: User creates route with 150 `departures`. -> DENIED by `departures.size() <= 40`.
7. **Invalid Value Poisoning on Update**: User updates `delayMinutes` on `/users/userA/liveStatuses/r101` to `"forever"` (string instead of number). -> DENIED by `isValidLiveRouteStatus`.
8. **Path ID Poisoning**: User creates route at `/users/userA/routes/bad$id/extra` or a 200-char ID. -> DENIED by `isValidId`.
9. **Client Timestamp Forgery**: User creates `/users/userA/savedTrips/t1` with `createdAt: Timestamp(2020-01-01)`. -> DENIED by `incoming().createdAt == request.time`.
10. **Immutable Field Overwrite**: User updates `/users/userA/routes/r101` changing `createdAt` or `ownerId`. -> DENIED by immutability checks.
11. **Malformed Date String**: User creates holiday exception with `date: "not-a-date"`. -> DENIED by regex `^\d{4}-\d{2}-\d{2}$`.
12. **Blanket List Abuse**: Attacker runs `list` query on `/users/userA/savedTrips` as User B. -> DENIED by `request.auth.uid == userId && resource.data.userId == request.auth.uid`.
