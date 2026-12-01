# ember-hollow-entry

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/azxc8888a-code/ember-hollow-entry/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/azxc8888a-code/ember-hollow-entry/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Ember Hollow

A tiny top-down survival game in a single page of canvas. You wake in a
procedurally grown hollow with an empty pack and a long day ahead of you.
Gather wood, stone, berries and fiber while the sun is up, build a camp
before dusk — a campfire, wooden walls, torch posts — and when the shadows
come hunting at night, stay in the firelight or fight them off until dawn.
Hunger is always ticking down; berries are lunch. How many dawns can you
survive?

Pure HTML canvas + ES modules. No libraries, no network requests, no build
step — it plays offline in desktop Chrome straight from static files.

## Controls

| Input | Action |
| --- | --- |
| WASD / Arrow keys | Move |
| E | Gather (wood from trees, stone from rocks, berries from bushes, fiber from plants) |
| Space / Mouse click | Attack (also chops when nothing is in range) |
| F | Eat a berry (restores hunger) |
| 1 / 2 / 3 | Build mode: campfire (3 wood + 2 stone), wood wall (2 wood), torch post (1 wood + 2 fiber) — then click to place |
| Q | Cancel build mode |
| Esc / P | Pause |
| R | Restart (from pause or game over) |
| Enter / Click | Start from the title screen |

## How to run

```sh
node serve.ts        # then open http://localhost:8080
```

To produce the make.fun handoff (copies `game/` and `screenshots/` to the
output directory and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are captured from deterministic scenes, e.g.
`?shot=day&seed=7`, `?shot=build&seed=7`, `?shot=night&seed=7`,
`?shot=title&seed=7` (see `shots.json`).

## Layout

- `game/index.html` — the page (canvas + module script, inline CSS only)
- `game/src/` — game code: `config.js`, `random.js`, `world.js`,
  `input.js`, `render.js`, `shots.js`, `sound.js`, `main.js`
- `main.ts` — entry program that builds the dossier via
  `vendor/makefun-game.ts`
- `serve.ts` — tiny static server for local play
- `screenshots/` — the four judged screenshots

---

Built for the [make.fun](https://make.fun/) best-survival-game bounty.
