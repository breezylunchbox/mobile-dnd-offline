# Campaign library, character creation, and worlds

This roadmap starts from the deployed procedural engine and its optional local game-master provider. Each milestone should keep the playable build usable and can ship independently of phone inference.

## 1. Protect saves and add the campaign library

- [ ] Add export for the existing campaign. Define a versioned JSON backup and validate imports before writing them.
- [ ] Store each campaign as a separate IndexedDB record with a stable ID, title, character summary, seed, and last-played date. Keep the active campaign ID and runtime settings at the app level.
- [ ] Migrate the existing `ogtState` save into the first library entry. Verify the new record before marking migration complete. Keep the original save as a recovery copy and make retries idempotent.
- [ ] Add a library screen with **Continue**, **New Adventure**, and **Import**. Show the character, world, and last-played date for each entry. Save a campaign before switching. If a save fails, keep the current campaign open and show the error.
- [ ] Confirm that switching campaigns isolates inventory, NPCs, quests, memories, and turn checkpoints. A pending model response must stay bound to the campaign and turn that requested it.

**Done when** a pre-library save can still be played, two campaigns survive reload independently, and a backup imports as a separate entry without replacing a campaign.

## 2. Create a character and choose a world

- [ ] Collect **name, ancestry, class, and backstory** on a phone-friendly form. Offer presets and custom ancestry and class labels. Keep backstory optional so a quick start takes only a few taps.
- [ ] Map custom class names to an existing rules profile initially. Show the chosen profile and starting equipment before creation.
- [ ] Let the player choose **Generate around my character** or select a saved world premise. A premise describes the setting and opening situation. Each new adventure starts with its own world state, timeline, and character.
- [ ] Store the player's backstory verbatim as campaign lore. Have the offline generator use it for the opening hook where possible and keep it available to the narrator throughout play.

**Done when** a player can create two characters, start in two distinct settings or replay one premise with a new character, and resume any adventure from the library.

## 3. Add model-assisted world creation

- [ ] Define a validated world draft with a premise, starting location, named NPCs and motives, factions, a story hook, and explicit ties to the character's backstory.
- [ ] Let the player review or regenerate the draft before saving a campaign. Preserve explicit character facts. The rules engine assigns starting resources and validates entity references.
- [ ] Use the procedural generator if the model is unavailable or its draft fails validation. Save the accepted world and seed so reopening a campaign restores the actual setting.

**Done when** world drafts survive save and reload, reflect the character's established lore, and leave other campaigns intact.

## Parallel track · Galaxy S24 Ultra

- [ ] Verify the installed model can answer in airplane mode and return valid structured output.
- [ ] Add a configurable local endpoint and model name, a connection test, and measured turn latency. Prove the browser or packaged app can reach the phone's local runtime.
- [ ] Run one real game-master turn in airplane mode and record the model, runtime, context window, latency, and fallback behavior.

Later milestones include linked adventures in a shared timeline, reusable custom world templates, richer faction simulation, and native model management. The first library release uses independent campaigns to keep save and replay behavior predictable.
