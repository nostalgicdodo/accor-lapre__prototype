# Accor Lapré prototype

## Testing

Test special values and common boundaries (for example `0` and `1`); skip extreme or degenerate inputs (for example `Infinity`).

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues, driven through the REST API (`gh api`) only. See `env/agents/issue-tracker.md`.

### Triage labels

Default vocabulary, except agent and human work share one `ready` label. See `env/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `env/agents/domain.md`.
