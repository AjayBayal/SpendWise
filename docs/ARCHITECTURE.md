# SpendWise — System Architecture

Status: Proposed architecture | Version: 0.1 | Companion: REQUIREMENTS.md

## 1. Strategy
Architecture-first planning, frontend-first implementation. Use a modular monolith and offline-first data model without prematurely building the server. Define interfaces and financial rules before frontend work, then develop against mock repositories. Replace repository implementations rather than rewriting screens when SQLite and REST APIs arrive. Avoid microservices and speculative abstraction.

## 2. Target architecture
```mermaid
flowchart TD
 UI[Expo Router screens and reusable UI] --> APP[Feature controllers and use cases]
 APP --> DOMAIN[Financial domain rules and validation]
 APP --> PORTS[Repository interfaces]
 PORTS --> MOCK[Phase 1-2: Mock repositories]
 PORTS --> LOCAL[Phase 3+: SQLite repositories]
 LOCAL --> SYNC[Phase 5: Sync outbox and worker]
 SYNC --> API[HTTPS Django REST API]
 API --> SERVICES[Domain services and authorization]
 SERVICES --> PG[Neon PostgreSQL]
 SERVICES --> EXT[Phase 6: Optional external providers]
```
The mock and SQLite repositories are alternative implementations, not independent sources of truth. Once persistent storage is introduced, local SQLite is the UI's primary read source. Server validates synchronized writes and owns authoritative cloud state. Credentials are stored separately using secure storage.

## 3. Technology decisions
- React Native, Expo, TypeScript, Expo Router; StyleSheet with typed theme tokens; Zustand for UI/session state, React Hook Form and Zod for forms, Lucide React Native icons.
- Local persistence: Expo SQLite; Expo SecureStore for small secrets, not the ledger. Validate encryption and app lock requirements before storing real data.
- Server (later): Django REST Framework modular monolith, PostgreSQL hosted on Neon, HTTPS, token-based authentication with secure refresh lifecycle. Axios or a single typed HTTP client behind repository/sync boundaries.
- External services (later): AI, authorized Gmail OAuth, approved bill providers, speech recognition, Expo notifications/FCM as applicable. Do not embed private service keys in mobile code.
- Pin compatible package versions during initialization; select Expo SDK supported by the actual development environment. Native features may require a development build rather than Expo Go.

## 4. Proposed repository layout
```text
SpendWise/
  AGENTS.md
  README.md
  design/
    light/
    dark/
    brand/
    SpendWise-UI.pdf
  docs/
    REQUIREMENTS.md
    ARCHITECTURE.md
    BUSINESS_RULES.md
    DATABASE_SCHEMA.md
    API_CONTRACT.md
    SECURITY.md
    DESIGN_SYSTEM.md
    SCREEN_MAP.md
    TESTING_STRATEGY.md
    DEVELOPMENT_ROADMAP.md
  mobile/                 # initialize in phase 1
    src/
      app/                # route entry points only
      components/         # reusable UI primitives
      features/           # feature screens, hooks and view models
      domain/             # entities, financial rules, use cases
      repositories/       # interfaces and mock/local implementations
      database/           # phase 3 migrations and SQLite access
      services/           # later sync, HTTP and integrations
      store/              # UI/session preferences, not ledger truth
      theme/
      types/
      utils/
    assets/brand/
    tests/
  backend/                # initialize in phase 4
```
Adapt the generated Expo Router root convention rather than creating two competing app directories. Keep routes thin. Feature modules may depend on shared UI and domain interfaces; domain does not import React Native, SQLite or HTTP.

## 5. Frontend implementation contract
Use the 31 pairs of screen references and master PDF as visual guidance. Do not render full-screen reference images as UI. Build native controls, charts and accessible interactions. Shared light/dark/system theme: light background #F8FAFC, card #FFFFFF, primary text #0F172A, secondary #64748B, accent #0D9488, border #E2E8F0; dark background #0B1120, card #162032, elevated #1E293B, primary text #F8FAFC, secondary #94A3B8, accent #2DD4BF, border #334155. Proposed Inter typography, 20 dp horizontal padding, 16 dp cards, 12 dp buttons and 48 dp primary controls; verify against references and accessibility. Copy verified PNG assets from design/brand/ to mobile/assets/brand/. Verify dimensions, transparency and contrast; use splash logo on a suitable light background or provide a separate dark asset. Android adaptive icon may need additional foreground/background configuration.

Use a navigation hierarchy with demo entry and main app groups. Home, Activity, Add, Bills and More form the bottom bar. Add opens a shared action sheet, and Accounts is reachable from Home and More. Every mock screen uses the same fixture dataset and domain operations. Store no real financial records during demo phase. No API credentials or real authorization prompts in phase 1–2.

## 6. Data architecture (design now, implement later)
Define typed entities for user/profile, financial accounts, categories, transactions, ledger postings, billers/bills, subscriptions, budgets, savings goals, notification preferences and sync metadata. Use client-generated UUIDs, integer paise, explicit timestamps, ownership identifiers and revision numbers where appropriate. Financial actions write balanced postings or equivalent explicitly validated ledger entries; transfers and repayments must not inflate expense totals. Derived balances and analytics come from the ledger, not independently editable counters. Details and constraints belong in DATABASE_SCHEMA.md and BUSINESS_RULES.md.

Phase 3: SQLite migrations, transactions, indexes, constraints and fixture-to-real-data separation. Phase 4: PostgreSQL schema and server authorization, validated independently. Phase 5: migrate/link local records explicitly, preserve stable IDs and prevent duplicate imports. Use outbox mutations with idempotency keys, server revisions, cursor-based pull and tombstones. Do not use last-write-wins for conflicting financial amounts; reject or surface conflicts and reconcile atomically. Test interrupted sync and retry behavior.

## 7. Integration boundaries
Biller adapters expose supported providers, required identifiers, bill retrieval and normalized status. Provider coverage and access are unverified; manual bill entry remains the default fallback. Do not scrape private portals or collect banking credentials. Gmail is opt-in via authorized OAuth with minimal approved scopes; parse drafts, deduplicate and confirm before posting. AI and voice use structured drafts, validation and explicit confirmation. No SMS permissions or reading. External API failures never block core tracking.

## 8. Security boundaries
Backend enforces user ownership on every object; database never exposed directly to mobile. Use HTTPS, secure token storage, scoped integration consent, redacted logging, rate limits and secret management. Encrypt sensitive local data using a verified approach before production; SecureStore alone does not encrypt SQLite. Support revoke/disconnect, data export and deletion. Validate backup/recovery and local data behavior on logout. No real secrets in fixtures, screenshots or Git.

## 9. Implementation gates
- Phase 0: review documents and inspect design assets; no application code required.
- Phase 1: initialize Expo, set lint/type checks, theme, reusable components, routes and mock repository contracts. Verify on Android.
- Phase 2: implement all frontend screens in feature groups, test mock interactions and both themes. No backend initialization or external API dependency.
- Phase 3: replace mock repository with SQLite for real local use; implement tested financial rules and durable storage. Keep UI contracts stable.
- Phase 4: implement backend and PostgreSQL, auth, API and automated tests independently.
- Phase 5: connect app to backend via sync and auth; test ownership, conflicts, recovery and offline operation.
- Phase 6: add approved external services incrementally, validate cost and privacy.
- Phase 7: device regression, release builds, backup and migration checks.

## Approved Phase 1 decisions

- Expo Router with strict TypeScript and one shared screen tree. Zustand holds demo session and UI state. Only the Light/Dark/System preference persists. The financial fixture repository remains in memory.
- Repository interfaces isolate the data source. Journal amounts use integer paise. The business rules define balance projections, required posting accounts, reporting time, forecast and allowance semantics, and atomic linked record updates.
- Use supplied brand assets and preserve originals. Phase 1 delivers the Foundation shell and fixture preview; the complete screen set belongs to phase 2.

## 10. Tradeoffs and unresolved decisions
Frontend-first allows rapid design review but may hide data complexity; use domain types and consistent fixtures from day one. Avoid developing all integration details before access is established. Exact API endpoints, migrations, provider approvals, hosting, package versions, encryption and conflict UX are not finalized. No actual reference PNG/PDF inspection or runtime testing was performed in preparing this draft; Codex must inspect project files and report conflicts before coding. Treat this as a living architecture, and document changes rather than silently deviating.
