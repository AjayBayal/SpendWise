# SpendWise mobile

The Phase 1 Expo app uses fictional journals in memory. The appearance preference is stored locally.

Run the app and checks from this folder. See the [project README](../README.md) for Android setup.

- `npm.cmd start` starts Metro.
- `npm.cmd run typecheck` checks strict TypeScript.
- `npm.cmd run lint` checks the source.
- `npm.cmd test` runs the Phase 1 domain, preference, and navigation contract tests.
- `npx.cmd expo install --check` verifies SDK package versions.

`src/app/` contains Expo Router entry points. `src/features/` contains screens, `src/components/` contains reusable controls, and `src/theme/` contains tokens and preference logic. `src/domain/` and `src/repositories/` contain the financial model and in-memory adapter. Brand files under `assets/brand/` come from the supplied design assets.
