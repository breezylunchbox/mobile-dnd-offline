# Procedural story engine (v8)

- World seed and chapter generate persistent settlement, wilderness, ruin, NPC identities, motives, weather, quest clue, obstacle, relic and adversary. Distinct seeds create different combinations; each save retains its generated world.
- Actions resolve against current location, quest state, relationships and encounter; checks train skills and earn XP. Combat is contextual, and negotiation or stealth can bypass it. Travel and rewards persist; completing a quest opens another generated region.
- Existing character, inventory, gold, stats and chronicle survive migration. Old in-progress encounter is retired when entering the new world.
- The offline engine is procedural and rule-based, not a general natural-language model. It has a shared quest structure and recognizes common intents, with explicit feedback for unknown actions. Future work: multiple quest graphs, richer contextual action parsing and prose, optional genuine on-device inference, equipment/spells, and physical Android verification.
- Tests: node test.mjs (25 seeds, repeatable world generation, successful and failed checks, alternate combat/stealth routes, XP, save reload, chapter transitions, migration). browser-test.cjs is a Playwright touch/offline regression test; it requires a working Chromium executable and Playwright. This environment lacks the Chromium binary, so the browser test was not run successfully here.
- Deployment uses service worker v8. Older installed PWAs may need to close/reopen or refresh twice while online to pick up the new cache. Do not delete app data.
