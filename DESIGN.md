# Design Direction (Draft without user-supplied brand guide)

## Product Identity
Academic assessment workbench built around the real `StudentPerformanceFactors.csv` dataset (6,607 student records, 20 variables). Designed for educators, counselors, and students to test what-if scenarios, inspect factor correlations, and explore raw records.

## Dials
- **ENERGY**: 2 (Balanced) — calm academic authority with clear numerical hierarchy.
- **RHYTHM**: 2 (Consistent with purposeful breaks) — asymmetric two-column simulator, editorial chart sections with question-driven headers, and a dense tabular explorer.
- **MOTION**: 1 (Calm) — crisp hover/focus states and smooth 150ms bar/value transitions only; zero decorative loops or floating animations.

## Decision Log (R-31)
- **Palette**: Warm paper neutral (`#F6F3EC` light / `#14191D` dark), ivory/slate elevated surfaces (`#FFFFFF` / `#1D242A`), ink text (`#1A232C` / `#F0F2F4`), one forest-teal primary accent (`#145A52` light / `#4DB8A8` dark) for positive impact and primary actions, and terracotta (`#B44B27` light / `#E88B68` dark) strictly for negative score deltas. Chosen to resemble a printed academic gradebook rather than generic SaaS blue-purple gradients.
- **Typography**: `Newsreader` serif for page title and the large predicted score figure (evokes academic reports), `Plus Jakarta Sans` for Indonesian/English UI controls and body text (high legibility at small sizes), and `IBM Plex Mono` strictly for tabular numbers (`tabular-nums`) so digits align cleanly during live slider adjustments.
- **Layout**: Built around the three real user jobs (Score Simulator, Factor Analysis, Data Explorer) navigated via a compact single-row top bar instead of a scaffold sidebar and four-stat-card template.
- **Border Radius & Elevation**: Small, consistent radii (`6px` inputs/buttons, `10px` panels) and crisp `1px` borders with subtle shadow only on the sticky prediction readout panel to anchor the user's focal point.
- **Theme Support**: Working Light/Dark toggle persisted in `localStorage` and verified for WCAG AA contrast in both modes.
