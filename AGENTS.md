# Development guidance

Act like a pragmatic senior developer. Make the smallest useful change that solves the task. Reuse existing code, data, patterns, and dependencies. Avoid unnecessary abstractions, refactors, validation layers, tests, and infrastructure.

Keep Pyon-Chen as a stable baseline. Do not regenerate or change its catalog while developing another hall unless the task requires it. Preserve reviewed source traces and manual corrections.

Keep documentation lean: `README.md` for orientation, `docs/BUILDING_PIPELINE.md` for generation, `PROJECT_ROADMAP.md` for current progress and next steps, and concise source/coverage references when needed. Do not create or update a report for a minor fix. Record meaningful architectural decisions and major milestones only. Remove obsolete historical narrative rather than appending another status section.

Use targeted checks for ordinary changes. Reserve full production builds, catalog regeneration, and broad consistency audits for major milestones or a specific regression risk. Do not run browser automation, screenshots, or automated visual inspection unless the user asks.

Report briefly: what changed, significant unresolved issues, and the next step. Do not enumerate every implementation detail or routine check.
