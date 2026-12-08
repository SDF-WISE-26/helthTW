# Accounts

Anonymous account without registration, see decision `2026-12-01-session-cookie-auth.md`.

- Opening the app creates an account for the device, without name, email or phone.
- Every request carries the device's session cookie. Without a valid session the backend answers 401.
- The device cannot read the session, and the server stores only its hash.
- An account can have several sessions, one per device, so a passkey (#94) can add devices.
- The same device always keeps the same account, until its data is deleted.
- An account can store one profession, which its owner can read, change or clear.
- "Delete all data" in the settings deletes the account, its sessions and every record that belongs to it, on the server and on the device.

## Accepted limits

- An installed iOS PWA has its own cookies: installing the app starts a new account until passkeys (#94) link devices.
- Without a passkey, a lost cookie means a lost account.
- Creating accounts has no rate limit.
