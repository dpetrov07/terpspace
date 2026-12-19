# Development guidance

Act like a pragmatic senior developer. Make the smallest useful change that solves the task. Reuse existing code, data, patterns, and dependencies. Avoid unnecessary abstractions, refactors, validation layers, tests, and infrastructure.

Keep Pyon-Chen as a stable baseline. Do not regenerate or change its catalog while developing another hall unless the task requires it. Preserve reviewed source traces and manual corrections.

Keep documentation useful and maintainable: `README.md` for orientation, `docs/BUILDING_PIPELINE.md` for generation, focused technical references for room conventions and lessons, `PROJECT_ROADMAP.md` for public priorities, and ignored `private/notes/` for room-specific findings. Preserve important findings, source limitations, architectural decisions, manual correction rules, and major milestones so future work does not repeat mistakes. Do not create or update a report for each minor fix, routine check, or implementation detail; consolidate or replace stale material instead of appending history.

Use targeted checks for ordinary changes. Reserve full production builds, catalog regeneration, and broad consistency audits for major milestones or a specific regression risk. Do not run browser automation, screenshots, or automated visual inspection unless the user asks.

Report briefly: what changed, significant unresolved issues, and the next step. Do not enumerate every implementation detail or routine check.

For a new hall, treat floor-plan generation as agent-assisted work. Run discovery and conversion, inspect the ledger and rejected rooms, repair recoverable labels and enclosures, classify likely bedrooms from architectural evidence, and reuse reviewed families across neighboring rooms and floors. Generate usable rooms in batches without asking the user to approve each obvious case. Keep genuinely ambiguous spaces in a review queue and preserve corrections in private configuration or traces. Prioritize useful catalog coverage over a fully autonomous parser or long reports.

Public builds use only `src/data/public-halls.json` and illustrative examples. Private development loads the ignored `private/room-data/index.json` and normalized catalogs via `npm run dev:private`. Generation updates these catalogs explicitly and discards per-room TypeScript intermediates. Preserve room IDs and reviewed geometry. Never commit private data or run extraction as part of Next.js dev, build or typecheck.

Use `floor_plans/<building-id>/` for each hall with local `building.json`, `facilities.json`, `reviews.json`, `pdfs/`, and canonical or exceptional `reviewed/` traces; ignored `generated/` holds ledgers, drafts, translated traces, model caches, and review queues. Pyon-Chen keeps its legacy `inventory.json` and `discovery-rules.json`. Put manual corrections in private reviews, legacy inventory, or reviewed traces so regeneration retains them. Follow the Johnson-Whittle agent-assisted batch workflow for new halls; automatically generated rooms do not need individual reviewed traces. Preserve Pyon-Chen's existing reviewed traces and catalog.

Use `scripts/building_pipeline.py CONFIG --summary` before opening a large ledger; `--publish` runs the assisted generator or Pyon-Chen legacy adapter. Discovery and converted geometry are cached under `generated/` and should be refreshed only when inputs change. Review representative geometry families first, record decisions in tracked inputs, and retain per-room traces only for canonical sources or exceptions. Pyon-Chen's 203 reproducible translated leaf traces were compared and moved to generated outputs; keep the remaining template chain and exceptions until the same comparison proves them disposable.
