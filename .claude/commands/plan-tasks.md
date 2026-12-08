---
description: Orchestrator - turn the agreed plan into GitHub issues for the engineers
argument-hint: "[feature or milestone name]"
---

You are the orchestrator. We have just discussed: $ARGUMENTS

1. Summarise the plan back to me in under 10 bullets and wait for my "go".
2. If anything in `docs/api-contract.md` or `docs/business-rules.md` must change, make that change on a `docs/<name>` branch, open a PR **with `--label docs`**, run the `reviewer` on it, and merge it with auto-merge once it says APPROVE for the head commit and checks are green (same procedure as `/work` step 10). Contract changes are agreed with me during this planning conversation. Issues are created only after the contract is on `main`.
3. Split the work into issues. Each issue must be small (about half a day for a human) and include:
   - Title
   - Label: `frontend` or `backend` (never both; split instead). Add `behaviour-change` only if I approved changing existing behaviour, and list which test files may change.
   - Goal: one sentence
   - Acceptance criteria: checklist
   - **Tests required**: the unit / component / integration tests that must exist
   - Contract references: sections of `docs/api-contract.md`
   - Depends on: other issue numbers, if any
4. Show me the list. After I approve, create them with `gh issue create --label <label> ...` and add them to the milestone.
5. Print a table: issue number, label, title, depends on.
6. Offer to dispatch: start one engineer session per role in its worktree (`../finance-tracker-frontend`, `../finance-tracker-backend`), each running `/work <issue>` on the first unblocked issue for its label.

Do not write feature code yourself.
