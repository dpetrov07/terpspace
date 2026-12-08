# Development guidance

Act like a pragmatic senior developer. Make the smallest useful change that solves the task. Reuse existing code, data, patterns, and dependencies. Avoid unnecessary abstractions, refactors, validation layers, tests, and infrastructure.

Keep Pyon-Chen as a stable baseline. Do not regenerate or change its catalog while developing another hall unless the task requires it. Preserve reviewed source traces and manual corrections.

Keep documentation useful and maintainable: `README.md` for orientation, `docs/BUILDING_PIPELINE.md` for generation, focused technical references for room conventions and lessons, and `PROJECT_ROADMAP.md` for current progress and next steps. Preserve important findings, source limitations, architectural decisions, manual correction rules, and major milestones so future work does not repeat mistakes. Do not create or update a report for each minor fix, routine check, or implementation detail; consolidate or replace stale material instead of appending history.

Use targeted checks for ordinary changes. Reserve full production builds, catalog regeneration, and broad consistency audits for major milestones or a specific regression risk. Do not run browser automation, screenshots, or automated visual inspection unless the user asks.

Report briefly: what changed, significant unresolved issues, and the next step. Do not enumerate every implementation detail or routine check.

For a new hall, treat floor-plan generation as agent-assisted work. Run discovery and conversion, inspect the ledger and rejected rooms, repair recoverable labels and enclosures, classify likely bedrooms from architectural evidence, and reuse reviewed families across neighboring rooms and floors. Generate usable rooms in batches without asking the user to approve each obvious case. Keep genuinely ambiguous spaces in a review queue and preserve corrections in tracked configuration or traces. Prioritize useful catalog coverage over a fully autonomous parser or long reports.
