# Security

unknot reads source files and writes `.unknot.allow`. `unknot init` also writes `.claude/settings.json` and `CLAUDE.md` or `AGENTS.md`. The `hook` command also calls `git` to see what changed and keeps a small marker file in the system temp directory. It runs no project code, loads no plugins and makes no network requests.

Report a vulnerability through GitHub: **Security → Report a vulnerability** in this repository. Reports are answered within five working days.
