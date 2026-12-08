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
   - `gh pr create --base main --label <your role> --title "..." --body "Closes #$ARGUMENTS ..."` with tests added and test results. If the issue has `behaviour-change`, copy its `Allowed test changes:` list into the body.
9. **Review**: spawn the `reviewer` subagent with the PR number and the issue text. It reviews the PR and posts its verdict as a PR comment (`Reviewer verdict: APPROVE` or `Reviewer verdict: CHANGES REQUESTED`).
   - CHANGES REQUESTED → delegate fixes to `coder`, push, and run a **new** reviewer on the new commit. Max 3 rounds, then stop and report to the orchestrator.
10. **Merge** only after `Reviewer verdict: APPROVE` on the latest commit:
   - `gh pr merge <n> --squash --auto --delete-branch`. GitHub merges as soon as all checks are green.
   - If a check fails: have a coder fix the **code** (never an existing test), push, and go back to step 9.
   - If the branch is behind `main`: `gh pr update-branch <n>`, re-run the full suite locally, and go back to step 9 if anything changed in your folder.
   - Wait until `gh pr view <n> --json state` says `MERGED`.
11. Report to the orchestrator: PR link, merged or blocked, and anything it should know.
