# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **PII Isolation**: No email, phone number, or private identity data is stored in `public_profiles`, `speed_records`, or `match_results`.
2. **Ownership Integrity & Null-Safe Gets**: Every write to `public_profiles/{userId}` requires `request.auth.uid == userId` and `incoming().uid == request.auth.uid`. Owner `get` on `public_profiles/{userId}` safely handles nonexistent first-time profiles, while non-owner `get` checks `resource != null && existing().isPublic == true`.
3. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
4. **Immutable Temporal Stamps**: `createdAt` must equal `request.time` on creation and can never change on update. `updatedAt` must equal `request.time` on updates.
5. **Strict Key Allowlisting, Integer Bounds & Text Hygiene**: All strings enforce `.size()` limits and block ASCII control chars and Unicode bidirectional override characters; `categoryId` is strictly allowlisted to the 14 game categories; all numeric fields enforce `is int`, valid game ranges (`gamesWon <= gamesPlayed`, `bestGuessTimeMs == 0 || >= 500`, `points <= 12`); no extra shadow fields are permitted.
6. **Query Enforcer & Quota Guard**: Every `allow list` rule enforces `request.query.limit != null && request.query.limit <= 100` alongside `resource.data.isPublic == true || (isSignedIn() && resource.data.ownerId == request.auth.uid)` (or `uid == request.auth.uid`) to prevent both unauthorized scraping and quota exhaustion.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Identity Spoofing on SpeedRecord**: `{ ownerId: "victim_uid", playerName: "Ali", ... }` -> DENIED (`ownerId != request.auth.uid`).
2. **Shadow Field Injection on PublicProfile**: `{ uid, displayName, ..., isAdmin: true }` -> DENIED (`hasOnly` rejects `isAdmin`).
3. **Unverified Email Write**: Authenticated token with `email_verified: false` creating a `speed_records` entry -> DENIED (`isVerifiedUser()` fails).
4. **Client-Spoofed Timestamp**: `{ ..., createdAt: "2020-01-01T00:00:00Z" }` -> DENIED (`createdAt != request.time`).
5. **ID Poisoning**: Creating `/speed_records/invalid$$id..with..1500chars` -> DENIED (`isValidId` fails).
6. **Denial-of-Wallet String Overflow**: Creating `speed_records` with `word` of 5000 chars -> DENIED (`word.size() <= 100` fails).
7. **Invalid Difficulty Enum**: `{ ..., difficulty: "impossible_hack" }` -> DENIED (`difficulty in ['easy', 'medium', 'hard']` fails).
8. **Impossible Duration Cheating**: `{ ..., durationMs: -50 }` or `durationMs: 0` -> DENIED (`durationMs >= 500 && durationMs <= 300000`).
9. **Immutable Field Mutation**: Updating `public_profiles/{uid}` to alter `createdAt` or `uid` -> DENIED (`affectedKeys().hasOnly(...)` & immutability check).
10. **Cross-User Deletion**: User B attempting to delete User A's `match_results/{matchId}` -> DENIED (`existing().ownerId == request.auth.uid` fails).
11. **Private Record Scraping via List**: Listing `speed_records` without filtering `isPublic == true` when another user's private record (`isPublic: false`) exists -> DENIED (`resource.data.isPublic == true || resource.data.ownerId == request.auth.uid`).
12. **Mutation of Terminal SpeedRecord**: Attempting `update` on `speed_records/{recordId}` to change `durationMs` or `points` -> DENIED (`allow update` only permits owner toggling `isPublic` via strict `affectedKeys().hasOnly(['isPublic'])`, blocking any score/time tampering).
