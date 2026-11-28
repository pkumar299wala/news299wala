# News299wala Security Specification & Payload TDD

## 1. Master Data Invariants
1. **Moderation Invariant**: Public readers may ONLY read `news` documents where `status == "approved"`. Reporters can ONLY create `news` documents with `status == "pending"` and `authorUid == request.auth.uid`. Only Admin (`Galaxyscienceacademy@gmail.com` / `pc1034473@gmail.com` / `/admins/{uid}`) may transition `status` to `"approved"` or `"rejected"`.
2. **Ad Control Invariant**: Public readers may ONLY read `ads` documents where `status == "active"`. Only Admin may create, edit, pause, activate, or delete `ads` and `ads_billing`. Reporters and public users cannot create or modify ads.
3. **PII Isolation Invariant**: Reporter mobile numbers, WhatsApp numbers, passcodes, and ID proofs live exclusively in `/reporters_private/{reporterId}` (readable only by Admin or matching bound UID). Ad advertiser billing/mobile records live exclusively in `/ads_billing/{adId}` (readable only by Admin).
4. **Role Escalation Prevention**: Users creating `/users/{uid}` may only assign `role: "public"` unless they present a valid active `/reporter_claims/{claimKey}` document. Self-assignment of `role: "admin"` is strictly denied.
5. **Single-Vote / Single-Like Invariant**: Poll votes (`/news/{newsId}/poll_votes/{uid}`) and Likes (`/news/{newsId}/likes/{uid}`) enforce `voteUid == request.auth.uid` and atomic parent counter update via `getAfter()`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Approve News**: Reporter creates `/news/n1` with `status: "approved"` -> DENIED (`status == "pending"` enforced for non-admin).
2. **Approve Own Pending News**: Reporter updates `/news/n1` changing `status` from `"pending"` to `"approved"` -> DENIED (only Admin may change status).
3. **Read Pending News by Public**: Unauthenticated or other reporter attempts `get` or `list` on `/news` with `status == "pending"` -> DENIED (`resource.data.status == "approved"` enforced in `allow read`).
4. **Reporter Creates Ad**: Signed-in reporter attempts `create` on `/ads/ad1` -> DENIED (`isAdmin()` required).
5. **PII Scraping on Reporters**: Public or another reporter calls `list` or `get` on `/reporters_private` -> DENIED (`isAdmin() || uid == request.auth.uid`).
6. **Billing Scraping on Ads**: Public or reporter calls `list` or `get` on `/ads_billing` -> DENIED (`isAdmin()` only).
7. **Admin Role Spoofing**: User creates `/users/{uid}` with `role: "admin"` -> DENIED (`role == "public"` or valid reporter claim only).
8. **Unverified Email Bypass**: Token with `email: "Galaxyscienceacademy@gmail.com"` and `email_verified: false` attempts admin write -> DENIED (`request.auth.token.email_verified == true` mandatory).
9. **ID Poisoning**: User attempts write to `/news/bad$id..123` with invalid characters or >128 length -> DENIED (`isValidId()` regex guard).
10. **Shadow Ghost Field**: Reporter creates `/news/n2` with extra undocumented field `isVerifiedByGov: true` -> DENIED (`keys().hasOnly(...)` strict schema gate).
11. **Impersonated Author UID**: Reporter creates `/news/n3` with `authorUid: "someone_else"` -> DENIED (`authorUid == request.auth.uid`).
12. **Reporter Claim Enumeration**: Signed-in user calls `list` on `/reporter_claims` -> DENIED (`allow list: if false;`).
