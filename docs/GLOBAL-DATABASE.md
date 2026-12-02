# Main hub: nine-franchise global database specification

This is the **main project/shared database** scope, not a replacement for [Anime Ball's independent gameplay and admission requirements](SPHERICAL-BALL.md).

## Acceptance target

35–45 **unique, verified, suitable, fully implemented** characters in **each** of:

1. Jujutsu Kaisen
2. Death Note
3. Naruto
4. Dragon Ball
5. Demon Slayer
6. One Piece
7. Chainsaw Man
8. Re:Zero − Starting Life in Another World
9. Solo Leveling

Total: **315–405**, not an aggregate that can hide one franchise's shortfall. Research protagonists, antagonists and supporting cast. Never invent characters or powers to reach a quota. Aliases, costumes, transformations and cosmetic variants do not count as additional people. Report actual suitable counts and gaps. Other existing franchises may remain, but cannot substitute for these nine.

**Status: incomplete.** This change establishes an auditable central schema, source records, a small first research batch and actual reports. It does **not** implement the requested 315–405 characters. None currently passes all new content/image/permission gates. Existing game prototypes remain available for regression compatibility; they are not relabeled completed global profiles.

## One central database, explicit game subsets

- `src/database/catalog.ts` exports `globalCharacters` / `globalCharacterById`: the canonical collection of global records. Existing gameplay adapters are the **same objects**, not copied into a disconnected new list.
- `characters` / `characterById` are the existing combat-compatible subset, preserving IDs and saves. `abilities` / `abilityDatabase` remain the unrestricted global Breakout technique pool. Research-only records do not fabricate combat stats or attacks and cannot enter these pickers. The [JJK content/gameplay pass](JJK-CONTENT-PASS.md) corrects specific playable behaviors rather than claiming unchanged balance or new completed admissions.
- `globalResearch.ts` stores source-reviewed introductions and discovery candidates, assembled into the central catalog. It is not a parallel admitted roster. Currently 20 new research-only dossiers supplement 50 legacy adapters.
- `franchises.ts` declares the nine main-hub targets separately from `ballRoster.ts`. Anime Ball remains autonomous spherical physics, READY/countdown, two currently admitted identities, and its separate six-series 210–270 target. No changes to its simulation or admission rules are authorized by this global expansion.
- Games should consume independently reviewed, relevant, suitable subsets. A noncombatant can belong in the global database without being forced into a fighting game. Neither global membership nor a passing structural test grants game admission.

Each global record has a stable ID, identity key, display name, aliases, exact franchise, description, continuity, source references, canonical owned abilities, portrait provenance/clearance/validation, and implementation statuses. Combat-compatible records additionally carry legacy stats, game adapter IDs and arcade effects.

## Identity and ability review

- Preserve Denji/Pochita identities and their contract; transformations are not extra entries. Do not assign every Devil a human contract or invent Kobeni's unknown contract. Distinguish Fiends, Devils and hybrids and keep story-period restrictions.
- Re:Zero magic, spirit contracts, Divine Protections and Authorities are not interchangeable. Subaru's Return by Death is not an ordinary on-demand healing spell. Emilia is not Satella. Full magic/Authority adapters remain pending; do not invent them.
- **Sung Jin-Woo**, also localized as Shun Mizushino, is one identity. Preserve the Shadow Monarch identity and Shadow Extraction's use of corpses, Shadow Preservation, Shadow Exchange and Ruler's Authority. The existing temporary summon/teleport/pull adapters are **arcade adaptations**, not literal canon specifications or unconditional feats.
- `canonAbilities` records owner, effect, conditions, continuity and actual source IDs. `gameAbilityIds` explicitly links reviewed canon concepts to legacy adapters without claiming the adapter's balance/effect is canon. Individual concept review does not promote the whole kit to reviewed.
- Legacy `review: checked` means selected earlier name/ownership checks only. New `implementation.abilities: reviewed` requires a complete, continuity-aware review of the chosen owned kit. No record currently has it.
- A source entry is evidence of a particular inspected page, not verification of every person or assertion on that domain. Constructed legacy wiki links have `accessedOn: null` and cannot satisfy completion.

## Mandatory image workflow — per character

1. Independently search for a recognizable, legitimate portrait; prefer official creator, publisher or licensed promotional sources. Record the actual search and inspected page. A cast-directory discovery is **not** automatically an independent character search.
2. Verify identity (including localization/form), image suitability, assignment and visual quality. Record rejected alternatives instead of recycling a generic vector or unrelated image. A source-labeled URL alone is not a visual inspection.
3. Establish permission to redistribute the **specific image**. Official availability, copyright notices, a wiki's text license, credits, and the repository's MIT license are not image redistribution grants. Record license identifier, attribution and durable local permission evidence under `docs/asset-permissions/`. Do not download candidates as bundled assets without this gate.
4. Only then save the actual asset to `public/assets/portraits/`, reference it with a local `./assets/portraits/...` path, inspect identity/quality/dimensions, and record SHA-256. Minimum 128×128 is a structural sanity threshold, not a guarantee of recognizable quality.
5. Build and audit the bundled file plus service-worker precache. Test disconnected operation. Runtime code must never bind candidate URLs to image elements. Editorial external links remain optional.
6. Replace broken/unsuitable images with separately searched and cleared alternatives. No placeholders, generic avatars, remote runtime portraits or empty portrait cards are admitted. Unfinished dossiers are text research records, not implemented portraits.

No official candidate found in this research pass had an established redistribution grant. **No such candidate was downloaded. Zero cleared portraits.** This is a documented unfinished requirement, not an exemption from it. Existing legacy fan images/vectors are kept explicitly as noncompliant prototype material, not counted toward the requested final roster.

## Inspection and completion commands

```sh
npm test
npm run build
npm run audit:catalog -- --built --write
# Strict acceptance check: intentionally fails while the requested expansion is incomplete.
npm run check:global-completion
```

The audit checks duplicate IDs/names/identity keys/aliases, source references, ownership and adapter links, rejects false completion, verifies assigned local portrait bytes/hash/dimensions and permission-evidence file existence, and with `--built` verifies matching production bytes and precache inclusion. These checks cannot determine legal permission, canon correctness or visual identity by themselves: human/content review remains required.

`docs/GLOBAL-ROSTER-REPORT.md` and the roster/status UI are generated/derived from actual records and show per-franchise legacy/research/cleared/complete counts. Acceptance is **not** a green schema check. Per-character internet research, full cast coverage, complete owned kits, permitted portraits and offline validation remain outstanding. Passing tests must never be represented as completion of the nine-franchise content task.
