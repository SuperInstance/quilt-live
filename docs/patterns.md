# Patterns

Reusable recipes for common Quilt problems. Each pattern has a name,
a description, a snippet, and a list of examples that use it.

Patterns are categorized by what they do, not which cell kind they use.
A pattern is a *shape* of the sheet.

---

## P1. Sum-then-divide aggregation

A list of values, summed, then divided by a count. The workhorse of
the example set.

```yaml
cells:
  - id: items.1
    kind: value
    value: 10
  - id: items.2
    kind: value
    value: 20
  - id: items.3
    kind: value
    value: 30
  - id: total
    kind: formula
    expr: "=items.1 + items.2 + items.3"
  - id: average
    kind: formula
    expr: "=total / 3"
```

**Used in:** reading-list, workout-log, sleep-tracker, study-sessions,
subscriptions, recipe-scaler, plant-watering, calorie-tracker, sprint-velocity.

---

## P2. Per-item normalization to a common unit

Each item has its own unit (monthly, yearly, weekly). Normalize to a
common unit, then aggregate.

```yaml
cells:
  - id: netflix.cost
    kind: value
    value: 15.49
  - id: netflix.frequency
    kind: value
    value: "monthly"
  - id: netflix.monthly
    kind: program
    code: "const f = runtime.get('netflix.frequency').data; const c = runtime.get('netflix.cost').data; return f == 'monthly' ? c : c / 12;"
  - id: total.monthly
    kind: formula
    expr: "=netflix.monthly + spotify.monthly + …"
```

**Used in:** subscriptions.

---

## P3. One scale factor, applied across many inputs

A single ratio (e.g. servings scale) is multiplied against a list
of inputs.

```yaml
cells:
  - id: scale_factor
    kind: formula
    expr: "=target / original"
  - id: flour.scaled
    kind: formula
    expr: "=flour.original * scale_factor"
```

**Used in:** recipe-scaler.

---

## P4. Status / threshold → categorical

A boolean or numeric input maps to a categorical string for the UI.

```yaml
cells:
  - id: percent
    kind: formula
    expr: "=spent / budget"
  - id: status
    kind: formula
    expr: "=percent > 0.9 ? 'danger' : (percent > 0.7 ? 'warning' : 'ok')"
```

**Used in:** budget-tracker, sleep-tracker, plant-watering, energy-usage,
meeting-cost, mortgage-affordability, business-days, trip-budget.

---

## P5. Cyclic state machine

A state that progresses through a sequence (work → break → work).

```yaml
cells:
  - id: state.cycle
    kind: value
    value: 1
  - id: phase.is_work
    kind: formula
    expr: "=state.cycle % 2 == 1"
  - id: phase.remaining
    kind: formula
    expr: "=phase.length - state.minutes_into_phase"
```

**Used in:** pomodoro-timer.

---

## P6. Program cell for randomness

Generate random values; persist via `runtime.set`.

```yaml
cells:
  - id: roll
    kind: program
    code: |
      const count = runtime.get('config.count').data;
      const sides = runtime.get('config.sides').data;
      const out = [];
      for (let i = 0; i < count; i++) {
        out.push(1 + Math.floor(Math.random() * sides));
      }
      await runtime.set('state.last_roll', out);
      return out;
```

**Used in:** dice-roller.

---

## P7. Program cell for date math

Anything involving `Date()` (countdowns, age, business days) goes in
a program cell, not a formula.

```yaml
cells:
  - id: days_remaining
    kind: program
    code: "const target = new Date(runtime.get('event.date').data); const now = new Date(); return Math.floor((target - now) / (1000 * 60 * 60 * 24));"
```

**Used in:** age-calculator, countdown, business-days.

---

## P8. Program cell for string parsing

Custom string formats (semver, base64, anagrams) live in program
cells.

```yaml
cells:
  - id: parsed
    kind: program
    code: "const m = (s || '').match(/^(\\d+)\\.(\\d+)\\.(\\d+)$/); if (!m) return null; return { major: +m[1], minor: +m[2], patch: +m[3] };"
```

**Used in:** semver-compare, base64-tool, anagram-finder, palindrome-checker,
word-game, morse-code, caesar-cipher, ip-subnet.

---

## P9. Program cell with `runtime.set`

A program cell that mutates other cells — for stateful flows.

```yaml
cells:
  - id: bump
    kind: program
    code: "const v = runtime.get('counter').data || 0; await runtime.set('counter', v + 1); return v + 1;"
```

**Used in:** counter-service, event-log, dice-roller.

---

## P10. Caller-context-aware routing

A router that picks a destination based on the calling context
(caller.row, caller.column).

```yaml
cells:
  - id: greeting
    kind: router
    rules:
      - when: "caller.row == 'formal'"
        route: { value: "Good day" }
      - when: "true"
        route: { value: "Hey" }
```

**Used in:** router (built-in), kitchen-sink, tutorial.

---

## P11. Compound formula (chained steps)

A formula that's too complex to read in one line. Split into
named intermediate cells.

```yaml
cells:
  - id: monthly_rate
    kind: formula
    expr: "=(annual_rate_pct / 100) / 12"
  - id: months
    kind: formula
    expr: "=years * 12"
  - id: one_plus_r_n
    kind: formula
    expr: "=(1 + monthly_rate) ** months"
  - id: monthly_payment
    kind: formula
    expr: "=loan_amount * (monthly_rate * one_plus_r_n) / (one_plus_r_n - 1)"
```

**Used in:** loan-amortization, mortgage-affordability, compound-interest.

---

## P12. Categorical mapping via ternaries

A numeric or boolean input maps to a label.

```yaml
cells:
  - id: bmi
    kind: formula
    expr: "=weight / (height * height)"
  - id: category
    kind: formula
    expr: "=bmi < 18.5 ? 'underweight' : (bmi < 25 ? 'normal' : (bmi < 30 ? 'overweight' : 'obese'))"
```

**Used in:** bmi-calculator, temperature-convert, plant-watering,
energy-usage, sleep-tracker, workout-log, calorie-tracker, age-calculator.

---

## P13. Many similar formulas across a set

A set of cells, each with the same shape. Hand-write them all (or
script them in your editor).

```yaml
cells:
  - id: str
    kind: value
    value: 16
  - id: str.mod
    kind: formula
    expr: "=Math.floor((str - 10) / 2)"
  - id: dex
    kind: value
    value: 14
  - id: dex.mod
    kind: formula
    expr: "=Math.floor((dex - 10) / 2)"
```

**Used in:** rpg-character, meeting-cost.

---

## P14. Reactive win / state detection

Multiple booleans, one final "did it happen" status.

```yaml
cells:
  - id: win.row_a
    kind: formula
    expr: "=a1 != '' && a1 == a2 && a2 == a3"
  - id: win.col_b
    kind: formula
    expr: "=a2 != '' && a2 == b2 && b2 == c2"
  - id: won
    kind: formula
    expr: "=win.row_a || win.col_b || win.diag_1"
```

**Used in:** tic-tac-toe, blackjack-hand, word-game.

---

## P15. Lookup table as value cells

A dictionary, encoded as `kind: value` cells with the key as the id.

```yaml
cells:
  - id: a
    kind: value
    value: ".-"
  - id: b
    kind: value
    value: "-..."
  # …etc
```

**Used in:** morse-code.

---

## P16. Forecast from time series

Project into the future based on past data.

```yaml
cells:
  - id: avg.velocity
    kind: formula
    expr: "=(s1 + s2 + s3) / 3"
  - id: forecast.days
    kind: program
    code: "const r = runtime.get('remaining').data; const v = runtime.get('avg.velocity').data; return Math.ceil(r / v) * 10;"
```

**Used in:** sprint-velocity, savings-goal.

---

## P17. Cross-domain math via program cell

Bitwise, big-int, or unusual precision — anything JS expressions
struggle with — goes in a program cell.

```yaml
cells:
  - id: network
    kind: program
    code: "const ip = (a[0] << 24 >>> 0) + (a[1] << 16) + (a[2] << 8) + a[3]; const mask = cidr === 0 ? 0 : ((0xffffffff << (32 - cidr)) >>> 0); return (ip & mask) >>> 0;"
```

**Used in:** ip-subnet, haversine (great-circle), password-strength.

---

## P18. Recursive composition

A program cell that calls itself indirectly through runtime.call.

```yaml
cells:
  - id: fib
    kind: program
    code: "const n = runtime.get('n').data; if (n < 2) return n; return runtime.call('fib', n-1).data + runtime.call('fib', n-2).data;"
```

**Used in:** (not yet — but a great pattern to add).

---

## P19. Side-by-side A/B comparison

Two parallel sets of inputs, with derived comparisons.

```yaml
cells:
  - id: a.value
    kind: value
    value: 1.2.3
  - id: b.value
    kind: value
    value: 1.3.0
  - id: is_major_change
    kind: formula
    expr: "=a.major !== b.major"
```

**Used in:** semver-compare.

---

## P20. Event log / audit trail

A listener cell that pushes entries into a value cell.

```yaml
cells:
  - id: log.entries
    kind: value
    value: []
  - id: log.record
    kind: program
    code: "const log = (runtime.get('log.entries').data || []).slice(); log.push({ at: Date.now(), message: 'change' }); await runtime.set('log.entries', log); return log;"
  - id: log.size
    kind: formula
    expr: "=log.entries.length"
```

**Used in:** counter-service, event-log.

---

## Pattern combinations

Some examples combine multiple patterns:

- **budget-tracker**: P1 (sum) + P4 (threshold → status) + P20 (audit)
- **tic-tac-toe**: P14 (reactive win) + P1 (sum across rows)
- **blackjack-hand**: P14 (state detection) + P6 (program for ace logic)
- **dice-roller**: P6 (random) + P9 (state update) + P12 (categorical)
- **morse-code**: P15 (lookup) + P8 (program for encode/decode)
- **loan-amortization**: P11 (compound formula) + P4 (threshold)
- **sprint-velocity**: P1 (sum) + P16 (forecast) + P12 (categorical)
- **password-strength**: P8 (regex parsing) + P17 (program scoring) + P12 (rating)

---

## Choosing a pattern

Ask:

1. **Is the data a list of similar items?** → P1, P2, P13, P15
2. **Is there randomness or non-determinism?** → P6
3. **Are you doing date arithmetic?** → P7
4. **Are you doing custom string parsing?** → P8
5. **Are you reacting to changes?** → P20
6. **Are you dispatching to different cells by context?** → P10
7. **Are you computing a single derived number from many inputs?** → P11
8. **Are you tracking a state machine?** → P5
9. **Are you forecasting?** → P16
10. **Are you comparing two alternatives?** → P19

The patterns compose. A real sheet is usually 3-5 of them layered.

---

## Adding a pattern

Found a reusable shape? Add it here with:
- A name and one-line description.
- A 5-15 line YAML snippet.
- A list of examples that use it.
- A "Used in" footnote.

Submit a PR.
