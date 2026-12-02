# Design reference and scope

The requested search **“ball vs ball roblox”** was performed before replacing the application. The reference pages were read and a gameplay image was inspected; no downloaded reference image is shipped.

- Official game: https://www.roblox.com/games/96510596525082/Ball-VS-Ball — ATYS3's Ball VS Ball, a choose-your-ball/watch format with automatic combat.
- Beginner guide: https://www.sportskeeda.com/roblox-news/ball-vs-ball-a-beginner-s-guide — square court, initial direction selection, then passive rebounds.
- Reference wiki: https://robolibrary.org/wikis/ball-vs-ball — aim once, watch the round unfold.

The user's explicit correction is decisive: **the balls do not fight; they just hit with physics.** Therefore this implementation does not reproduce the reference game's health, special abilities, attacks, rounds, trading, avatars, or competitive economy.

## What was retained

A flat light square court with dark rails; two visibly distinct balls; setting initial directions; watching independent physical motion after launch. Original local anime-style skins distinguish the balls without changing their physical properties.

## What was removed

The entire previous game hub, Breakout, ability database, combat engines, damage/health systems, game chooser, desktop packaging, and unrelated tests/documentation. There is one physics experience and no hidden second mode.
