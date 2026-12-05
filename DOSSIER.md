# Quiet Meridian

## Premise

You pilot MERIDIAN across a fixed star chart. A ringed giant, a fractured ice moon, and a dead relay each preserve a different piece of a signal. Recover two bearings to triangulate its source, then fly to the crossing and transmit your call sign.

## Controls

| Input | Action |
|---|---|
| WASD or arrow keys | Fly |
| E | Scan a nearby site or transmit at the beacon |
| Mouse hover | Inspect distance and estimated fuel to reach interaction range |
| Reset | Begin a new survey |

The ship starts with 100 fuel and spends it only while moving. The relay restores the tank on its first scan. An emergency return restores the tank and keeps the survey log and relay state.

## Walkthrough

Fly northeast from launch to the ringed giant and scan in range. Watch the orbital alignment repeat the same three pulses. Then fly southeast to the ice moon. Its scan reveals a straight antenna amid the branching fractures. Follow the two bearings to the marked crossing, enter contact range, and press E. The contact log shows MERIDIAN’s outgoing call, the reply, and the final line.

The longer route starts at the relay. Its first scan lights the truss in sequence, recovers the buffered transmission, and refills the tank. Scan a second site and head to the beacon. You can visit the remaining site before contact to complete the survey log. The first two bearings stay on the chart.

## Source outline

| File | Role |
|---|---|
| game/index.html | Flight chart, fuel gauge, survey log, contact log, and keyboard guide |
| game/survey.css | Desktop and compact layouts, log hierarchy, and gauge styling |
| game/survey.js | Fixed chart, original site art, flight and fuel, scan effects, triangulation, and timed contact |
| main.ts | Node 22 entry that copies the game and screenshots and generates the kit dossier |
| vendor/makefun-game.ts | Unchanged kit dossier builder |

The entry uses classic scripts and local assets. Open `game/index.html` in desktop Chrome to play. `screenshots/01-signal-intersection.jpg` is the cover.

## Route checks

All twelve routes reached contact on keyboard input in offline Chromium. Values are internal fuel units rounded to two decimals. A dash marks a route without a relay refill.

| Scans before contact | Fuel immediately before refill | Fuel at contact |
|---|---:|---:|
| 01 → 02 | — | 24.84 |
| 01 → 02 → 03 | 21.36 | 42.91 |
| 01 → 03 | 52.57 | 42.28 |
| 01 → 03 → 02 | 52.57 | 22.50 |
| 02 → 01 | — | 21.30 |
| 02 → 01 → 03 | 28.11 | 43.00 |
| 02 → 03 | 28.38 | 42.47 |
| 02 → 03 → 01 | 28.38 | 39.10 |
| 03 → 01 | 64.85 | 34.56 |
| 03 → 01 → 02 | 64.85 | 18.68 |
| 03 → 02 | 64.85 | 19.47 |
| 03 → 02 → 01 | 64.85 | 10.77 |

The direct 01 → 02 route also completed at 19.69 fuel after a deliberate wrong turn and correction. The clean relay-first 03 → 01 route took about 37 seconds more flight time than the clean direct route. A separate forced fuel-out returned the ship to launch with the tank full, the first two findings and beacon intact, and the refill already spent.

A fresh agent playtester navigated from the visible chart only. After an initial wrong turn south and a correction, they skipped the relay and transmitted at the beacon with 17 fuel displayed. No emergency return occurred.
