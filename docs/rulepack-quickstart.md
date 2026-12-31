# Rulepack authoring quickstart

A short path from an empty directory to a draft rulepack that lints, tests and survives mutation checks. The full guidance on sources, scope and review lives in the [rulepack authoring guide](rulepack-authoring.md), and the field reference is the [DSL reference](../spec/dsl.md). Run every command below from the repository root. Go 1.23 or later is enough.

## 1. Scaffold a draft

```sh
go run ./tools/scheme-scaffold --authority "Example Board" --category general --owner @your-handle xx my-scheme
```

This creates `rulepacks/xx/draft/my-scheme/` with `scheme.yaml`, `OWNERS` and a starter `0.1.0.yaml`. The scaffold refuses to overwrite existing files, so pick an unused jurisdiction and slug. Replace the generated placeholders with the real authority, official URL, category, owner and rules before opening a pull request. Generated dates use today in UTC, with `review_due` one year later. When you set `effective.from` to the policy start date, move the starter parameter date and test dates with it, as the authoring guide describes.

## 2. Write one working rule

The starter pack already contains a complete minimal example. Its shape is the pattern to copy:

```yaml
inputs:
  - id: enrolled
    type: bool
    mutable: true
    ask: q.enrolled
criteria:
  - id: enrolled
    kind: require
    when: "enrolled"
    source: notif
    clause: "3(c)"
    reason_key: r.not_enrolled
tests:
  - name: enrolled is eligible
    as_of: 2026-06-01
    given:
      enrolled: true
    expect: eligible
    expect_criteria:
      enrolled: true
  - name: missing enrolment needs info
    as_of: 2026-06-01
    given: {}
    expect: needs_info
    expect_missing: [enrolled]
    expect_criteria:
      enrolled: unknown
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

Lint checks the pack structure and metadata. The test command runs every embedded case, and `--mutate` also moves each integer parameter by one in either direction. A surviving mutation means no case would change outcome at that boundary, so add a case on both sides of the threshold, dated on or after the parameter takes effect. Check the exit code as well as the printed summary. Note that lint does not catch test dates that disagree with `effective.from`; the mutation run does.

To check one pack while iterating, pass its directory instead of `./rulepacks`. Both commands accept any path under the tree.

## 4. Check doc links and open the pull request

```sh
node scripts/check-doc-links.mjs
```

Keep the pack at `status: draft` until the review process in [governance](../GOVERNANCE.md#rulepack-authority) is complete. In the pull request, cite the issuing authority and clause for each criterion, list the commands you ran, and disclose AI assistance if you used any, as [contributing](../CONTRIBUTING.md) describes.
