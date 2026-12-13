# Security Specification — Dhanya Enterprises Firestore

## 1. Data Invariants
1. **Default Deny**: All unmatched paths in Firestore are explicitly denied (`allow read, write: if false`).
2. **PII Isolation**: `/citizenProfiles/{uid}` contains PII (`phone`, `email`). Only the owning user (`request.auth.uid == uid`) or a verified admin (`email == 'manuberambadi@gmail.com' && email_verified == true` or doc in `/admins/{uid}`) may read/list.
3. **No Self-Assigned Roles**: `CitizenProfile.role` must equal `'citizen'` and is immutable. `/admins/{uid}` is never client-writable.
4. **Application Integrity & State Locking**: Citizens can only create `/applications/{batchId}` if their `/citizenProfiles/{uid}` exists, `ownerUid == request.auth.uid`, and `status == 'pending'`. Only verified admins can transition `status` (`pending` <-> `completed`).
5. **Strict Schema & Size Guards**: Every document uses `hasAll` + `hasOnly`, string `.size()` limits, `isValidId()` on document IDs, bounded `fileNames.size() <= 6`, and `request.time` for `createdAt`/`updatedAt`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read on `/citizenProfiles/user123`.
2. Signed-in user A reading `/citizenProfiles/userB`.
3. Signed-in user A querying `collection('citizenProfiles')` without `where('uid', '==', auth.uid)`.
4. Unverified email user (`email_verified == false`) attempting admin read even with admin email string.
5. Citizen creating `/citizenProfiles/{uid}` with `role: "admin"` (privilege escalation).
6. Citizen adding a shadow field `isVerified: true` to `/citizenProfiles/{uid}`.
7. Citizen updating immutable `uid`, `email`, `role`, or `createdAt` on `/citizenProfiles/{uid}`.
8. Client submitting `/applications/{batchId}` with fake `createdAt` instead of `request.time`.
9. Client creating `/applications/{batchId}` with `ownerUid` set to another user's UID.
10. Client creating `/applications/{batchId}` with `status: "completed"` pre-approved.
11. Client injecting oversized `batchId` (>128 chars) or `fileNames` array with >6 items.
12. Non-admin citizen attempting to write or delete `/portalConfig/main` or `/admins/{uid}`.
