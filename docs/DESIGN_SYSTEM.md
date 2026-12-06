# SpendWise — Design system

Baseline from agreed design direction. Actual PNG/PDF references must be inspected in project before coding. Prefer accessible functional native UI over reproducing tiny or inconsistent mockup text. One component implementation, three appearance choices (light/dark/system).

## Tokens
| Semantic token | Light | Dark |
|---|---|---|
| background | #F8FAFC | #0B1120 |
| surface/card | #FFFFFF | #162032 |
| elevated | #FFFFFF | #1E293B |
| textPrimary | #0F172A | #F8FAFC |
| textSecondary | #64748B | #94A3B8 |
| accent | #0D9488 | #2DD4BF |
| border | #E2E8F0 | #334155 |
| income | #16A34A | #4ADE80 |
| expense/error | #DC2626 | #F87171 |
| warning | #F59E0B | #FBBF24 |

These are brand/base tokens, not guaranteed contrast-safe text/background combinations. Derive accessible onAccent, semantic text and disabled/focus variants after checking contrast (target WCAG AA: 4.5:1 normal text, 3:1 large text and applicable nontext UI). Do not assume white text on light teal passes. Use icon/label/sign with status colors. Charts must distinguish series beyond color.

## Layout and typography
Reference width 390 dp, responsive to actual device. 4 dp spacing scale: 4/8/12/16/20/24/32/40. Screen padding 20 dp, card radius 16, button/input radius 12, minimum touch target 48 dp. Use safe areas, scrollable content, keyboard avoidance, bottom navigation inset, no fixed image-sized canvas. Inter if available and licensed; use platform sans-serif fallback. Proposed sizes: display balance 32/40 semibold, page heading 24/32 semibold, section 18/24 semibold, body 14–16/20–24, caption 12/16. Honor system font scaling; allow wrap and avoid truncating money. Tabular numerals if supported. Format INR with Indian grouping and accessible labels.

## Components
`Screen`, `AppHeader`, `BottomNav`, `Card`, `Button`, `IconButton`, `TextField`, `MoneyField`, `SelectField`, `DateField`, `SegmentedControl`, `Chip`, `TransactionRow`, `AccountCard`, `BalanceSummary`, `ProgressBar`, `ChartCard`, `EmptyState`, `Skeleton`, `ErrorState`, `ConfirmDialog`, `Sheet`, `Toast`, `StatusLabel`. Use typed variants and theme hooks, not inline duplicated palettes. Buttons include loading/disabled/pressed states; fields show inline validation and label; destructive actions require confirmation. Lucide icons with consistent 20–24 dp stroke style. All actionable controls need labels/roles and meaningful responses.

## Brand assets
Source files `design/brand/logo-light.png`, `logo-dark.png`, `app-icon.png`, `splash-logo.png`. Copy validated assets to `mobile/assets/brand/`. Verify actual PNG signatures, transparency, dimensions, cropping and contrast (do not assume generated files are 1024 px). App icon should be 1024 square with symbol safe padding; use opaque background for standard launcher icon and separate adaptive foreground if necessary. Splash asset must match configured background; dark wordmark requires light background or separate dark variant. Do not render Canva reference screenshots as app UI. Original files remain unchanged; document any derived production assets.

## Screen implementation standard
Inspect matching light/dark screenshots, record layout and discrepancies in SCREEN_MAP.md. Build shared components before feature-specific ones. Use same dataset across screens; screenshot balances are not financial truth. Include empty/loading/error/offline/demo states. Verify 360/390/430 dp widths and increased font size, Android back, keyboard, long labels and touch target size. Phase 1 persists only the appearance preference. System mode follows OS, explicit mode overrides. Use the supplied wordmarks, a light splash background, and derived 1024 × 1024 opaque launcher and adaptive icon assets under mobile/assets/brand/. No flash of wrong theme where feasible. Use theme-aware status/navigation bars. Never make two copies of a screen for themes.
