# Examples

**50+ ready-to-load Quilt Live sheets** covering personal productivity,
finance, home, fitness, music, photography, education, automotive,
networking, communication, science, security, geography, real estate,
travel, gaming, dev tools, time, and showcase patterns.

Open any of these in [Quilt Live](https://github.com/SuperInstance/quilt-live)
(or any Quilt engine — they all share the format).

## By category

### 🕐 Productivity

- [pomodoro-timer.yaml](examples/pomodoro-timer.yaml) — Cyclic state machine: work, break, remaining, total session
- [reading-list.yaml](examples/reading-list.yaml) — Books with progress, percent complete, overall stats
- [workout-log.yaml](examples/workout-log.yaml) — Sets × reps × weight per exercise, total volume
- [sleep-tracker.yaml](examples/sleep-tracker.yaml) — Hours per night, weekly average, sleep debt
- [study-sessions.yaml](examples/study-sessions.yaml) — Weekly target vs actual per topic, totals

### 💰 Finance

- [net-worth.yaml](examples/net-worth.yaml) — Assets minus debts, debt-to-asset ratio, liquid assets
- [subscriptions.yaml](examples/subscriptions.yaml) — Recurring costs normalized to monthly, annual burn
- [tip-calculator.yaml](examples/tip-calculator.yaml) — Bill + tip + split, per-person cost, rating
- [loan-amortization.yaml](examples/loan-amortization.yaml) — Standard mortgage payment formula
- [savings-goal.yaml](examples/savings-goal.yaml) — Progress to target, months to goal, ETA
- [mortgage-affordability.yaml](examples/mortgage-affordability.yaml) — Can you afford this house? DTI, down payment, verdict

### 🏠 Home

- [recipe-scaler.yaml](examples/recipe-scaler.yaml) — Scale a recipe up or down by servings
- [plant-watering.yaml](examples/plant-watering.yaml) — Days since water, urgency per plant
- [energy-usage.yaml](examples/energy-usage.yaml) — kWh × rate, monthly cost, target comparison
- [trip-budget.yaml](examples/trip-budget.yaml) — Multi-category trip expenses, per-day, verdict

### 💪 Fitness / Health

- [heart-rate-zones.yaml](examples/heart-rate-zones.yaml) — Karvonen formula, five training zones, current zone by BPM
- [calorie-tracker.yaml](examples/calorie-tracker.yaml) — Per-meal calories + macros, percent split, target

### 🎵 Music

- [music-intervals.yaml](examples/music-intervals.yaml) — The 12 intervals from a root note, with frequencies and ratios

### 📷 Photography

- [exposure-triangle.yaml](examples/exposure-triangle.yaml) — Aperture / shutter / ISO, exposure value, scene category

### 🎓 Education

- [grade-calculator.yaml](examples/grade-calculator.yaml) — Weighted categories, letter grade, what you need on the final

### 🚗 Automotive

- [fuel-economy.yaml](examples/fuel-economy.yaml) — Distance, mpg, gas price. Cost, gallons, CO2, transit comparison

### 🌐 Networking

- [ip-subnet.yaml](examples/ip-subnet.yaml) — IPv4 CIDR → network, broadcast, range, host count

### 📡 Communication

- [morse-code.yaml](examples/morse-code.yaml) — Encode and decode text to/from Morse code
- [caesar-cipher.yaml](examples/caesar-cipher.yaml) — Shift cipher, encode/decode, ROT13

### 🔬 Science

- [projectile-motion.yaml](examples/projectile-motion.yaml) — Range, max height, time of flight, optimal angle

### 🔐 Security

- [password-strength.yaml](examples/password-strength.yaml) — Entropy, time-to-crack, rating

### 🌍 Geography

- [great-circle.yaml](examples/great-circle.yaml) — Haversine distance, bearing, flight time between two points

### 🏘 Real estate

- [mortgage-affordability.yaml](examples/mortgage-affordability.yaml) — Home price, down, rate, term. DTI, verdict

### 🔢 Calculators

- [bmi-calculator.yaml](examples/bmi-calculator.yaml) — Height + weight → BMI + WHO category
- [unit-converter.yaml](examples/unit-converter.yaml) — Length, weight, temperature conversions
- [age-calculator.yaml](examples/age-calculator.yaml) — Age in days/hours/minutes, birthday countdown
- [compound-interest.yaml](examples/compound-interest.yaml) — Future value with compounding frequency
- [temperature-convert.yaml](examples/temperature-convert.yaml) — C / F / K, with comfort indicator

### 🎲 Gaming

- [dice-roller.yaml](examples/dice-roller.yaml) — Roll any dice, total, history, crit/fumble detection
- [blackjack-hand.yaml](examples/blackjack-hand.yaml) — Hand with smart ace adjustment
- [rpg-character.yaml](examples/rpg-character.yaml) — D&D ability scores and modifiers
- [word-game.yaml](examples/word-game.yaml) — Wordle-like feedback (G/Y/_) and letter counts

### 🛠 Dev tools

- [base64-tool.yaml](examples/base64-tool.yaml) — Encode / decode strings, validation
- [semver-compare.yaml](examples/semver-compare.yaml) — Parse and compare two semver versions
- [palindrome-checker.yaml](examples/palindrome-checker.yaml) — Is the string a palindrome? (case/punct insensitive)
- [fibonacci.yaml](examples/fibonacci.yaml) — First n Fibonacci numbers, golden ratio detection

### ⏰ Time

- [countdown.yaml](examples/countdown.yaml) — Days/hours/minutes until a target date
- [business-days.yaml](examples/business-days.yaml) — Weekdays between two dates, sprint fit
- [meeting-cost.yaml](examples/meeting-cost.yaml) — Cost of a meeting per attendee, savings if shorter

### 🌟 Showcase

- [prime-checker.yaml](examples/prime-checker.yaml) — Is the number prime? Factor list, category
- [anagram-finder.yaml](examples/anagram-finder.yaml) — Are two words anagrams? Letter diff

### 📊 Games / Puzzles

- [tic-tac-toe.yaml](examples/tic-tac-toe.yaml) — Board with reactive win detection
- [event-log.yaml](examples/event-log.yaml) — Reactive log of changes (using listener cells)

### 💼 General

- [budget-tracker.yaml](examples/budget-tracker.yaml) — Monthly budget with reactive % and status
- [counter-service.yaml](examples/counter-service.yaml) — Counter with audit log via program cells
- [api-fetch.yaml](examples/api-fetch.yaml) — GitHub API + derived stats
- [sprint-velocity.yaml](examples/sprint-velocity.yaml) — Story points per sprint, forecast release date

### 🧰 Meta

- [kitchen-sink.yaml](examples/kitchen-sink.yaml) — All 8 cell kinds in one sheet
- [tutorial.yaml](examples/tutorial.yaml) — A guided 60-second tour of Quilt
- [playground.yaml](examples/playground.yaml) — Blank canvas for experimentation

---

## Patterns at a glance

See [`docs/patterns.md`](docs/patterns.md) for a full pattern catalog
with code snippets.

| Pattern                                  | Examples (sample)                                   |
| ---------------------------------------- | -------------------------------------------------- |
| **Sum-then-divide aggregation**          | reading, workout, study, subscriptions, sleep      |
| **Per-item derived values, then total**  | budget, net-worth, plants, recipe                  |
| **Status / threshold → categorical**     | sleep, energy, plant-watering, meeting-cost        |
| **Cyclic state machine**                 | pomodoro                                           |
| **Program cell for randomness**          | dice, blackjack (shuffle)                          |
| **Program cell for date math**           | age, countdown, business-days                      |
| **Program cell for string parsing**      | semver, anagram, base64, word-game, morse          |
| **Program cell with runtime.set**        | counter-service, event-log, dice                   |
| **Caller-context-aware routing**         | router (built-in), kitchen-sink, tutorial          |
| **Compound formula (chained steps)**     | loan-amortization, compound-interest, mortgage     |
| **Categorical mapping via ternaries**    | bmi, temperature, age, password-strength           |
| **Many similar formulas across a set**   | rpg-character, meeting-cost, morse                  |
| **Reactive win / state detection**       | tic-tac-toe, blackjack, word-game                  |
| **Lookup table as value cells**          | morse-code                                         |
| **Forecast from time series**            | sprint-velocity, savings-goal                      |
| **Cross-domain math via program**        | ip-subnet, great-circle, password-strength         |
| **Side-by-side A/B comparison**          | semver-compare                                     |
| **Event log / audit trail**              | counter-service, event-log                         |

---

## How to use

### In Quilt Live

1. Open the app.
2. Press `+` to add a cell, OR use the Examples menu (📚) which has
   5 built-in starter sheets.
3. To load a YAML from this folder: copy the contents, paste them
   into a session, and the engine will parse it.

### In any Quilt engine

```bash
# TypeScript
npx @quilt/cli load examples/budget-tracker.yaml

# Rust
quilt load examples/budget-tracker.yaml
```

The format is identical across all Quilt runtimes.

---

## Adding your own

Have a sheet you want to share? The format is just YAML:

```yaml
id: my-sheet
title: "My sheet"
description: "What it does."
version: 0.1.0
cells:
  - id: x
    kind: value
    value: 1
  - id: y
    kind: formula
    expr: "=x * 2"
```

Drop it in `examples/`, add an entry to this file, and submit a PR.
