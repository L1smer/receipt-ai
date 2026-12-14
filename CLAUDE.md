## graphify (required)

graphify builds a local knowledge graph of the codebase in `graphify-out/` (god nodes, communities,
cross-file relationships). Every developer on this repository uses it. The folder is gitignored: each
developer generates their own.

### Always make sure it is installed
At the start of work in this repository, check that `graphify --version` works and that
`graphify-out/graph.json` exists. If either is missing, set it up right away without waiting to be asked, and
tell the developer in one line what you installed:

1. Install the pinned CLI: `uv tool install --python 3.12 graphifyy==0.9.66` (the package name has two y's).
   The version must match the committed skill (`.claude/skills/graphify/.graphify_version`); if
   `graphify --version` shows another one, run the same command to replace it.
2. Windows only: set `PYTHONHASHSEED`, as described below, before the next step.
3. Build the graph from the repo root, code only with no API key: `graphify extract . --code-only`.

The Claude Code skill is committed in `.claude/skills/graphify/`, so there is nothing to install for it.

Exceptions:
- In CI (GitHub Actions, including the Claude review), skip graphify entirely: don't install, build or query it.
- If `uv` is missing, don't install it yourself: ask the developer to (https://docs.astral.sh/uv/).
- If the install or build fails, or the developer declines it, say so and carry on with the task without graphify.
- Don't run the semantic extraction of docs and images (`/graphify .`) unless the developer asks: it uses tokens.

### Using it
- For codebase questions, first run `graphify query "<question>"`. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).

### Windows: PYTHONHASHSEED
graphify's `update`/`extract`/`cluster-only` re-exec themselves, which crashes on Windows unless
`PYTHONHASHSEED` is already set. The error is `can't open file '...\.local\bin\graphify'`, but `update` can also
crash without printing anything.
- For Claude Code: add `"env": { "PYTHONHASHSEED": "0" }` to `.claude/settings.local.json`, keeping what is already
  there. Until the session is restarted, set it in the command too: `PYTHONHASHSEED=0 graphify update .` in Bash,
  `$env:PYTHONHASHSEED = "0"; graphify update .` in PowerShell.
- For the developer's own terminal, which they set themselves:
  `[Environment]::SetEnvironmentVariable("PYTHONHASHSEED", "0", "User")` in PowerShell, then a new terminal.

### Keep personal setup out of the shared files
- Don't run `graphify claude install`: it writes into the shared `CLAUDE.md` and `.claude/settings.json`.
- Optional search-guard hooks go in `.claude/settings.local.json` (personal, gitignored), never in
  `.claude/settings.json`, because the hook command contains a machine-specific path to the graphify binary.

### Upgrading graphify for the team
Bump the version in the install command above, run `uv tool install --python 3.12 graphifyy==<new>` and
`graphify install --platform claude`, then copy `~/.claude/skills/graphify/` over `.claude/skills/graphify/`
and commit both changes together.
