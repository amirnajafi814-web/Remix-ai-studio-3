# Security Specification — Remix Studio Firestore

## Phase 0: Data Invariants
1. **Strict Owner Isolation (PII & Projects):** A user may only `get`, `create`, `update`, `delete`, and `list` documents under `/users/{userId}` where `userId == request.auth.uid`. Unauthenticated callers and other signed-in users are denied.
2. **Verified Email on Writes:** All client writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Identity & Timestamps:** `uid`, `ownerId`, `projectId`, `snapshotId`, and `createdAt` can never change on update. `createdAt` must equal `request.time` on create; `updatedAt` must equal `request.time` on create and update.
4. **Parent Gate for Snapshots:** A snapshot under `/users/{userId}/projects/{projectId}/snapshots/{snapshotId}` cannot be created or modified unless the parent project exists and its `ownerId == request.auth.uid`.
5. **Bounded Payload & No Shadow Fields:** Every document enforces `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, strict ID regex (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars), and string/number bounds.

## The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-user profile read:** User B calls `get /users/userA`.
2. **Cross-user project list:** User B calls `list /users/userA/projects`.
3. **Unverified email write:** User with `email_verified: false` creates `/users/userA/projects/p1`.
4. **Identity spoofing on create:** User A creates `/users/userA/projects/p1` with `ownerId: "userB"`.
5. **Shadow field injection:** User A creates `/users/userA` with extra field `isAdmin: true`.
6. **Immutable field tampering:** User A updates `/users/userA/projects/p1` changing `ownerId` or `createdAt`.
7. **Timestamp spoofing:** User A creates `/users/userA/projects/p1` with client-forged `createdAt: "2020-01-01T00:00:00Z"`.
8. **ID poisoning:** User A creates `/users/userA/projects/../../admin$bad` or a 200-char ID.
9. **Type/value poisoning on update:** User A updates `name` to a number `12345` or a 500-char string.
10. **Invalid enum injection:** User A updates `aspectRatio` to `"21:9"` or `channelMode` to `"unknown_mode"`.
11. **Orphaned snapshot write:** User A creates `/users/userA/projects/missing/snapshots/s1` when parent project does not exist.
12. **Blanket root access:** Any user reads or writes `/settings/global` or any unlisted collection.

## Red Team Review Summary
- Global safety net catch-all denies all unlisted paths (`match /{document=**} { allow read, write: if false; }`).
- Zero `isSignedIn()` blanket reads or client-delegated `list` queries.
- All `allow update` blocks begin with `isValid[Entity](incoming())` and partition mutations via `affectedKeys().hasOnly(...)`.
- No `incoming()` or `request.resource` referenced inside `allow read` or `allow delete`.
- No `admin` role or privilege-escalation surface exists in this app.
