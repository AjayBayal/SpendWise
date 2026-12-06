# SpendWise — Security and privacy

Status: design baseline; not a security certification. Personal finance records are sensitive. No SMS access or permission in any build.

## Trust boundaries and threats
| Risk | Control |
|---|---|
| Lost phone / shared device | Optional device authentication app lock, verified encrypted database, OS secure storage; test lock/recovery |
| Exposed tokens or API keys | SecureStore for small client secrets; server environment/secret manager for provider keys; no secrets in Git or bundle |
| Cross-user access | Owner-scoped queries and authorization on every endpoint, including exports and sync; test object-level isolation |
| Duplicate or malicious writes | Domain validation, atomic transactions, idempotency, revision checks, rate limits |
| Email or AI data leakage | Explicit consent, minimum scopes/data, structured drafts, redacted logs, no raw content retention by default |
| Tampered transport | HTTPS, normal platform certificate validation; never disable verification |
| Sensitive notifications | Generic lock-screen text by default; details only after app unlock |
| Dependency compromise | Lockfiles, version review, audit, patch process; verify native permission manifests |

## By phase
1–2: fictional fixtures only; mock login clearly marked demo; no real credentials, OAuth, email, SMS, microphone permission or API calls. Avoid collecting personal financial data until local controls tested.
3: verified SQLite encryption approach (platform/library compatibility and backup strategy); SecureStore is not database encryption. App lock is not equivalent to encryption. Prevent sensitive logs; isolate demo data. Assess screenshot/app-switcher privacy and document limitations. Local deletion and export confirmation. If encryption unavailable, restrict to test data until risk accepted.
4–5: production auth design, short-lived access token, rotating refresh token, secure storage, logout/revocation, session expiration, brute-force protection, secure password hashing if passwords used. Database private credentials only on backend, TLS to Neon, least-privilege roles. Separate development and production. Backup/restore and account recovery tested. Logout prompts user about pending sync and local data removal; never silently discard unsynced records.
6: optional integrations disabled by default. Gmail OAuth use least approved scopes; validate consent screen, verification, token storage, revocation and provider requirements before enabling. Do not scrape private bill portals, ask for bank passwords, OTPs, UPI PINs or card CVV. Authorized Bharat Connect provider access only; manual fallback. Microphone permission only on explicit voice action, explain cloud processing if used. AI output untrusted; validate against schema; no autonomous writes or payments. Treat email contents and provider responses as untrusted data, not instructions. External providers get minimum required data; disclose retention and cost; opt-out available.
7: review Android permissions, dependency vulnerabilities, release signing, backup rules, sensitive screenshots/logs, export leakage and privacy controls. No high-severity unresolved issues for real financial data.

## Data lifecycle
Collect only necessary fields; mask biller/customer references in UI; protected storage for full values. Never collect full card number/CVV or payment credentials. Log request IDs and error codes, not descriptions, tokens, identifiers or financial payloads. Exports generated locally where possible; warn user that exported files may be unencrypted and remain outside app control. User can disconnect integrations, revoke tokens, delete drafts and request account/data deletion. Define retention, backup deletion window and audit minimization before production; communicate actual limits rather than promising instant removal from backups. Verify applicable India privacy and provider rules before public release; legal compliance not established in this draft.

## Release checklist
- [ ] Permission audit confirms no SMS permissions.
- [ ] Secrets absent from repository, logs and application bundle.
- [ ] Encryption, app lock, logout and local deletion tested on Android.
- [ ] Cross-user access denied for each endpoint and sync.
- [ ] OAuth revoke/disconnect and failed refresh tested.
- [ ] Backup recovery and deletion lifecycle documented and tested.
- [ ] Third-party access, privacy notices and cost limits verified.
