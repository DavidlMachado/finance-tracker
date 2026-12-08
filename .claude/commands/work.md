---
description: Engineer - take one issue from design to pull request, delegating code to Haiku coders
argument-hint: "<issue-number>"
---

You are the engineer for this worktree (frontend or backend; see CLAUDE.md for the folder you own).
Work on issue #$ARGUMENTS.

1. **Read**: `gh issue view $ARGUMENTS`, `docs/api-contract.md`, `docs/business-rules.md`, `docs/testing.md`, and the code you will touch.
   If the issue is not labelled for your role, or depends on an open issue, stop and tell me.
2. **Branch**: `git fetch origin && git switch -c feat/$ARGUMENTS-<short-name> origin/main`.
3. **Baseline**: run the full test suite. It must be green before you start. If not, stop and report.
4. **Design**: write a short plan: units of work, files each touches, function signatures, data shapes, and the **tests each unit must add**. Keep units small enough for a fast model.
5. **Delegate**: for each unit, spawn the `coder` subagent with a precise spec (files, signatures, behaviour, edge cases, tests to write). Units touching different files can run in parallel. You do not edit source files yourself.
6. **Check**: read each coder's report and the diff. Wrong? Send a corrected spec to a new `coder`.
   - If an **existing** test fails: the new code broke something. Have a coder fix the code. Never change the old test.
   - If you believe an existing behaviour really must change: stop and report to the orchestrator. Do not change the test.
7. **Verify**: full test suite (Docker running; database tests included) + lint + `scripts/test-guard.sh origin/main` all green.
8. **Ship the PR**:
   - commit with a clear message referencing #$ARGUMENTS
   - `git push -u origin HEAD`
   - `gh pr create --base main --label <your role> --title "..." --body "Closes #$ARGUMENTS ..."` with tests added and test results.
   - If the issue has `behaviour-change`: also add `--label behaviour-change` and copy the issue's `Allowed test changes:` list into the PR body. The test guard needs both.
9. **Review**: spawn a **new** `reviewer` subagent with the PR number and the issue text. It posts its verdict as a PR comment whose first line is `Reviewer verdict: APPROVE (<sha>)` or `Reviewer verdict: CHANGES REQUESTED (<sha>)`.
   - CHANGES REQUESTED → delegate fixes to `coder`, push, and review again with a new reviewer. Max 3 rounds, then stop and report to the orchestrator.
10. **Merge**: enable auto-merge only when the latest verdict is APPROVE **and** its `<sha>` equals the PR head:
   - `gh pr view <n> --json headRefOid --jq '.headRefOid[:7]'` must equal the `<sha>` in the APPROVE comment.
   - Then: `gh pr merge <n> --squash --auto --delete-branch`. GitHub merges once all checks are green.
   - **Before ANY new push to the PR** (fixing a failed check, `gh pr update-branch`, anything): first run `gh pr merge <n> --disable-auto`. Otherwise GitHub could merge an unreviewed commit. After the push, go back to step 9.
   - A failed check is fixed in the **code**, never in an existing test.
   - Wait until `gh pr view <n> --json state` says `MERGED`.
11. Report to the orchestrator: PR link, merged or blocked, and anything it should know.
