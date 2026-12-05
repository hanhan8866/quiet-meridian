# Quiet Meridian

Quiet Meridian is an offline, keyboard-and-mouse space survey. Fly MERIDIAN across a fixed chart, recover two bearings, and transmit at the crossing. The ringed giant, fractured ice moon, and derelict relay each record part of the signal.

## Play

Open `game/index.html` in desktop Chrome. The page loads its stylesheet and classic script locally and requires neither a server nor an install.

| Input | Action |
| --- | --- |
| WASD or arrow keys | Fly. Combine two directions for normalized diagonal flight. |
| E | Scan an in-range site or transmit at the revealed beacon. |
| Mouse | Inspect a site or chart point for distance and estimated fuel. |
| Reset | Start a fresh survey at launch with a full tank. |

The tank holds 100 units. Flight uses 0.12 fuel per chart unit of actual movement at a speed of 5.8 chart units per second. The hover estimate uses the same rate and estimates the shortest cardinal-and-diagonal keyboard path to interaction range. The segmented gauge reflects the exact tank level and the numeric HUD rounds it up to a whole unit.

## Walkthrough

1. From launch, fly northeast toward **01 Ringed giant**. Press **E** when the scan prompt appears. The 077° line reaches the edge of the chart and the finding appears in the survey log.
2. Fly southeast to **02 Fractured ice moon** and scan it for the 043° bearing. The two lines meet at the amber diamond. A single ring expands from the crossing.
3. Optionally visit **03 Derelict relay** before contact. Its 102° log entry contains a buffered transmission. The relay lights up and tops off the tank once per survey. The first two lines stay visible.
4. Fly to the amber diamond and press **E** when the transmit prompt appears. The outgoing call appears immediately. The reply follows at 1.65 seconds and the final observation at 3.05 seconds.

Any two sites can reveal the same crossing. For an early fuel stop, fly north from launch toward the relay and then toward the ringed giant. A fuel-out returns the ship to launch and refills the tank while preserving the scans, revealed beacon, original bearings, and relay use.

## Verified route fuel

These figures are remaining fuel at transmit range in desktop Chrome. The checks flew keyboard paths between valid points in each range, before pressing **E**. Relay paths include a short in-range reposition to check that a second scan does not restore fuel. Fuel varies with the chosen approach. Every measured route reached contact with no emergency return.

| Scan order | Reference target | Measured fuel at contact |
| --- | ---: | ---: |
| 01 → 02 | 24.84 | **23.42** |
| 01 → 02 → 03 | 42.91 | 41.14 |
| 01 → 03 | 42.28 | 41.14 |
| 01 → 03 → 02 | 22.50 | 23.45 |
| 02 → 01 | 21.30 | 24.36 |
| 02 → 01 → 03 | 43.00 | 41.14 |
| 02 → 03 | 42.47 | 41.14 |
| 02 → 03 → 01 | 39.10 | 39.74 |
| 03 → 01 | 34.56 | **34.66** |
| 03 → 01 → 02 | 18.68 | 22.25 |
| 03 → 02 | 19.47 | 22.25 |
| 03 → 02 → 01 | 10.77 | **11.57** |

All 12 routes were checked for the outgoing, reply, and ending sequence. The browser checks also covered stationary fuel, the single beacon pulse, the optional third scan, one-time refueling, emergency return, reset, hover estimation, and compact layout width. Browser automation advances the check clock. A manually timed first playthrough was outside these measurements. The 01 → 02 benchmark represents roughly 1 minute 50 seconds in motion, plus route planning, reading, and contact.

## Source and packaging

| Path | Contents |
| --- | --- |
| `game/index.html` | Flight chart, fuel gauge, survey log, contact log, and controls. |
| `game/survey.css` | Desktop chart and log grid, compact layout, typography, and controls. |
| `game/survey.js` | Fixed map, original Canvas art, movement and fuel, scan and contact state, and rendering. |
| `screenshots/` | Chrome renders of the bearing, the triangulated beacon, and the completed contact. The intersection is the cover. |
| `main.ts` | Node 22.18+ entry that copies the game and gameplay renders and writes the kit dossier. |
| `vendor/makefun-game.ts` | Byte-for-byte copy of the supplied make.fun dossier library. |

Run `node main.ts` to write `out/game/`, `out/screenshots/`, and `out/dossier.json`. Set `MAKEFUN_OUTPUT_DIR` to another destination when needed. The game files work directly from the source tree or the resulting game folder.

The game source is distributed under the MIT License.
