# Web-App Keuangan — Agent Instructions

Full project instructions live in `CLAUDE.md` — read and follow it before
working in this repo.

## Non-negotiable: auto-create a branch for every change

Defined in detail under "Git Conventions" in `CLAUDE.md`; summary:

- Before **any** code/config/doc change (add, edit, delete, rename, refactor,
  feature change, bugfix — any size), automatically create a **new branch**
  first, without waiting for the user to ask and without confirmation.
- Never edit on `main`/`master`; never reuse a previous task's branch.
  Continue on the current branch only if it was created for this same task
  in this session.
- Branch format: `tasks/[task-name]/[description]/[date-time]`
  (`YYYYMMDD-HHMMSS`), with short kebab-case names derived from the task,
  e.g. `tasks/telegram-weekly-recap/change-monthly-to-weekly-friday-1700-wib/20261220-171923`.
- Announce the new branch name when starting the task.
- Commit, push, PR, and merge still only happen when the user asks.
- Exceptions: read-only analysis/questions (no file changes) need no branch.
