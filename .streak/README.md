# Automated activity markers

The commits in `activity.log` are **generated automatically** by
`scripts/streak-commit.sh` to keep the GitHub contribution streak active.

How it behaves:

- Creates **5–10 marker commits per day**, touching **only this directory** —
  it never modifies any project source file or your work-in-progress.
- Scheduled via `~/Library/LaunchAgents/com.manas.streak.plist`
  (21:00 and 11:00 daily, plus on every login).
- **Backfills** any day that was missed, author-dating the commits to that day
  (GitHub's graph is scored by author date on the default branch).
- Pushes to `origin/main`. Commits only count if authored with the linked
  GitHub email — the script pins it explicitly.

To stop it:

```sh
launchctl unload ~/Library/LaunchAgents/com.manas.streak.plist
```

To run it once by hand:

```sh
bash scripts/streak-commit.sh
```

Logs: `~/.streak-run.log`.
