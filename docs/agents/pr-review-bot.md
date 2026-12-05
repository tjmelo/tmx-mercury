# PR review bot

tmx-mercury uses [CodeRabbit](https://github.com/apps/coderabbitai) as an automated
first-pass reviewer on pull requests. It reviews the diff, leaves inline comments and a
walkthrough summary, and never merges or approves on its own.

The bot is advisory. It is not a substitute for CI (`yarn lint`, `yarn test`) or for the
human review that a change needs before it lands.

## One-time setup

1. Open <https://github.com/apps/coderabbitai> and choose **Install** (or **Configure** if
   it is already installed elsewhere).
2. Select the `tjmelo/tmx-mercury` repository. The public-repo plan is free; no API key or
   repository secret is needed.
3. Make sure `.coderabbit.yaml` is on `main`. CodeRabbit reads the config from the branch a
   PR targets, so land the config first, then open or refresh a PR.

After installation, new PRs are reviewed automatically. Use `@coderabbitai review` on an
existing PR if you do not want to wait for a push.

## What it checks

The config in `.coderabbit.yaml` is tuned for this repo:

| Area                        | Focus                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `src/**/*.{ts,tsx}`         | Runtime correctness, React 19 hook rules, keys, async races, unsafe `any`/casts, missing tests, accessibility regressions |
| `src/hooks/**`              | Effect lifecycle, cancellation, stale closures, dependency arrays                                                         |
| `src/service/**`            | Axios error/timeout handling, encoding, no secrets or PII in logs                                                         |
| `src/**/*.spec.*`           | Tests that can actually fail, mock/timer cleanup, failure-path coverage                                                   |
| `config/**`, `commands/**`  | Build/runtime config bugs, client-bundle leaks, non-portable paths                                                        |
| `.github/workflows/**`      | Least privilege, pinned actions, fork-PR and secret safety                                                                |
| `Dockerfile`, `compose.yml` | Pinned images, non-root, secrets in layers, healthchecks                                                                  |
| `**/*.md`                   | Commands, paths, links and versions that do not match the repo                                                            |

Formatting is left to Prettier, and Markdown prose style is deliberately not reviewed.
Generated output (`build/`, `coverage/`), lockfiles and the changelog are excluded.

Enabled linters: ESLint (using `.eslintrc`), actionlint, hadolint, yamllint, gitleaks and
TruffleHog. The profile is `chill`, so the bot should report defects and meaningful
convention breaks rather than every stylistic preference.

## Everyday commands

Comment on a PR:

| Command                                        | Effect                                                         |
| ---------------------------------------------- | -------------------------------------------------------------- |
| `@coderabbitai review`                         | Review new changes since the last review                       |
| `@coderabbitai full review`                    | Re-review the whole PR from scratch                            |
| `@coderabbitai summary`                        | Regenerate the walkthrough/summary                             |
| `@coderabbitai configuration`                  | Show the effective config (useful when a change seems ignored) |
| `@coderabbitai pause` / `@coderabbitai resume` | Stop or restart automatic reviews on that PR                   |
| `@coderabbitai help`                           | List all commands                                              |

Draft PRs are not reviewed automatically. Mark the PR ready, or run a command explicitly.

## How to use the comments

For humans:

- Treat each comment as a hypothesis. Check the code path before applying a suggestion.
- Fix, or reply with why the current code is correct. Do not resolve a thread without one
  of those two outcomes.
- Ignore suggestions that conflict with an ADR, `GLOSSARY.md`, or the task's spec; say so
  in the reply so the thread has a decision recorded.
- The bot may be wrong about project intent. It only sees the repository, not your context.

For coding agents:

- Read the bot's comments after CI passes, not before, so you do not chase findings that
  the tests already settle.
- Do not apply a suggestion just because it is marked as a fix. Verify it against the
  surrounding code and the tests.
- Do not let bot comments expand the scope of the task. If a finding is real but out of
  scope, file an issue instead of fixing it in the same PR.
- When a bot comment contradicts this repo's documented conventions, follow the repo and
  explain the conflict in a reply.

## Optional: make the review a required check

CodeRabbit publishes a `CodeRabbit` check run. If you want merging to wait for the review
to finish, add it as a required status check in the `main` branch protection rules.

For a solo repository this is usually unnecessary and slows down small fixes; the
recommended setup is to keep it advisory and rely on CI for hard gates.

## Troubleshooting

| Symptom               | Check                                                                                           |
| --------------------- | ----------------------------------------------------------------------------------------------- |
| No review on a new PR | App installed on this repository; PR is not a draft; reviews are not paused on the PR           |
| Config seems ignored  | `.coderabbit.yaml` is on the PR's base branch; YAML is valid; run `@coderabbitai configuration` |
| Too many comments     | Change `reviews.profile` to `quiet`, or narrow `reviews.path_instructions`                      |
| Review missed a file  | Check `reviews.path_filters`; excluded files are not reviewed                                   |
| Bot stopped replying  | It may be rate-limited or paused; retry later or run `@coderabbitai review`                     |
| Wrong suggestion      | Reply on the thread; the answer becomes context for later reviews                               |

## Cost and privacy

CodeRabbit is free for public repositories, including this one. It is a third-party service:
PR diffs, commits and review discussions are sent to CodeRabbit for processing. Do not put
credentials, tokens or customer data in PR descriptions, comments, or committed files.
