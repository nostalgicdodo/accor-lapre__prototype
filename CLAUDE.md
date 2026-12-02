# Accor Lapré prototype

## Commands

pnpm monorepo: `packages/core` (Design document, commands, undo/redo, Design file format), `packages/web` (React Router SPA: My designs and the editor with a Fabric.js canvas) and `packages/server` (Hono API, the only store for Designs, in SQLite via `node:sqlite`). Node 24 is pinned in `mise.toml`.

- Install and run (one command): `pnpm start`; after that, `pnpm dev` starts web and server together (app at http://localhost:5173, API at http://localhost:8787/api, database in `packages/server/data/`)
- Unit tests (Vitest, core): `pnpm test`
- Browser tests (Playwright, web): `pnpm e2e --trace off`
- Typecheck: `pnpm typecheck`
- Build: `pnpm build`

## Testing

Test special values and common boundaries (for example `0` and `1`); skip extreme or degenerate inputs (for example `Infinity`).

## Agent skills

### Issue tracker

Issues live in this repo's GitHub Issues, driven through the REST API (`gh api`) only. See `env/agents/issue-tracker.md`.

### Triage labels

Default vocabulary, except agent and human work share one `ready` label. See `env/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `env/agents/domain.md`.
