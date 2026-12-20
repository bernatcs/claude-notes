# claude-notes

A Claude Code mod (plugin `notas`), installed from this repo as `notas@claude-notes`. This folder is the source; edit here.

## Work on it

- Try changes live: `claude --plugin-dir .` (the engine writes its types to `.claude-plugin/types/`, ignored by git).
- Checks, all must pass before a push:
  - `claude plugin validate .`
  - `claude plugin test .`
  - `npx tsc -p .` (needs `.claude-plugin/types/`, so after a `--plugin-dir` run)
- UI texts stay in Spanish; README in English.

## Release a change

1. Raise `version` in `.claude-plugin/plugin.json` (patch for fixes, minor for features). Installed copies only update when the version changes.
2. Commit and push to `main`. Never force-push.
3. Update the copy installed here: `claude plugin marketplace update claude-notes && claude plugin update notas@claude-notes`, then open a new session.
