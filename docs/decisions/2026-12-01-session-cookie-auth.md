# Session cookie issued by the server

- **Status:** proposed · **Date:** 2026-12-01 · **Involved:** @behritt · **Ref:** #145, #92, #93, #94
- **Decision:** Replaces the device ID from 0020. `POST /api/v1/accounts` creates the account (ID from the server) and a session: 32 random bytes as token, in the database only as SHA-256 in `sessions.token_hash`. The token goes to the device as cookie `__Host-session` (`HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`, 400 days). `requireAccount` hashes the cookie and looks up `sessions`, without a match it answers 401 and creates nothing. On a 401 the frontend's `accountFetch` creates the account once and retries the request, the app calls `/me` on start. `DELETE /me` deletes the account, its sessions via cascade, and the cookie. Existing accounts were deleted with the migration (test data only).
- **Why:** The secret never reaches JavaScript (XSS) and the database holds no working token. Frontend and `/api` share one origin, so the cookie needs no CORS, and `SameSite=Strict` stops CSRF without a token. Safari's 7-day limit applies to storage written by scripts, not to `HttpOnly` cookies set by the server. A `sessions` table instead of one token per account: several devices can share an account, which is what passkeys need (#94): signing in with a passkey adds a session to the existing account.
- **Rejected:** Keeping the device ID and storing only its hash (stays readable via XSS, Safari's limit stays). Token in a header from `localStorage` (same). JWT (no revocation, "Delete all data" must end the session at once). Client certificates (no usable UI on iOS, no way to move to a new device). Passkeys right away (#94, the anonymous start without registration stays, #49).
- **Caution:** An installed iOS PWA has its own cookies, separate from Safari: installing the app starts a new account until a passkey links the two (#94). A lost cookie means a lost account until then. `POST /accounts` has no rate limit, anyone can create accounts. `Secure` cookies need HTTPS or `localhost`.

```mermaid
sequenceDiagram
  participant A as App
  participant B as Backend
  participant D as DB
  A->>B: GET /api/v1/accounts/me (no cookie)
  B-->>A: 401 account_required
  A->>B: POST /api/v1/accounts
  B->>D: insert account, insert session (sha256(token))
  B-->>A: 201, Set-Cookie __Host-session=token
  A->>B: GET /me, Cookie: __Host-session=token
  B->>D: select session where token_hash = sha256(token)
  B-->>A: 200 { id, createdAt }
  Note over A,D: Later (#94): passkey sign-in on a new device inserts another session for the same account
```
