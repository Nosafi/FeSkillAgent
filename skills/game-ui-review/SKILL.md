---
name: game-ui-review
description: Review game inventory and similar stateful interfaces across selection, equipment, quantity, loading, reconnect, error, localization, keyboard, and responsive states. Use when building or checking game UI fixtures and interactions.
---

# Game UI review

Review the state model before the visual layer.

- Identify entities, ownership, quantity limits, equipped state, connection state, and persistent storage.
- Check item selection, equip/unequip, transfer bounds, empty inventory, loading, API failure, retry, reconnect, and reload restoration.
- Verify that reconnect does not duplicate items, lose selection, or revert equipment.
- Check Russian and English copy, long item names, plural-aware labels, numeric formatting, and document language.
- Exercise keyboard focus, visible selected/equipped states, accessible names, and small viewport layouts.
- Distinguish intended fixture behavior from defects. Seed defects only in their explicit fixture modes.

Use realistic fictional data only. Do not add employer assets, accounts, production endpoints, or unverifiable gameplay claims.

For each confirmed issue, capture the scenario version, step ID, visible observation, relevant technical evidence, and stable defect label when one exists.
