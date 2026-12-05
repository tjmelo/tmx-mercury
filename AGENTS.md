## Agent skills

### Issue tracker

Issues and specs live as GitHub issues in `tjmelo/tmx-mercury`, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical labels, each named after its role: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### PR review bot

CodeRabbit posts an automated first-pass review on every PR, configured by
`.coderabbit.yaml`. Treat its comments as suggestions to verify, not as a spec. See
`docs/agents/pr-review-bot.md`.

### Domain docs

Single-context: one `GLOSSARY.md` at the repo root plus ADRs in `docs/adr/`. See `docs/agents/domain.md`.
