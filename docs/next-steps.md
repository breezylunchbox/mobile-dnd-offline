# Development checkpoint — 2026-12-29

## Current build: Riverbound Chronicles
The original Blackwood Omen/ferry scenario and deterministic engine remain intact. The app has no play limits. The new UI uses original slate, brass and parchment styling, class radio cards, native click/submit events (no touchend interception), full-width choices and a custom action field. It records location snapshots, outcomes and actual HP/gold/level/item changes, and retains drafts when changing tabs. Old saves are normalized without clearing storage. The cached shell is v6.

## Verification
- Node engine regression logic passed locally against engine.js (blob 5772a6e2a4f32745668a61db443248bbaee0adf6).
- Run `python mobile-test.py` with Python Playwright and system Chromium. Chromium 144 touch emulation passed 360, 412, 800 CSS pixels: setup, class selection, success/failure, no-roll actions, typed action, draft preservation, tabs, 22 turns and restored serialized save. Desktop click and legacy zero-round save also passed.
- Browser navigation was blocked in the test environment, so the test loads actual app scripts/styles in an in-memory page with simulated storage. Service worker caching, live deployment, virtual keyboard and physical Android are NOT verified.

## Next iteration
1. Add actual engine-owned grouped skill modifiers and per-skill progress. Replace the old static attribute display with a real character sheet, preserve existing HP/level and saves. Add relationship state that responds to actions; avoid fake NPC stats.
2. Add structured item definitions, equipment slots, consumable effects and spells, with state validation and test coverage.
3. Extend the ferry adventure with a second branching chapter, persistent discoveries and companion motivations. Narration should be multi-paragraph and distinct by result; custom text is still keyword-routed in offline rules mode. Optional Ollama currently only rewrites narration, not freeform mechanics. Do not imply on-device AI is bundled.
4. Test true PWA offline reload and physical Android when possible. Do not spend money. Use independent original assets rather than OGT screenshots/logo.

The source files and tests are intentionally dependency-light. Existing localStorage key ogtState is retained.
