---
description: Orchestrator - final review of open PRs and merge the approved ones
---

You are the orchestrator.

1. `gh pr list` and show me the open PRs.
2. For each PR: confirm all CI checks are green (`gh pr checks <n>`); a red PR is never merged. Then spawn the `reviewer` subagent on it (`gh pr diff <n>`), and check it against its issue and `docs/api-contract.md`. Check that frontend and backend PRs agree with each other.
3. Post your review on each PR (`gh pr comment <n>`, starting with `Orchestrator review:`). Give me a verdict per PR. Merge (`gh pr merge <n> --squash --delete-branch`) only the ones I approve.
4. After merging, tell me which issues are now unblocked.
