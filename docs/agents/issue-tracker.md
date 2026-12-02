# Issue tracker: GitHub (REST only)

Issues and specs for this repo live as GitHub issues in `nostalgicdodo/accor-lapre__prototype`.

**Use `gh api` (the REST API) for every operation.** Claude Code cloud sessions refuse GitHub's GraphQL API, and `gh issue ...` / `gh pr ...` commands use GraphQL, so they fail there with HTTP 403. The REST forms below work everywhere, locally too.

## Conventions

- **Create an issue**: `gh api repos/nostalgicdodo/accor-lapre__prototype/issues -f title="..." -f body="$(cat body.md)" -f "labels[]=ready-for-agent"`. Write multi-line bodies to a file first.
- **Read an issue**: `gh api repos/nostalgicdodo/accor-lapre__prototype/issues/<n> --jq '{number,title,body,labels:[.labels[].name],state}'`, and its comments with `gh api repos/nostalgicdodo/accor-lapre__prototype/issues/<n>/comments --jq '.[].body'`.
- **List issues**: `gh api "repos/nostalgicdodo/accor-lapre__prototype/issues?state=open&labels=<label>&per_page=100&page=1" --jq '.[] | select(.pull_request | not) | {number,title,labels:[.labels[].name]}'`. Page with `page=N`; don't rely on `--paginate`.
- **Make an issue a sub-issue of a parent**: `gh api --method POST repos/nostalgicdodo/accor-lapre__prototype/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>`, where `<child-db-id>` is `gh api repos/nostalgicdodo/accor-lapre__prototype/issues/<child> --jq .id` (the database id, not the `#number` or `node_id`).
- **Blocking**: GitHub's native issue dependencies. `gh api --method POST repos/nostalgicdodo/accor-lapre__prototype/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>` (database id as above). If that call fails, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Count open blockers**: `gh api repos/nostalgicdodo/accor-lapre__prototype/issues/<n> --jq .issue_dependencies_summary.blocked_by` (0 means startable).
- **Comment**: `gh api repos/nostalgicdodo/accor-lapre__prototype/issues/<n>/comments -f body="..."`.
- **Apply / remove labels**: `gh api repos/nostalgicdodo/accor-lapre__prototype/issues/<n>/labels -f "labels[]=<label>"` / `gh api --method DELETE repos/nostalgicdodo/accor-lapre__prototype/issues/<n>/labels/<label>`.
- **Close**: comment with the explanation first, then `gh api --method PATCH repos/nostalgicdodo/accor-lapre__prototype/issues/<n> -f state=closed`.
- **Assign**: `gh api repos/nostalgicdodo/accor-lapre__prototype/issues/<n>/assignees -f "assignees[]=<login>"`.

File issues only into this repo.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

## When a skill says "publish to the issue tracker"

Create a GitHub issue as above.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue labelled `wayfinder:map`; tickets are its sub-issues, labelled `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`).

- **Frontier query**: `gh api "repos/nostalgicdodo/accor-lapre__prototype/issues/<map>/sub_issues?per_page=100" --jq '.[] | select(.state == "open" and (.assignees | length) == 0 and .issue_dependencies_summary.blocked_by == 0) | "#\(.number) \(.title)"'`; the first wins.
- **Claim**: assign it to the driving dev (see **Assign**), the session's first write.
- **Resolve**: comment with the answer, close it, then append a context pointer (gist + link) to the map's Decisions-so-far.
