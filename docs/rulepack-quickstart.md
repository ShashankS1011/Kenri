# Rulepack authoring quickstart

A short path from an empty directory to a draft rulepack that lints, tests and survives mutation checks. The full guidance on sources, scope and review lives in the [rulepack authoring guide](rulepack-authoring.md), and the field reference is the [DSL reference](../spec/dsl.md). Run every command below from the repository root. Go 1.23 or later is enough.

## 1. Scaffold a draft

```sh
go run ./tools/scheme-scaffold --authority "Example Board" --category general --owner @your-handle xx my-scheme
```

This creates `rulepacks/xx/draft/my-scheme/` with `scheme.yaml`, `OWNERS` and a starter `0.1.0.yaml`. The scaffold refuses to overwrite existing files, so pick an unused jurisdiction and slug. Replace the generated placeholders with the real authority, official URL, category, owner and rules before opening a pull request. Generated dates use today in UTC, with `review_due` one year later. When you set `effective.from` to the policy start date, move the starter parameter date and test dates with it, as the authoring guide describes.

## 2. Write one working rule

The starter pack already contains a complete minimal example. Its shape is the pattern to copy. Keep the starter `minimum_age` parameter together with the age input, the age criterion and the boundary tests below, or remove the parameter as well. Leaving an unused parameter behind makes the mutation check fail, because no test can tell its mutated values apart. The example cites the starter `todo` source, so it lints as copied. Replace that source with the real official source before the pack leaves draft status.

The dates below assume `effective.from` is 2026-06-01. The scaffold sets `effective.from` to the current UTC date instead, so when your pack has a different effective date, move the parameter start date and every `as_of` date with it. Cases that exercise the rules belong on or after the effective date, with one case on the day before it.

```yaml
inputs:
  - id: age
    type: int
    mutable: true
    ask: q.age
  - id: enrolled
    type: bool
    mutable: true
    ask: q.enrolled
parameters:
  - id: minimum_age
    type: int
    values:
      - from: 2026-06-01
        value: 18
    source: todo
    clause: "TODO"
criteria:
  - id: minimum-age
    kind: require
    when: "age >= minimum_age"
    source: todo
    clause: "TODO"
    reason_key: r.below_minimum_age
  - id: enrolled
    kind: require
    when: "enrolled"
    source: todo
    clause: "TODO"
    reason_key: r.not_enrolled
tests:
  - name: meets the minimum age and is enrolled
    as_of: 2026-06-01
    given:
      age: 18
      enrolled: true
    expect: eligible
    expect_criteria:
      minimum-age: true
      enrolled: true
  - name: one year below the minimum age
    as_of: 2026-06-01
    given:
      age: 17
      enrolled: true
    expect: ineligible
    expect_criteria:
      minimum-age: false
      enrolled: true
  - name: missing enrolment needs info
    as_of: 2026-06-01
    given:
      age: 18
    expect: needs_info
    expect_missing: [enrolled]
    expect_criteria:
      minimum-age: true
      enrolled: unknown
  - name: day before the rules take effect
    as_of: 2026-05-31
    given:
      age: 18
      enrolled: true
    expect: not_in_force
```

For a complete synthetic pack with thresholds, boundaries and missing answers, read the [merit scholarship fixture](../rulepacks/in/example/merit-scholarship/0.2.0.yaml). Two assertion fields do most of the work in tests:

| Field | What it pins down |
| --- | --- |
| `expect_missing` | The exact inputs the evaluator still needs, so a `needs_info` case proves which answer is missing instead of only proving the outcome. |
| `expect_criteria` | The per criterion result, `true`, `false` or `unknown`, so a case proves each rule fired as intended and not only the final outcome. |

Use synthetic answers only. Omit a field from `given` entirely to exercise an unknown answer.

## 3. Lint and test

```sh
go run ./tools/rulepack-lint ./rulepacks
go run ./tools/rulepack-test --mutate ./rulepacks
```

Lint checks the pack structure and metadata. The test command runs every embedded case, and `--mutate` also moves each integer parameter by one in either direction, flips comparison operators, and shifts `effective.from` and `effective.to` by one day in either direction. A surviving mutation means no case would change outcome at that boundary. For a parameter, add a case on both sides of the threshold, dated on or after the parameter takes effect. For the effective dates, add a case on `effective.from` itself and one on the preceding day expecting `not_in_force`, and when `effective.to` is set, a case on that date and one on the following day. Threshold cases alone do not pin the effective dates, so a pack can pass every threshold check and still let both date mutations survive. Check the exit code as well as the printed summary.

To check one pack while iterating, pass its directory instead of `./rulepacks`. Both commands accept any path under the tree.

## 4. Check doc links and open the pull request

```sh
node scripts/check-doc-links.mjs
```

Keep the pack at `status: draft` until the review process in [governance](../GOVERNANCE.md#rulepack-authority) is complete. In the pull request, cite the issuing authority and clause for each criterion, list the commands you ran, and disclose AI assistance if you used any, as [contributing](../CONTRIBUTING.md) describes.
